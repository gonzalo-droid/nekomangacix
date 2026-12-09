import type { MetadataRoute } from 'next';
import { getCatalogOverview } from '@/lib/domain/products/availability';
import { indexableCatalogPaths } from '@/lib/domain/products/catalogSeo';
import { getProductSitemapEntries, getSeriesIndex } from '@/lib/productsServer';
import { absoluteUrl } from '@/lib/site';

type Entry = MetadataRoute.Sitemap[number];

// Sin `lastModified`: estas páginas no tienen una fecha de cambio real, y una
// fecha inventada (la del build, igual para todas) le enseña a Google a
// ignorar el dato también donde sí es cierto.
const STATIC_ROUTES: Entry[] = [
  { url: absoluteUrl('/'),                         changeFrequency: 'daily',   priority: 1.0 },
  { url: absoluteUrl('/products'),                 changeFrequency: 'daily',   priority: 0.9 },
  { url: absoluteUrl('/events'),                   changeFrequency: 'weekly',  priority: 0.6 },
  { url: absoluteUrl('/about'),                    changeFrequency: 'monthly', priority: 0.5 },
  { url: absoluteUrl('/contact'),                  changeFrequency: 'monthly', priority: 0.5 },
  { url: absoluteUrl('/faq'),                      changeFrequency: 'monthly', priority: 0.4 },
  { url: absoluteUrl('/shipping'),                 changeFrequency: 'monthly', priority: 0.3 },
  { url: absoluteUrl('/terms'),                    changeFrequency: 'yearly',  priority: 0.2 },
  { url: absoluteUrl('/privacy'),                  changeFrequency: 'yearly',  priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Las vistas del catálogo con página propia (un tipo, preventas, en stock,
  // una editorial, un país), solo las que hoy tienen productos: la misma regla
  // que aplica la página al decidir su `index`/`noindex`.
  const catalogRoutes: Entry[] = indexableCatalogPaths(await getCatalogOverview()).map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  // Misma fuente que decide qué fichas existen (`generateStaticParams`).
  const products = await getProductSitemapEntries();
  const productRoutes: Entry[] = products.map(({ slug, updatedAt }) => ({
    url: absoluteUrl(`/products/${slug}`),
    ...(updatedAt ? { lastModified: updatedAt } : {}),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  // Una página por serie (`/series/[slug]`). Si el índice falla, el sitemap
  // sale sin series en vez de caerse entero.
  const seriesRoutes: Entry[] = Object.keys(await getSeriesIndex().catch(() => ({}))).map((slug) => ({
    url: absoluteUrl(`/series/${slug}`),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  return [...STATIC_ROUTES, ...catalogRoutes, ...seriesRoutes, ...productRoutes];
}
