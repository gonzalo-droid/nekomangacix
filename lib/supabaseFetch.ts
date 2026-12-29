/**
 * `fetch` para los clientes de Supabase del servidor, con un tiempo máximo.
 *
 * Cuando la base se congela (Disk IO agotado en el plan gratis), cada consulta
 * se quedaba esperando hasta que Vercel cortaba la función a los 300 s: el
 * visitante veía una página en blanco 5 minutos y cada espera seguía ocupando
 * una conexión de la base. Con este corte la consulta falla en segundos, la
 * página muestra `app/error.tsx` (o la versión anterior de la caché) y la base
 * recibe menos peticiones colgadas mientras se recupera.
 */
export const SUPABASE_TIMEOUT_MS = 8_000;

export const fetchWithTimeout: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(SUPABASE_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
};
