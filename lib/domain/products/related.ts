import type { Product } from '@/lib/products';

type Scored = { product: Product; score: number };

/** Número de tomo: el último número del título ("AOHA RIDE 03" → 3). */
export function volumeNumber(title: string): number | null {
  const m = title.match(/(\d{1,4})\D*$/);
  return m ? Number(m[1]) : null;
}

/**
 * Tomos de la misma serie en orden de lectura desde el actual: primero los que
 * siguen (04, 05…), después los anteriores (01, 02…) y al final los sin número.
 */
function readingOrder(current: number | null, p: Product): [number, number] {
  const v = volumeNumber(p.title);
  if (v === null || current === null) return [2, v ?? 0];
  return v > current ? [0, v] : [1, v];
}

export function findRelatedProducts(target: Product, pool: Product[], limit = 8): Product[] {
  const current = volumeNumber(target.title);
  const scored: Scored[] = pool
    .filter((p) => p.id !== target.id)
    .map((p) => {
      let score = 0;
      if (target.series && p.series === target.series) score += 100;
      if (target.demographic && p.demographic === target.demographic) score += 30;
      if (p.editorial === target.editorial) score += 10;
      if (p.countryCode === target.countryCode) score += 5;
      if (p.type === target.type) score += 3;
      return { product: p, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => {
      const sameSeries = target.series && a.product.series === target.series && b.product.series === target.series;
      if (!sameSeries) return b.score - a.score;
      const [ga, va] = readingOrder(current, a.product);
      const [gb, vb] = readingOrder(current, b.product);
      return ga - gb || va - vb;
    });

  return scored.slice(0, limit).map((r) => r.product);
}

export function splitRelatedBySeries(target: Product, related: Product[]) {
  const sameSeries = target.series
    ? related.filter((p) => p.series === target.series)
    : [];
  const others = related.filter((p) => !sameSeries.includes(p));
  return { sameSeries, others };
}
