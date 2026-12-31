import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import type { Product } from './products';
import { products as staticProducts } from './products';
import { dbRowToProduct } from './productMappers';
import { fetchWithTimeout } from './supabaseFetch';
import { findRelatedProducts } from './domain/products/related';
import {
  CARD_COLUMNS,
  MAX_FEATURED_PER_COUNTRY,
  isFeatured,
} from './domain/products/featured';
import { SELLABLE_STOCK_STATUS } from './domain/products/catalogOptions';
import type { CountryCode } from './constants/countries';

function getClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || url.includes('tu-proyecto') || !key || key.includes('tu-anon')) return null;
  return createClient(url, key, {
    auth: { persistSession: false },
    global: { fetch: fetchWithTimeout },
  });
}

export async function getAllActiveProducts(): Promise<Product[]> {
  const supabase = getClient();
  if (!supabase) return staticProducts;

  try {
    const PAGE = 1000;
    const all: Record<string, unknown>[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);

      if (error || !data) break;
      all.push(...(data as Record<string, unknown>[]));
      if (data.length < PAGE) break;
      from += PAGE;
    }

    if (all.length > 0) {
      const seen = new Set<string>();
      const unique = all.filter((r) => {
        const id = r.id as string;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      return unique.map(dbRowToProduct);
    }
  } catch { /* fall through */ }

  return staticProducts;
}

/**
 * Productos del home, los destacados primero, en caché una hora; el admin la invalida con la
 * etiqueta `products`. Lanza si Supabase falla: así el vacío no se guarda y se
 * sigue mostrando la versión anterior.
 */
const loadFeaturedProducts = unstable_cache(
  async (): Promise<Product[]> => {
    const supabase = getClient();
    if (!supabase) return staticProducts;

    const { data, error } = await supabase
      .from('products')
      .select(CARD_COLUMNS)
      .eq('is_active', true)
      .eq('stock_status', SELLABLE_STOCK_STATUS)
      .order('title', { ascending: true });
    if (error) throw new Error('Featured products query failed', { cause: error });
    return (data as unknown as Record<string, unknown>[])
      .map(dbRowToProduct)
      .sort((a, b) => Number(isFeatured(b.attributes)) - Number(isFeatured(a.attributes)));
  },
  ['home-products-in-stock'],
  { revalidate: 3600, tags: ['products'] },
);

/**
 * Productos del home, agrupados por país: primero los marcados con
 * `attributes.featured` y, hasta completar la sección, el resto del stock.
 *
 * Si Supabase falla y no hay versión en caché, el home sale sin estas secciones
 * (el resto de la portada no depende de la base).
 */
export async function getFeaturedProductsByCountry(): Promise<
  Record<CountryCode, Product[]>
> {
  const grouped: Record<CountryCode, Product[]> = { AR: [], MX: [], ES: [], JP: [] };
  try {
    for (const product of await loadFeaturedProducts()) {
      const bucket = grouped[product.countryCode];
      if (bucket && bucket.length < MAX_FEATURED_PER_COUNTRY) bucket.push(product);
    }
  } catch (err) {
    console.error('[home] featured products failed', err);
  }
  return grouped;
}

// `cache`: la ficha lo pide 3 veces por render (metadata, página, relacionados).
export const getProductBySlugServer = cache(async (slug: string): Promise<Product | null> => {
  const supabase = getClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .eq('stock_status', SELLABLE_STOCK_STATUS)
      .maybeSingle();
    // Lanzar en vez de devolver null: con ISR un null quedaría cacheado como 404
    // de un producto real. Un error deja servir la versión anterior de la ficha.
    if (error) throw new Error(`Product lookup failed: ${slug}`, { cause: error });
    return data ? dbRowToProduct(data as Record<string, unknown>) : null;
  }
  return staticProducts.find((p) => p.slug === slug) ?? null;
});

/**
 * Ordena relacionados por score: serie (100) > demografía (30) > editorial (10) >
 * país (5) > tipo (3). Ver findRelatedProducts. Si no llega al límite, completa
 * con cualquier otro producto distinto al actual.
 */
function pickRelated(all: Product[], current: Product, limit: number): Product[] {
  const related = findRelatedProducts(current, all, limit);
  if (related.length >= limit) return related;
  const fill = all.filter(
    (p) => p.slug !== current.slug && !related.some((r) => r.id === p.id),
  );
  return [...related, ...fill].slice(0, limit);
}

export async function getRelatedProductsServer(slug: string, limit = 6): Promise<Product[]> {
  const product = await getProductBySlugServer(slug);
  if (!product) return [];

  const supabase = getClient();
  if (supabase) {
    try {
      const candidates: Record<string, unknown>[] = [];

      // 1. Same series first (all volumes)
      if (product.series) {
        const { data: seriesData } = await supabase
          .from('products')
          .select(CARD_COLUMNS)
          .eq('is_active', true)
          .eq('stock_status', SELLABLE_STOCK_STATUS)
          .eq('series', product.series)
          .neq('slug', slug);
        if (seriesData) candidates.push(...(seriesData as unknown as Record<string, unknown>[]));
      }

      // 2. Fill remaining slots with same editorial/type
      if (candidates.length < limit * 3) {
        const { data: fillData } = await supabase
          .from('products')
          .select(CARD_COLUMNS)
          .eq('is_active', true)
          .eq('stock_status', SELLABLE_STOCK_STATUS)
          .neq('slug', slug)
          .eq('editorial', product.editorial)
          .limit(limit * 4);
        if (fillData) {
          const existing = new Set(candidates.map((c) => c.slug as string));
          for (const p of fillData as unknown as Record<string, unknown>[]) {
            if (!existing.has(p.slug as string)) candidates.push(p);
          }
        }
      }

      if (candidates.length > 0) {
        const all = candidates.map(dbRowToProduct);
        return pickRelated(all, product, limit);
      }
    } catch { /* fall through */ }
  }

  return pickRelated(staticProducts, product, limit);
}

export interface ProductSitemapEntry {
  slug: string;
  /** Fecha real de la última modificación del producto, si la base la da. */
  updatedAt: string | null;
}

/**
 * Slugs de todos los productos en stock con su fecha de modificación.
 *
 * PostgREST devuelve como máximo 1.000 filas por consulta, así que hay que
 * pedir el catálogo por tramos (~7 consultas). Por eso va en caché una hora:
 * el sitemap se arma en cada visita. Si falla un tramo lanza, y Google recibe
 * un error temporal en vez de un sitemap al que le faltan fichas.
 *
 * shortcut: `unstable_cache` admite 2 MB por entrada (~100 bytes por producto),
 * partir el sitemap si el catálogo se acerca a 15.000 productos.
 */
export const getProductSitemapEntries = unstable_cache(
  async (): Promise<ProductSitemapEntry[]> => {
    const supabase = getClient();
    if (!supabase) return staticProducts.map((p) => ({ slug: p.slug, updatedAt: null }));

    const PAGE = 1000;
    const entries: ProductSitemapEntry[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('products')
        .select('slug, updated_at')
        .eq('is_active', true)
        .eq('stock_status', SELLABLE_STOCK_STATUS)
        .order('slug')
        .range(from, from + PAGE - 1);
      if (error) throw new Error('Sitemap products query failed', { cause: error });
      for (const row of data as { slug: string; updated_at: string | null }[]) {
        entries.push({ slug: row.slug, updatedAt: row.updated_at });
      }
      if (data.length < PAGE) return entries;
    }
  },
  ['sitemap-products-in-stock'],
  { revalidate: 3600, tags: ['products'] },
);
