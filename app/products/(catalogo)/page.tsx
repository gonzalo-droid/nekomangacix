import type { Metadata } from 'next';
import { Suspense } from 'react';
import { unstable_cache } from 'next/cache';
import { notFound } from 'next/navigation';
import ProductsClient from './ProductsClient';
import {
  ITEMS_PER_PAGE,
  parseCatalogQuery,
  queryCatalogFacets,
  queryCatalogPage,
  querySimilarProducts,
  type CatalogQuery,
} from '@/lib/domain/products/catalog';
import { describeCatalogView } from '@/lib/domain/products/catalogSeo';
import { getCatalogOverview } from '@/lib/domain/products/availability';
import { pageMetadata } from '@/lib/seo';

// Tope de la función en Vercel. Con la base congelada, las páginas esperaban
// los 300 s por defecto antes de fallar; las consultas ya cortan a los 8 s
// (lib/supabaseFetch.ts) y esto evita que una página cuelgue más que eso.
export const maxDuration = 30;

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = parseCatalogQuery(await searchParams);
  const view = describeCatalogView(query, await getCatalogOverview());
  return pageMetadata(view);
}

async function loadCatalog(query: CatalogQuery) {
  const [page, facets] = await Promise.all([
    queryCatalogPage(query),
    queryCatalogFacets(query),
  ]);
  return {
    products: page.products,
    total: page.total ?? facets.total,
    facets,
  };
}

/**
 * Cualquier vista sin búsqueda de texto (sin filtros, "En stock", una
 * editorial, la página 2…) es igual para todos: se cachea una hora, con la
 * consulta como clave, y el admin la invalida con la etiqueta `products`.
 * Las búsquedas son de cola larga y van en vivo.
 */
const loadCachedCatalog = unstable_cache(
  async (query: CatalogQuery) => loadCatalog(query),
  ['catalog-view'],
  // Una hora: el admin invalida la etiqueta `products` al guardar, así que el
  // plazo solo cubre cambios hechos directo en Supabase. Con 5 minutos, los
  // bots que recorren filtros regeneraban miles de vistas por hora.
  { revalidate: 3600, tags: ['products'] },
);

/**
 * Si Supabase falla (timeouts esporádicos), la función cacheada lanza y no se
 * guarda nada; se reintenta una vez en vivo. Si también falla, el error llega
 * a `app/error.tsx` en vez de mostrar un catálogo vacío.
 */
async function loadCatalogView(query: CatalogQuery) {
  if (query.search) return loadCatalog(query);
  try {
    return await loadCachedCatalog(query);
  } catch (err) {
    console.error('[catalog] cached view failed, retrying live', err);
    return loadCatalog(query);
  }
}

export default async function ProductsPage({ searchParams }: Props) {
  const query = parseCatalogQuery(await searchParams);
  const { products, total, facets } = await loadCatalogView(query);

  const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
  // Una página después de la última no existe: 404, para que Google la suelte,
  // en vez de una página de error que además reintenta contra la base.
  if (query.page > totalPages) notFound();
  // Búsqueda sin coincidencias exactas: se ofrecen los más parecidos en vez
  // de una página vacía (errores de tipeo, nombres alternativos).
  const similar = query.search && total === 0 ? await querySimilarProducts(query.search) : [];
  const { heading } = describeCatalogView(query, await getCatalogOverview());

  return (
    <Suspense fallback={null}>
      <ProductsClient
        products={products}
        total={total}
        totalPages={totalPages}
        facets={facets}
        query={query}
        heading={heading}
        similar={similar}
      />
    </Suspense>
  );
}
