import { unstable_cache } from 'next/cache';
import { COUNTRIES, COUNTRY_CODES, type CountryCode } from '@/lib/constants/countries';
import { parseCatalogQuery, queryCatalogFacets, type FacetCounts } from './catalog';

/**
 * Conteos del catálogo completo, sin filtros: cuántos productos en stock hay
 * por tipo, país, editorial y demografía. Con ellos el catálogo y el sitemap
 * deciden qué vistas tienen productos y merecen estar en Google.
 */
export const getCatalogOverview = unstable_cache(
  async (): Promise<FacetCounts> => queryCatalogFacets(parseCatalogQuery({})),
  ['catalog-overview-in-stock'],
  { revalidate: 3600, tags: ['products'] },
);

/**
 * Países que hoy tienen al menos un producto en stock.
 *
 * Los textos del sitio nombraban Argentina, México, España y Japón aunque el
 * catálogo solo tuviera dos de ellos. Con esto un país aparece en la portada
 * cuando se le carga el primer producto, y deja de aparecer si se queda vacío.
 */
const loadAvailableCountries = unstable_cache(
  async (): Promise<CountryCode[]> => {
    const facets = await getCatalogOverview();
    return COUNTRY_CODES.filter((code) => (facets.country[code] ?? 0) > 0);
  },
  ['catalog-available-countries-in-stock'],
  { revalidate: 3600, tags: ['products'] },
);

/** Si Supabase falla no se cachea nada: esta petición sale sin países. */
export async function getAvailableCountries(): Promise<CountryCode[]> {
  try {
    return await loadAvailableCountries();
  } catch (err) {
    console.error('[catalog] available countries failed', err);
    return [];
  }
}

/** "Argentina", "Argentina y Japón", "Argentina, México y Japón". */
export function formatCountryNames(codes: readonly CountryCode[]): string[] {
  return codes.map((code) => COUNTRIES[code].name);
}
