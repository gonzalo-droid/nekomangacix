import Link from 'next/link';
import { MessageCircle, ShoppingCart, Store, Truck, Wallet } from 'lucide-react';
import SectionHeader from '@/components/SectionHeader';
import { CHEAPEST_DELIVERY, DELIVERY_DAYS, FREE_SHIPPING_FROM } from '@/lib/content/policies';
import { INSTAGRAM_URL, STORE, WHATSAPP_URL } from '@/lib/site';

const POLICIES = [
  {
    icon: ShoppingCart,
    title: 'Todo está en stock',
    body: 'Lo que ves en la web está disponible ahora. Agrégalo al carrito y confirma tu pedido.',
  },
  {
    icon: Wallet,
    title: 'Paga y envía tu comprobante',
    body: 'Yape, Plin o transferencia BCP. Nos mandas la captura por WhatsApp con tu número de pedido.',
  },
  {
    icon: Truck,
    title: 'Envíos a todo el Perú',
    body: `Llega en ${DELIVERY_DAYS} según el destino, desde S/ ${CHEAPEST_DELIVERY.toFixed(2)}. Gratis desde S/ ${FREE_SHIPPING_FROM} de compra.`,
  },
  {
    icon: Store,
    title: 'Recojo gratis en tienda',
    body: `${STORE.streetAddress}, ${STORE.city}. ${STORE.daysLabel}, ${STORE.hoursShortLabel}`,
  },
];

/** Cómo se compra: pedido, pago, envío y recojo. */
export default function OrderPoliciesSection() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14" aria-labelledby="home-politicas">
      <SectionHeader
        id="home-politicas"
        badge="// Políticas de pedido"
        title="Cómo funciona tu pedido"
        description="Todo lo que debes saber antes de comprar tu próximo manga, para que no haya sorpresas."
      />

      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {POLICIES.map(({ icon: Icon, title, body }) => (
          <li
            key={title}
            className="relative flex flex-col rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10 p-6"
          >
            <span className="mb-4 w-12 h-12 rounded-xl bg-[#ec4899]/10 text-neko-magenta-ink flex items-center justify-center" aria-hidden="true">
              <Icon size={22} />
            </span>
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1.5">{title}</h3>
            <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{body}</div>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <a
          href={`${WHATSAPP_URL}?text=${encodeURIComponent('Hola, tengo una duda sobre cómo hacer mi pedido')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white font-bold transition-colors"
        >
          <MessageCircle size={18} aria-hidden="true" />
          ¿Dudas? Escríbenos por WhatsApp
        </a>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          También por{' '}
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-neko-magenta-ink underline underline-offset-2 hover:no-underline">
            Instagram
          </a>{' '}
          o en las{' '}
          <Link href="/faq" className="font-semibold text-neko-magenta-ink underline underline-offset-2 hover:no-underline">
            preguntas frecuentes
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
