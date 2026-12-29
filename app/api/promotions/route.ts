import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchWithTimeout } from '@/lib/supabaseFetch';

export const revalidate = 60; // revalidate every minute

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    // Next prerenderiza esta ruta en el build. Si Supabase está congelado, sin
    // este límite la consulta se cuelga más de 60 s y el build entero falla.
    { auth: { persistSession: false }, global: { fetch: fetchWithTimeout } }
  );

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('promotions')
    .select('*')
    .eq('is_active', true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gte.${now}`);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}
