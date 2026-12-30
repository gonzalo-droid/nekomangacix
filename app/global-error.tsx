'use client';

import { useEffect } from 'react';
import { WHATSAPP_URL } from '@/lib/site';

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Último recurso cuando falla el propio layout raíz o `app/error.tsx` no puede
 * mostrarse. Sin este archivo, durante las caídas de Supabase Vercel buscaba
 * una página 500 estática que no existía en el build y el visitante recibía
 * una respuesta vacía. No usa el layout ni sus providers a propósito: tiene que
 * funcionar aunque sean ellos los que fallan.
 */
export default function GlobalError({ error, reset }: Props) {
  useEffect(() => {
    console.error('Error global no controlado:', error);
  }, [error]);

  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          background: '#0b0b10',
          color: '#f5f5f5',
          textAlign: 'center',
          padding: '24px',
        }}
      >
        <main style={{ maxWidth: 480 }}>
          <p style={{ fontSize: 11, letterSpacing: '0.25em', textTransform: 'uppercase', color: '#ec4899' }}>
            {'// Neko Manga Cix'}
          </p>
          <h1 style={{ fontSize: 28, margin: '12px 0' }}>La tienda no responde en este momento</h1>
          <p style={{ color: '#a1a1aa', lineHeight: 1.5 }}>
            Es un problema de nuestro lado. Prueba de nuevo en unos minutos o escríbenos por
            WhatsApp y te ayudamos con tu pedido.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={reset}
              style={{
                padding: '12px 24px',
                borderRadius: 8,
                border: 'none',
                background: 'linear-gradient(to right, #ec4899, #f97316)',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reintentar
            </button>
            <a
              href={WHATSAPP_URL}
              style={{
                padding: '12px 24px',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#f5f5f5',
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              Escribir por WhatsApp
            </a>
          </div>
          {error.digest && (
            <p style={{ marginTop: 32, fontSize: 12, color: '#71717a' }}>
              Código de referencia: <span style={{ fontFamily: 'monospace' }}>{error.digest}</span>
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
