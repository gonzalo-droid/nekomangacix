# Auditoría UX/UI, accesibilidad y SEO — Neko Manga Cix (Proyecto existente, 2026-12-07)

Medido contra producción (`https://www.nekomangacix.com`, despliegue de `aa328e1`).
UX/UI y accesibilidad con la skill `ux-audit`; SEO con `seo-audit`; las guías de
`ui-ux-pro-max` solo respaldan los arreglos (columna **Guía**). No se corrigió
nada: este documento es solo diagnóstico.

Antecedentes que no se repiten: [ux-audit-2026-11-09.md](ux-audit-2026-11-09.md)
(tandas 1–8 corregidas), [analisis-conversion-2026-11-11.md](analisis-conversion-2026-11-11.md)
(tandas 1–7 de conversión) y el reporte SEO del 2026-11-13 de la rama
`seo/auditoria`, cuyos 4 arreglos **siguen sin desplegarse**.

## Resumen

**Puntaje general: 3.4 / 5** (el 2026-11-09 era 2.9).

La accesibilidad automática quedó limpia: Lighthouse da **100 en accesibilidad en
las 14 páginas públicas** (móvil) y axe no marca nada en 375 y 1280 px. Lo que
queda pesa más en ventas y en Google que en accesibilidad:

1. **[Alto] Google no ve la canónica ni el `noindex` del catálogo.** En `/products` el
   `<title>`, la canónica y el meta robots llegan en el byte ~93 000, cuando
   `</head>` cierra en el byte 1 712 (también con el User-Agent de Googlebot).
2. **[Alto] Un tercio de las portadas da 404**, entre ellas 33 de los 155 productos en
   stock (21 %). Una sale **segunda** en el catálogo por defecto (Ashita no Joe 01)
   y otra **primera** en Preventas (¿Dónde está Bluey en Navidad?).
3. **[Alto] Buscar con un error de tipeo frecuente termina en un callejón sin salida.**
   "one pice" da 0 en el buscador y en el catálogo, y el estado vacío solo dice
   "Intenta ajustar los filtros".

## Puntaje por área

| Área | Puntaje | Nota |
|---|---|---|
| Usabilidad | 3 | Flujo de compra corto y bien validado; el callejón de la búsqueda vacía resta |
| Accesibilidad | 3 | Lighthouse 100 y axe 0 en móvil y escritorio; un enlace sin nombre entre 768 y 1023 px (arreglo de una línea) |
| Diseño visual | 4 | Identidad consistente; sin hallazgos medios |
| Responsive / Adaptativo | 3 | Sin desborde en ningún ancho; filtros apretados en tablet, productos lejos en el home móvil |
| Estados | 4 | Validación, foco al error, toast, 404 real y confirmación del pedido muy bien resueltos |
| Contenido / Textos | 3 | Portadas rotas visibles, tomos relacionados desordenados |
| Rendimiento percibido | 4 | CLS 0 en todo; LCP de laboratorio 2,4–4,3 s |
| Consistencia / Sistema de diseño | 4 | Modo oscuro forzado a claro a propósito; quedan restos (`ThemeToggle`, CLAUDE.md) |
| SEO técnico | 3 | Base sólida (308, robots, sitemap, 404 real); metadata del catálogo en el body |
| Datos estructurados | 3 | Product/Offer/Breadcrumb válidos; un tercio con imagen 404, sin devolución ni envío |
| Indexación / cobertura | 3 | 100 % de productos en el sitemap; vistas vacías indexables y paginación sin enlaces |

## Hallazgos

### [Alto] La metadata del catálogo se sirve dentro del `<body>`
- **Dónde:** `/products`, `?page=2`, `?editorial=…` · [app/products/page.tsx:21](../app/products/page.tsx) (`generateMetadata` async) + `app/products/loading.tsx`
- **Evidencia:** `curl -A Googlebot /products` → `</head>` en el byte 1 712, `<title>` en 93 078, `rel="canonical"` en 93 737. En la ficha, `<title>` va en el byte 2 990, dentro del head. Lighthouse SEO de `/products`: 92 (falla `meta-description`).
- **Problema:** con `loading.tsx`, Next 16 transmite la metadata en streaming detrás del Suspense. Google ignora `rel=canonical` fuera del `<head>`, y no hay garantía de que respete el `noindex` de las vistas paginadas o vacías.
- **Arreglo:** `htmlLimitedBots` en `next.config` que incluya Googlebot y Bingbot (o `/.*/`), para que reciban la metadata en el head. Verificar con el mismo `curl`.

### [Alto] Portadas que dan 404 en Cloudinary, visibles en las primeras filas
- **Dónde:** catálogo, Preventas, fichas, JSON-LD y og:image · [lib/domain/products/seo.ts:76](../lib/domain/products/seo.ts)
- **Evidencia:** en una muestra aleatoria de 150 fichas, 52 dan 404 (34,7 %). En stock: 33 de 155 (21,3 %), igual que el 13-nov (`ashita-no-joe-01`, `nana-01`, `oshi-no-ko-16`, `koe-no-katachi-01`…). En `/products` (375 px) la tarjeta 2 muestra el marcador 📚. En `?stock=preorder` (768 px), la tarjeta 1.
- **Problema:** un libro sin portada vende menos y transmite descuido justo en el primer pantallazo. Además, Google recibe datos estructurados con una imagen rota.
- **Arreglo:** (1) datos: volver a subir las portadas, empezando por las 33 en stock; (2) código: en el orden "Recomendados", mandar al final los productos sin portada válida. Hace falta marcar en la base cuáles la tienen, porque hoy no se sabe sin pedirla.
- **Guía:** `content-priority` (mostrar primero el contenido principal en móvil).

### [Alto] La búsqueda con un error de tipeo termina en un callejón sin salida
- **Dónde:** buscador del encabezado y `/products?search=` · [app/products/ProductsClient.tsx:444](../app/products/ProductsClient.tsx) (`EmptyState`), [components/SearchDropdown.tsx:135](../components/SearchDropdown.tsx), `search_products_fuzzy` en `supabase/migrations/014_search_text.sql:100`
- **Evidencia:** `?search=one+pice` → "No se encontraron productos". La RPC aproximada devuelve `[]` para "one pice" y en cambio acierta "one piese" y "chainsow". El desplegable muestra "Sin resultados para…" sin ninguna salida.
- **Problema:** quien escribe el nombre de una serie popular con una letra de menos se va sin ver un solo producto. En una tienda de preventas, ese cliente justamente quería pedir algo.
- **Arreglo:** que el estado vacío ofrezca series populares o productos en stock, un enlace "¿No lo encuentras? Te lo conseguimos" a WhatsApp con la búsqueda prellenada, y "Ver todo el catálogo". Revisar también el umbral de `word_similarity` (0,5 por palabra) para palabras de 4 letras.
- **Guía:** Search / No Results ("Show 'No results' with suggestions"; anti-patrón: "No results found."); `empty-states`.

### [Alto] El enlace "Ingresar" no tiene nombre accesible entre 768 y 1023 px
- **Dónde:** encabezado, en tablet · [components/UserMenu.tsx:41-48](../components/UserMenu.tsx)
- **Evidencia:** axe `link-name` [serious] en `/products?stock=preorder` a 768 px. El texto "Ingresar" usa `hidden lg:inline`, así que por debajo de 1024 px el enlace queda solo con el ícono.
- **Arreglo:** `aria-label="Ingresar"` en el `<Link>` (o pasar el texto a `sr-only lg:not-sr-only`).
- **Guía:** `aria-labels` (aria-label en botones y enlaces que solo tienen ícono); icon-context-accessibility.

### [Alto] Vistas vacías del catálogo indexables y sin analítica (vigentes del 13-nov)
- **Evidencia:** `?editorial=Shueisha`, `?editorial=Kamite`, `?type=comic` y `?type=protective_sleeve` responden `index, follow` con "0 títulos". El HTML del home no trae `gtag` ni `google-site-verification`.
- **Arreglo:** mergear y desplegar `seo/auditoria` (57f3377 y los otros tres commits). Configurar `NEXT_PUBLIC_GA_ID` y `NEXT_PUBLIC_GSC_VERIFICATION` en Vercel; esa parte la tienes que hacer tú.

### [Medio] En el carrito móvil, "Confirmar pedido" queda a casi 3 pantallas
- **Dónde:** `/cart` (375 px) · [app/cart/page.tsx:604](../app/cart/page.tsx) (`<CartSuggestions>` entre los productos y el formulario)
- **Evidencia:** con 1 producto: sugerencias en y=758, teléfono en y=1408, botón en y=2272 (pantalla de 812). Entre el producto y el formulario hay un carrusel de 12 tomos.
- **Problema:** quien ya decidió comprar tiene que pasar por todas las sugerencias para llegar al formulario.
- **Arreglo:** mover `CartSuggestions` debajo del formulario, o mostrar debajo del total un "Continuar con el pedido" que lleve al formulario.
- **Guía:** `primary-action` (un solo CTA principal; lo secundario va subordinado); `progressive-disclosure`.

### [Medio] El home móvil muestra el primer producto a 1,4 pantallas
- **Dónde:** `/` (375 px) · [components/home/CampaignHero.tsx](../components/home/CampaignHero.tsx)
- **Evidencia:** la primera portada aparece en y=1146 con un viewport de 812. El primer pantallazo lo ocupan el titular, dos botones y una tarjeta grande con el logo.
- **Arreglo:** en móvil, ocultar la tarjeta del logo o reemplazarla por una fila de portadas reales (la campaña o lo último en stock).
- **Guía:** `content-priority`.

### [Medio] Los filtros quedan apretados en tablet
- **Dónde:** `/products` a 768 px · [app/products/ProductsClient.tsx:259](../app/products/ProductsClient.tsx) (`hidden md:block md:col-span-1`)
- **Evidencia:** captura a 768 px: "En sto…", "Preve…", "Limpiar todo" partido en dos líneas y el placeholder "Título, edito…" cortado.
- **Arreglo:** mostrar la barra lateral desde `lg`; entre 768 y 1023 px usar el mismo panel deslizable que en móvil.
- **Guía:** Responsive / Breakpoint Testing (probar 768 y 1024); Compact Label Overflow.

### [Medio] Los tomos relacionados salen desordenados
- **Dónde:** ficha, "Más de AOHA RIDE y similares" · [lib/productsServer.ts:143](../lib/productsServer.ts) y `pickRelated`
- **Evidencia:** en `aoha-ride-03`: 01, 10, 13, 06, 09, 12, 04, 08, 11, 07, 05, 02.
- **Arreglo:** ordenar los tomos de la serie por número, empezando por el siguiente al actual (04, 05…) y después los anteriores.

### [Medio] "Recomendados" en realidad es orden alfabético
- **Dónde:** orden por defecto del catálogo · [lib/domain/products/catalog.ts:184](../lib/domain/products/catalog.ts) (`recommended: { column: 'title', ascending: true }` dentro de cada grupo de stock)
- **Evidencia:** las primeras tarjetas son AOHA RIDE, ASHITA NO JOE y ATTACK ON TITAN; en Preventas, "¿DÓNDE ESTÁ BLUEY…", 10TH 01, 10TH 02. Lo que manda es la primera letra.
- **Arreglo:** dentro de cada grupo, priorizar destacados (`attributes.featured`), novedades y productos con portada, y dejar el título como desempate.

### [Medio] SEO de contenido (vigente)
- La paginación del catálogo no tiene `href`: los botones no son enlaces y Google no llega más allá de la página 1 desde el catálogo ([ProductsClient.tsx:92,324](../app/products/ProductsClient.tsx)). Se arregla con `<Link href="?page=N">`.
- La meta description es idéntica en todos los tomos de una serie: `chainsaw-man-02` a `-23` repiten la misma ([lib/domain/products/seo.ts:58-69](../lib/domain/products/seo.ts)). Se arregla anteponiendo título y número de tomo.
- El og:url del home apunta a `/index` y `/index` responde 200 ([app/layout.tsx:52](../app/layout.tsx)). Lo arregla ee82f44.
- El Offer no trae `shippingDetails`; la política de devolución está en 4b73d95, sin desplegar.
- `nekomangacix.vercel.app` responde 200: hay que redirigirlo desde Vercel → Domains.

### [Bajo]
- **Áreas táctiles bajo 24 px:** "Ingresar" (78×20, encabezado de escritorio), "Consultar por WhatsApp" (162×16, ficha, [ProductDetailClient.tsx:435](../app/products/%5Bslug%5D/ProductDetailClient.tsx)) e "Instagram" (68×18, pie). Seguramente cumplen la excepción por espaciado de WCAG 2.5.8, pero el de WhatsApp es casi un CTA: conviene darle `py-2`.
- **Encabezado duplicado en el panel de filtros móvil:** "Filtros" en el diálogo ([ProductsClient.tsx:234](../app/products/ProductsClient.tsx)) y "FILTROS" en [Filters.tsx:205](../components/Filters.tsx).
- **El titular visible del home es un `<h2>`;** el `<h1>` es `sr-only` ([app/page.tsx:54](../app/page.tsx), [CampaignHero.tsx:153](../components/home/CampaignHero.tsx)). Funciona, pero lo natural es que el titular visible sea el `<h1>`.
- **`/links`:** "Ofertas y stock ✨" lleva a `?stock=in_stock`, donde no hay ofertas ([app/links/page.tsx:78](../app/links/page.tsx)).
- **Restos del modo oscuro:** `forcedTheme="light"` desde el 2026-11-12, pero CLAUDE.md todavía describe el selector y `components/ThemeToggle.tsx` no se usa.
- **SEO menor:** 155 de 302 títulos de ficha pasan los 60 caracteres por el sufijo "— Manga X en Perú · NEKO MANGA CIX"; `/coming-soon` repite la marca en el título (lo arregla 0c27a67); slugs en mayúsculas dan 404 en vez de redirigir; no hay `/llms.txt`.

## Flujo: home → buscar/filtrar → ficha → carrito → pedido

Recorrido en 375 px. El pedido se simuló sustituyendo `fetch('/api/orders')` y
`window.open` en el navegador: no llegó nada a la base.

| Paso | Toques | Observación |
|---|---|---|
| Home → "Ver catálogo" o buscar | 1 | El buscador está a la vista desde el inicio; el primer producto del home está a 1,4 pantallas |
| Catálogo → filtro | 2 | El panel abre como diálogo, cierra con Escape y devuelve el foco al botón |
| Tarjeta → ficha | 1 | Precio (y=602) y "Agregar" (y=757) caen en el primer pantallazo |
| Agregar | 1 | El toast confirma y muestra cuánto falta para el envío gratis, con "Ver carrito" |
| Carrito → formulario | scroll | **Punto de abandono probable:** el botón queda en y=2272, detrás de las sugerencias |
| Teléfono + entrega + pago + confirmar | 4 + 1 campo | Si falta algo, marca cada error junto a su campo y lleva el foco al primero |
| Confirmación → WhatsApp | 1 | "Tu pedido está listo para enviar", con el monto, el número de Yape y el botón de WhatsApp |

En total son unos **11 toques y 1 campo** desde el home. No hay pasos de más; la
fricción está en el scroll del carrito y en las búsquedas que no encuentran nada.

## Lighthouse móvil (producción, 2026-12-07)

| Página | Perf | A11y | BP | SEO | LCP |
|---|---|---|---|---|---|
| Home | 97* | 100 | 100 | 100 | 2,5 s |
| Catálogo | 85* | 100 | 96 | 92 | 4,1 s |
| Ficha (aoha-ride-03) | 90 | 100 | 100 | 100 | 3,5 s |
| Carrito | 97 | 100 | 100 | 63† | 2,6 s |
| FAQ / Términos / Privacidad / Envíos | 98–99 | 100 | 100 | 100 | 2,2–2,4 s |
| Nosotros / Contacto / Eventos | 95–100 | 100 | 100 | 100 | 1,5–3,0 s |
| Login / Registro | 97 | 100 | 96 | 63† | 2,6 s |
| Links | 78 | 100 | 100 | 69† | 6,1 s |

\* En la primera corrida, home, catálogo y contacto dieron un TBT de 1–2 s ("Unattributable"); al repetirlas bajó a 18–124 ms. Se muestra la segunda corrida.
† `noindex` intencional (carrito, auth, links): no es un problema.

JSON en `/private/tmp/claude-502/s/537748032505/scratchpad/ux/lh/` y `…/scratchpad/seo/`.

## Lo que está bien (no romperlo al corregir)

- **Accesibilidad automática limpia:** Lighthouse da 100 en las 14 páginas y axe 0 en home, catálogo, ficha y carrito, a 375 y 1280 px. El contraste crítico del 9-nov quedó resuelto.
- **Sin scroll horizontal** en 375, 768, 1024 y 1280 px en ninguna ruta revisada.
- **Checkout:** labels y `autocomplete` (`tel`, `name`, `street-address`), errores junto a cada campo, foco al primer error y confirmación clara con el siguiente paso.
- **404 real** (HTTP 404, `noindex`) con salidas útiles: catálogo, preventas, inicio y contacto.
- **Fichas:** un solo h1, canónica propia, Product + BreadcrumbList válidos y `availability` coherente con el stock. Redirecciones apex/http con 308, robots y sitemap correctos (6 019 de 6 019 productos).

## No verificado

- **Datos de campo** (CrUX, INP real) y el informe de cobertura de Search Console: el sitio no tiene GA ni Search Console configurados.
- **Cómo trata Google de verdad** la canónica y el `noindex` dentro del body: es una inferencia a partir de su documentación.
- **Las portadas rotas en todo el catálogo:** se midió una muestra de 150 más los 155 en stock.
- **Lectores de pantalla reales** (VoiceOver, NVDA) y navegadores fuera de Chromium.
- **Modo oscuro:** no aplica, el sitio va forzado en claro.
- **Vistas con sesión** (`/profile`, `/orders`) y `/admin`: quedaron fuera del alcance.
- **Un pedido real:** se simuló a propósito.

## Backlog (orden: impacto en ventas ÷ esfuerzo)

| # | Tanda | Hallazgos | Esfuerzo | Quién |
|---|---|---|---|---|
| 1 | Que Google vea bien el catálogo | `htmlLimitedBots` · mergear y desplegar `seo/auditoria` · paginación con `<Link>` · descripción con número de tomo | bajo | código |
| 2 | Medir | `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`, redirigir `vercel.app` | bajo | tú (Vercel) |
| 3 | Portadas | Volver a subir las 33 en stock y después el resto · marcar en la base qué productos tienen portada válida | medio | tú (datos) + código |
| 4 | Búsqueda sin callejón | Estado vacío con sugerencias y WhatsApp · desplegable con salida · umbral de la búsqueda aproximada | bajo-medio | código |
| 5 | Comprar desde el móvil, segunda parte | Sugerencias del carrito debajo del formulario · productos antes en el home móvil · `aria-label` de "Ingresar" | bajo | código |
| 6 | Orden y descubrimiento | "Recomendados" por destacados, novedades y portada · tomos relacionados en orden | medio | código |
| 7 | Tablet y pulido | Filtros como panel deslizable hasta `lg` · los hallazgos bajos | bajo | código |
| 8 | Grandes (ya en el backlog de conversión) | Páginas `/series/[slug]` · `shippingDetails` en el Offer · LCP del catálogo | alto | código |

## Siguiente paso

Las tandas 1 y 5 son casi todo líneas sueltas y atacan los dos problemas de más
impacto que dependen del código: la indexación del catálogo y el abandono en el
carrito móvil. Las tandas 2 y 3 dependen de ti (Vercel y datos) y conviene
arrancarlas en paralelo.

---

# Corrección — tandas 1 y 5 (2026-12-08)

En la rama `audit/ux-seo-2026-12-07`, sin push. Verificado en el dev server
(`localhost:3100`) y con `npm run build`. **Nada de esto está en producción
todavía.**

## Qué cambió

| Hallazgo | Arreglo | Commit |
|---|---|---|
| Vistas vacías indexables, og:url `/index`, devolución en el Offer, título de `/coming-soon` | Merge de `seo/auditoria` (4 commits del 13-nov) | `cb00bc2` |
| Metadata del catálogo en el `<body>` | `htmlLimitedBots` en `next.config.ts`: la lista de Next más `Googlebot` | `8a4da0c` |
| Paginación sin enlaces | `<nav aria-label="Paginación">` con `<a href="?page=N">`, `rel="prev/next"`; el clic normal sigue siendo navegación del cliente y Ctrl/⌘-clic abre otra pestaña | `f6d90d9` |
| Descripción idéntica entre tomos | La descripción empieza con el título del tomo ("CHAINSAW MAN 05: …") | `861f1c0` |
| "Ingresar" sin nombre en tablet | `aria-label="Ingresar"`, ícono `aria-hidden` y área de 44×44 | `fef6313` |
| "Confirmar pedido" a casi 3 pantallas en el carrito móvil | Botón "Completar pedido ↓" junto a "Continuar comprando" (solo móvil) que salta al formulario; las sugerencias se quedan donde estaban, que fue una decisión anterior | `2eff9cc` |
| Primer producto del home a 1,4 pantallas | En móvil y tablet se oculta la tarjeta decorativa del logo; la tarjeta con fecha de un evento se queda | `3653d62` |

## Antes / Después

| Medición | Antes (producción) | Después (dev) |
|---|---|---|
| `/products` con Googlebot: `<title>` respecto de `</head>` | byte 93 078, después del head (1 712) | byte 2 779, dentro del head (4 700) |
| `/products` con Googlebot: canónica | en el body | en el head (byte 8 834 < 10 283) |
| Enlaces `?page=` en el HTML del catálogo | 0 | `?page=2`, `?page=3`, `?page=335` |
| Meta description de `chainsaw-man-05` y `-06` | idénticas | distintas (empiezan con el título) |
| Home 375 px: y del primer producto | 1 146 | 840 (la sección de productos asoma en el primer pantallazo) |
| Carrito 375 px: distancia al formulario | scroll de 1 408 px | 1 toque (el formulario queda en y=96) |
| axe a 768 px en `/products?stock=preorder` | `link-name` [serious] | 0 |

| Área | Antes | Después |
|---|---|---|
| Accesibilidad | 3 | 4 |
| Responsive / Adaptativo | 3 | 3 (faltan los filtros de tablet, tanda 7) |
| Usabilidad | 3 | 3 (falta la búsqueda sin callejón, tanda 4) |
| SEO técnico | 3 | 4 |
| Indexación / cobertura | 3 | 4 |

## Verificación

- `tsc --noEmit` limpio. `npm run build` compila y genera las 6 065 páginas.
- Lint: 10 errores y 12 avisos, igual que antes (todos preexistentes).
- Clic en "Página 2": la URL cambia a `?page=2` sin recargar, `aria-current` en 2 y aparece "← Anterior" con `/products`.
- Sin desborde a 320 y 375 px en el carrito con el botón nuevo.

## No verificado

- El comportamiento real de Google: solo se puede confirmar después del despliegue, con la inspección de URL de Search Console.
- Que los usuarios normales sigan recibiendo la metadata en streaming. No cambia nada para ellos: `htmlLimitedBots` solo afecta a los bots de la lista.

## Lo que sigue

Tandas 2 y 3 (tuyas: Vercel y portadas), y tandas 4, 6 y 7 en el código.

---

# Corrección — tandas 6, 7 y 8 (2026-12-09)

Rama `feat/tandas-6-7-8`. Verificado en local contra la base de producción, a 375, 768, 1024 y 1280 px.

## Qué cambió

| Tanda | Cambio | Antes → después |
|---|---|---|
| 6 | "Recomendados" sube los destacados (`attributes.featured`) dentro de cada grupo de stock | AOHA RIDE, ASHITA NO JOE… → Chainsaw Man 03, Marin, Vegeta |
| 6 | Tomos relacionados en orden de lectura desde el actual | `aoha-ride-03`: 01, 10, 13, 06… → 04, 05… 13, 01, 02 |
| 7 | Filtros: barra lateral desde `lg`; en tablet, el panel deslizable | 768 px: "En sto…", "Limpiar todo" partido → panel con opciones completas |
| 7 | Buscador del encabezado desde `lg`; en tablet, la fila completa | 768 px: buscador de 66 px y 7 px de scroll horizontal → sin scroll |
| 7 | "Filtros" una sola vez en el panel; WhatsApp de la ficha con `py-2` | WhatsApp 16 → 32 px de alto |
| 7 | Slug en mayúsculas redirige; `/links` sin "Ofertas"; CLAUDE.md con el tema claro | `/products/AOHA-RIDE-03`: 404 → 308 |
| 8 | `shippingDetails` en el Offer (S/ 15, gratis desde S/ 100) | ausente → presente |
| 8 | `preconnect` a Cloudinary y `fetchpriority="high"` en las portadas prioritarias | el LCP del catálogo es la primera portada, que abría conexión nueva |
| 8 | Páginas `/series/[slug]`: tomos en orden, sinopsis, autor, estado y migas | no existían → 2 078 series en el sitemap; la ficha enlaza a su serie |

## No verificado

- La mejora del LCP en producción: Lighthouse 12.2 no pudo medir el elemento LCP (error interno del recolector). Hay que medirlo en la preview o tras el deploy.
- El orden "Recomendados" no usa novedades ni portada válida: `created_at` solo marca lotes de importación y la base no sabe qué portada da 404 (tanda 3).
- `shippingDetails` usa una sola tarifa nacional; Chiclayo (S/ 5) y selva (S/ 18–25) no se declaran.

## Descartado a propósito

- `h1` visible del home: el titular rota con las campañas; el `h1` fijo y oculto es deliberado.
- Títulos de ficha de más de 60 caracteres: Google los recorta por ancho; acortarlos quitaría la marca.
- `/llms.txt`: sin beneficio comprobado.
