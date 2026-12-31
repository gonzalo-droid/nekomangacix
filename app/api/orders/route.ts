import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { calculateCartTotals } from '@/lib/domain/cart/calculate';
import { dbRowToPromotion, validateCoupon, applyCouponDiscount, type DbPromotion } from '@/lib/promotions';
import { getActiveCampaignForCountry } from '@/lib/campaigns';
import type { StockStatus } from '@/lib/products';
import { SELLABLE_STOCK_STATUS } from '@/lib/domain/products/catalogOptions';
import type { CartItem } from '@/context/CartContext';
import type { CountryCode } from '@/lib/constants/countries';
import { getShippingZone } from '@/lib/domain/shipping/zones';

interface OrderItemInput {
  productId: string;
  title: string;
  quantity: number;
  price: number;
  stockStatus?: StockStatus;
}

interface CreateOrderBody {
  items: OrderItemInput[];
  paymentMethod: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  couponCode?: string;
  /** Id de la zona de envío (ver `lib/domain/shipping/zones.ts`). */
  shippingZone?: string;
}

/** Un teléfono peruano tiene 9 dígitos; se aceptan prefijos y separadores. */
function hasEnoughDigits(phone: string | undefined): boolean {
  return (phone ?? '').replace(/\D/g, '').length >= 9;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as CreateOrderBody;
  const { items, paymentMethod, customerName, customerPhone, customerAddress, couponCode } = body;

  if (!items?.length || !paymentMethod) {
    return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 });
  }

  // Sin teléfono, un pedido cuyo mensaje de WhatsApp nunca llegó no se puede
  // recuperar: no habría a quién escribirle.
  if (!hasEnoughDigits(customerPhone)) {
    return NextResponse.json(
      { error: 'Necesitamos un teléfono de 9 dígitos para coordinar tu pedido.' },
      { status: 400 }
    );
  }

  // La tarifa sale de la zona, nunca de un monto que mande el navegador.
  const shippingZone = getShippingZone(body.shippingZone);
  if (!shippingZone) {
    return NextResponse.json({ error: 'Elige un destino de envío.' }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('tu-proyecto')) {
    return NextResponse.json({ success: true, orderId: null, fallback: true });
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  );
  const { data: { user } } = await supabase.auth.getUser();

  // Precios y estados reales desde la DB — no confiamos en los del cliente
  const productIds = items.map((i) => i.productId).filter(Boolean);
  const priceMap = new Map<string, { price: number; stockStatus: StockStatus; title: string; countryCode: CountryCode }>();
  if (productIds.length > 0) {
    const { data: dbProducts } = await supabase
      .from('products')
      .select('id, title, price_pen, stock_status, country_code')
      .in('id', productIds);
    for (const p of dbProducts ?? []) {
      priceMap.set(p.id as string, {
        price: Number(p.price_pen),
        stockStatus: p.stock_status as StockStatus,
        title: p.title as string,
        countryCode: p.country_code as CountryCode,
      });
    }
  }

  // Un carrito guardado de antes puede traer una preventa o algo ya vendido.
  const unavailable = [...priceMap.values()].filter((p) => p.stockStatus !== SELLABLE_STOCK_STATUS);
  if (unavailable.length > 0) {
    return NextResponse.json(
      { error: `Ya no tenemos en stock: ${unavailable.map((p) => p.title).join(', ')}. Quítalo del carrito para continuar.` },
      { status: 409 }
    );
  }

  // Determinar elegibilidad primera compra en servidor (no confiamos en el cliente)
  let isFirstPurchase = false;
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('has_used_first_purchase_discount')
      .eq('id', user.id)
      .single();
    isFirstPurchase = !!profile && !profile.has_used_first_purchase_discount;
  }

  const cartItems: CartItem[] = items.map((i) => {
    const db = priceMap.get(i.productId);
    return {
      productId: i.productId,
      title: db?.title ?? i.title,
      price: db?.price ?? i.price,
      quantity: i.quantity,
      editorial: '',
      stockStatus: db?.stockStatus ?? i.stockStatus,
    };
  });

  // Campaña vigente de cada ítem de preventa. Si el país no tiene ninguna
  // abierta, el ítem se guarda igual con `campaign_id` nulo y el admin lo
  // asigna después (aparece como "sin campaña" en /admin/orders).
  //
  // Antes el pedido completo se rechazaba con un 400. Con la única campaña
  // vencida desde julio, eso descartaba en silencio todo pedido de preventa.
  const campaignIdByProductId = new Map<string, string | null>();
  const campaignByCountry = new Map<CountryCode, string | null>();
  for (const item of cartItems) {
    if (item.stockStatus !== 'preorder') continue;
    const db = priceMap.get(item.productId);
    if (!db) continue;
    if (!campaignByCountry.has(db.countryCode)) {
      const campaign = await getActiveCampaignForCountry(db.countryCode, supabase);
      campaignByCountry.set(db.countryCode, campaign?.id ?? null);
    }
    campaignIdByProductId.set(item.productId, campaignByCountry.get(db.countryCode) ?? null);
  }

  // Pasada preliminar solo para tener el subtotal y poder validar/calcular el cupón sobre él.
  const preliminaryTotals = calculateCartTotals({
    items: cartItems,
    isFirstPurchase,
    shippingRate: shippingZone.cost,
  });

  // Validar cupón en servidor y calcular su descuento sobre el subtotal
  let couponDiscount = 0;
  let couponPromoId: string | null = null;
  if (couponCode) {
    const { data: promoRows } = await supabase
      .from('promotions')
      .select('*')
      .eq('type', 'coupon')
      .eq('coupon_code', couponCode.trim().toUpperCase());
    const matched = validateCoupon(
      couponCode,
      ((promoRows ?? []) as DbPromotion[]).map(dbRowToPromotion)
    );
    if (matched) {
      couponDiscount = Math.round((preliminaryTotals.subtotal - applyCouponDiscount(preliminaryTotals.subtotal, matched)) * 100) / 100;
      couponPromoId = matched.id;
    }
  }

  // Pasada final: el cupón se prorratea igual que el descuento de bienvenida (solo
  // afecta el depósito de hoy en items de preventa, el resto reduce el saldo al llegar).
  const totals = calculateCartTotals({
    items: cartItems,
    isFirstPurchase,
    couponDiscount,
    shippingRate: shippingZone.cost,
  });

  const paymentType = totals.preorderSubtotal > 0 ? 'split_preorder' : 'full';

  // Postgres exige que una fila insertada con RETURNING también pase la
  // policy de SELECT ("Users see own orders": auth.uid() = user_id). Para un
  // pedido de invitado user_id es null, así que con la anon key el RETURNING
  // siempre falla con "violates row-level security policy". Usamos service
  // role para este insert (igual que el incremento de uso de cupón más abajo).
  const admin = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  const { data: order, error: orderError } = await admin
    .from('orders')
    .insert({
      user_id: user?.id ?? null,
      status: 'pending_deposit',
      payment_type: paymentType,
      subtotal_pen: totals.subtotal,
      discount_pen: totals.discount,
      shipping_cost: totals.shipping,
      deposit_pen: totals.preorderDeposit,
      balance_pen: totals.balanceDue,
      total_pen: Math.max(0, totals.totalToPayNow),
      payment_method: paymentMethod,
      customer_name: customerName || user?.user_metadata?.full_name || null,
      customer_phone: customerPhone || null,
      shipping_address: {
        zone: shippingZone.id,
        zoneLabel: shippingZone.label,
        ...(customerAddress ? { address: customerAddress } : {}),
      },
      notes: couponPromoId ? `Cupón: ${couponCode?.toUpperCase()} (-S/ ${couponDiscount.toFixed(2)})` : null,
    })
    .select('id')
    .single();

  if (orderError || !order) {
    console.error('[orders] Error creating order:', orderError);
    // Antes se respondía `success: true` aunque el pedido no se hubiera
    // guardado, así que el carrito no tenía cómo saberlo.
    return NextResponse.json(
      { error: 'No pudimos registrar tu pedido. Inténtalo de nuevo.' },
      { status: 500 }
    );
  }

  const orderItems = cartItems.map((item) => ({
    order_id: order.id,
    product_id: item.productId || null,
    quantity: item.quantity,
    unit_price: item.price,
    title: item.title,
    item_type: item.stockStatus === 'preorder' ? 'preorder' : 'stock',
    campaign_id: campaignIdByProductId.get(item.productId) ?? null,
  }));

  // Con service role, igual que la cabecera: un pedido sin sus líneas no sirve,
  // así que si fallan se deshace el pedido y se avisa.
  const { error: itemsError } = await admin.from('order_items').insert(orderItems);
  if (itemsError) {
    console.error('[orders] Error creating order items:', itemsError);
    await admin.from('orders').delete().eq('id', order.id);
    return NextResponse.json(
      { error: 'No pudimos registrar tu pedido. Inténtalo de nuevo.' },
      { status: 500 }
    );
  }

  if (totals.appliedFirstPurchaseDiscount && user) {
    await supabase
      .from('profiles')
      .update({ has_used_first_purchase_discount: true })
      .eq('id', user.id);
  }

  // Incrementar uso del cupón (para que max_uses tenga efecto).
  // RLS bloquea updates con anon key, así que usamos service role.
  if (couponPromoId) {
    const { data: promo } = await admin
      .from('promotions')
      .select('uses_count')
      .eq('id', couponPromoId)
      .single();
    if (promo) {
      await admin
        .from('promotions')
        .update({ uses_count: (promo.uses_count ?? 0) + 1 })
        .eq('id', couponPromoId);
    }
  }

  return NextResponse.json({
    success: true,
    orderId: order.id,
    // Mismo formato que muestra /admin/orders, para que cliente y tienda
    // hablen del mismo número.
    orderCode: String(order.id).slice(0, 8).toUpperCase(),
    shipping: totals.shipping,
    totalToPayNow: Math.max(0, totals.totalToPayNow),
    balanceDue: totals.balanceDue,
  });
}
