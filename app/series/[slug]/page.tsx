import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import JsonLd from '@/components/JsonLd';
import ProductCard from '@/components/ProductCard';
import { breadcrumbJsonLd, meaningfulDescription, typeAndEditorial } from '@/lib/domain/products/seo';
import type { Product } from '@/lib/products';
import { getSeriesIndex, getSeriesProducts } from '@/lib/productsServer';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

// Igual que las fichas: nada se genera en el build, cada serie en su primera
// visita (ISR). Sin loading.tsx: envolvería la página y una serie inexistente
// respondería 200 en vez de 404.
export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

const STATUS_LABEL = { ongoing: 'En curso', completed: 'Completada', single: 'Tomo único' } as const;

async function loadSeries(slug: string) {
  const names = (await getSeriesIndex())[slug];
  if (!names) return null;
  const volumes = await getSeriesProducts(names);
  if (volumes.length === 0) return null;
  return { name: names[0], volumes };
}

/** El primer dato que tenga algún tomo: autor, estado y sinopsis se repiten en la serie. */
function firstOf<T>(volumes: Product[], pick: (p: Product) => T | null | undefined): T | undefined {
  for (const p of volumes) {
    const value = pick(p);
    if (value) return value;
  }
}

function summary(name: string, volumes: Product[]): string {
  const count = `${volumes.length} tomo${volumes.length !== 1 ? 's' : ''}`;
  const author = firstOf(volumes, (p) => p.author?.trim());
  const inStock = volumes.filter((p) => p.stockStatus === 'in_stock').length;
  const preorder = volumes.filter((p) => p.stockStatus === 'preorder').length;
  const availability = [inStock && `${inStock} en stock`, preorder && `${preorder} en preventa`]
    .filter(Boolean)
    .join(' y ');
  return `${name}: ${count} de ${typeAndEditorial(volumes[0])}${author ? `, de ${author}` : ''}. ${
    availability ? `${availability[0].toUpperCase()}${availability.slice(1)}. ` : ''
  }Envíos a todo el Perú.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const series = await loadSeries(slug);
  if (!series) return { title: 'Serie no encontrada', robots: { index: false, follow: true } };
  return pageMetadata({
    title: `${series.name} — ${typeAndEditorial(series.volumes[0])}: todos los tomos en Perú`,
    description: summary(series.name, series.volumes),
    path: `/series/${slug}`,
  });
}

export default async function SeriesPage({ params }: Props) {
  const { slug } = await params;
  if (slug !== slug.toLowerCase()) permanentRedirect(`/series/${slug.toLowerCase()}`);
  const series = await loadSeries(slug);
  if (!series) notFound();

  const { name, volumes } = series;
  const author = firstOf(volumes, (p) => p.author?.trim());
  const status = firstOf(volumes, (p) => p.seriesStatus);
  const synopsis = firstOf(volumes, meaningfulDescription);
  const facts = [
    typeAndEditorial(volumes[0]),
    author,
    `${volumes.length} tomo${volumes.length !== 1 ? 's' : ''}`,
    status && STATUS_LABEL[status],
  ].filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Inicio', path: '/' },
          { name: 'Productos', path: '/products' },
          { name, path: `/series/${slug}` },
        ])}
      />

      <nav aria-label="Ruta de navegación" className="mb-3 sm:mb-6 flex items-center gap-2 text-sm text-gray-500">
        <Link href="/products" className="inline-flex items-center gap-1 min-h-11 hover:text-[#ec4899] transition-colors">
          <ChevronLeft size={16} aria-hidden="true" />
          Productos
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-gray-900 font-medium truncate">{name}</span>
      </nav>

      <div className="mb-10 relative">
        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.2em] text-neko-magenta-ink mb-2">
          {'// Serie'}
        </span>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight">{name}</h1>
        <p className="text-sm sm:text-base text-gray-600 mt-3">{facts.join(' · ')}</p>
        <span className="absolute -bottom-3 left-0 w-20 h-1 bg-gradient-to-r from-[#ec4899] to-[#06b6d4] rounded-full" aria-hidden="true" />
      </div>

      {synopsis && <p className="max-w-3xl text-gray-700 leading-relaxed mb-10">{synopsis}</p>}

      <h2 className="text-lg font-bold text-gray-900 mb-4">Todos los tomos</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5 mb-10">
        {volumes.map((product, idx) => (
          <ProductCard
            key={product.id}
            {...product}
            priority={idx < 4}
            showFavoriteToggle
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
          />
        ))}
      </div>

      <Link href="/products" className="inline-flex items-center min-h-11 text-sm font-bold text-neko-magenta-ink hover:underline underline-offset-2">
        Ver todo el catálogo
      </Link>
    </div>
  );
}
