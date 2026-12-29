import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SOCIAL_IMAGE_SIZE, getSocialImageUrl } from '@/lib/cloudinary';
import {
  productBreadcrumbJsonLd,
  productJsonLd,
  productPath,
  productSeoDescription,
  productSeoTitle,
} from '@/lib/domain/products/seo';
import { pageMetadata } from '@/lib/seo';
import { DEFAULT_OG_IMAGE } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import {
  getProductBySlugServer,
  getRelatedProductsServer,
} from '@/lib/productsServer';
import ProductDetailClient from './ProductDetailClient';

type Props = { params: Promise<{ slug: string }> };

// ISR: revalida cada hora. Los cambios hechos desde el admin invalidan la ficha
// al instante (revalidatePath en las rutas de /api/admin/products); la hora solo
// cubre ediciones hechas directo en Supabase o por scripts. Con 60 s, los bots
// regeneraban 6k fichas sin parar y agotaban el Disk IO de Supabase.
export const revalidate = 3600;

// Tope de la función en Vercel. Con la base congelada, las páginas esperaban
// los 300 s por defecto antes de fallar; las consultas ya cortan a los 8 s
// (lib/supabaseFetch.ts) y esto evita que una página cuelgue más que eso.
export const maxDuration = 30;

// Ninguna ficha se genera en el build: cada una se genera en su primera visita y
// queda en caché (ISR). Prerenderizar las ~6k fichas hacía ~18k consultas a
// Supabase por despliegue, agotaba su Disk IO y las fichas pasaban el límite de
// 60 s del build. Un producto nuevo del admin ya es visible sin redesplegar.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlugServer(slug);
  // Sin esto el layout aporta su `index, follow` y la respuesta sale con dos
  // meta robots contradictorios: `index, follow` y el `noindex` que agrega Next
  // al renderizar el not-found.
  if (!product) {
    return {
      title: 'Producto no encontrado',
      robots: { index: false, follow: true },
    };
  }

  const firstImage = product.images[0];
  const socialImage = firstImage ? getSocialImageUrl(firstImage) : null;

  return pageMetadata({
    title: productSeoTitle(product),
    description: productSeoDescription(product),
    path: productPath(slug),
    // Solo las imágenes de Cloudinary se pueden llevar a 1200×630; cualquier
    // otra referencia cae en la imagen de marca.
    image:
      socialImage && socialImage.startsWith('http')
        ? { url: socialImage, ...SOCIAL_IMAGE_SIZE, alt: product.title }
        : DEFAULT_OG_IMAGE,
  });
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlugServer(slug);
  if (!product) notFound();

  const relatedProducts = await getRelatedProductsServer(slug, 12);

  return (
    <>
      <JsonLd data={[productJsonLd(product), productBreadcrumbJsonLd(product)]} />
      <ProductDetailClient product={product} relatedProducts={relatedProducts} />
    </>
  );
}
