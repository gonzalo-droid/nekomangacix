/**
 * Políticas de pedido: única fuente para el home, la FAQ, Contacto, Envíos y
 * los términos. Antes cada página tenía su copia y se contradecían (envío a
 * S/ 15 fijo en los términos, "sin recojo en tienda" en la FAQ, tiempos de
 * envío distintos en cada lugar).
 */
import { FREE_SHIPPING_THRESHOLD_PEN } from '@/lib/domain/cart/calculate';
import { deliveryDaysRange, DELIVERY_ZONES } from '@/lib/domain/shipping/zones';
import { STORE } from '@/lib/site';

export const RETURN_DAYS = 7;
export const REFUND_TIME = '48 a 72 horas hábiles';

export const FREE_SHIPPING_FROM = FREE_SHIPPING_THRESHOLD_PEN;
export const DELIVERY_DAYS = deliveryDaysRange();
export const CHEAPEST_DELIVERY = Math.min(...DELIVERY_ZONES.map((z) => z.cost));

export const PICKUP_TEXT = `Recojo gratis en nuestra tienda de ${STORE.streetAddress}, ${STORE.city} (${STORE.daysLabel.toLowerCase()}, ${STORE.hoursShortLabel})`;
