import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { fetchWithTimeout } from '@/lib/supabaseFetch';

// Se responde en cada petición, no en el build: si Supabase está caído durante
// un deploy, el build se colgaba en esta ruta. La consulta queda en caché un
// minuto, igual que antes con `revalidate = 60`.
export const dynamic = 'force-dynamic';

/** Lanza si Supabase falla, para que un error no quede guardado en la caché. */
const loadActivePromotions = unstable_cache(
  async () => {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false }, global: { fetch: fetchWithTimeout } }
    );

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('promotions')
      .select('*')
      .eq('is_active', true)
      .or(`starts_at.is.null,starts_at.lte.${now}`)
      .or(`ends_at.is.null,ends_at.gte.${now}`);

    if (error) throw new Error(error.message);
    return data;
  },
  ['active-promotions'],
  { revalidate: 60 },
);

export async function GET() {
  try {
    return NextResponse.json({ data: await loadActivePromotions() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
