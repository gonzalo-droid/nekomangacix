/**
 * Opciones del catálogo que también usa el navegador. Viven aparte de
 * `catalog.ts` porque ese módulo importa el cliente de Supabase, y con solo
 * tocarlo desde un componente cliente viajaban ~50 KB a todos los visitantes.
 */

export const ITEMS_PER_PAGE = 18;

/** Mínimo de caracteres para que una búsqueda llegue a la base. */
export const MIN_SEARCH_LENGTH = 3;

/**
 * Lo único que se muestra y se vende en la web: no se hacen preventas
 * (decisión del 2026-12-31). Todas las lecturas públicas de `products` filtran
 * por este estado; el admin sigue viendo el catálogo completo.
 */
export const SELLABLE_STOCK_STATUS = 'in_stock';

/** `recommended`: primero los destacados del admin y después por título. */
export const SORT_OPTIONS = ['recommended', 'name_asc', 'price_asc', 'price_desc'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
export const DEFAULT_SORT: SortOption = 'recommended';
