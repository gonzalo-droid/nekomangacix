# Auditoría SEO — Neko Manga Cix (2026-11-13)

Verificada contra producción (`https://www.nekomangacix.com`, servida por
Vercel desde `main` en `0b004db`) y contra el código. Rama: `seo/auditoria`.

La base técnica está sólida desde la tanda 3: dominio único con `www`,
canónicas y Open Graph por página, `noindex` donde corresponde, JSON-LD de
producto, migas y tienda, sitemap con `lastmod` real. **No hay discrepancia
código↔producción**: lo que dice el código es lo que sirve el sitio. El
problema más caro no es de código: **casi un tercio de las fichas no tiene
portada**.

## 🔴 Crítico: 1.779 fichas con la portada caída en Cloudinary

De los 6.019 productos activos, **1.779 (29,6 %)** apuntan a una imagen que
Cloudinary responde con 404. Se comprobó la primera imagen de cada producto
activo con un `HEAD` (consulta de solo lectura a `products`).

| Editorial | Rotas |
|---|---|
| Ivrea | 1.236 |
| Panini Argentina | 397 |
| Penguin | 84 |
| Ovnipress | 62 |

1.746 son preventas y **33 están en stock**. La lista completa (slug,
editorial, estado, URL) está en `portadas-rotas-2026-11-13.csv`, en la
carpeta de notas de la sesión.

Ejemplo: `/products/q-03` → `https://res.cloudinary.com/nekomangacix/image/upload/ivrea-q-03`
da 404, igual que con transformaciones, con extensión o bajo
`neko-manga/products/`. Las imágenes no existen en la cuenta.

Qué rompe a la vez:

- **El cliente** ve el marcador de imagen rota en la ficha y en el catálogo.
- **Google**: el `image` del JSON-LD `Product` apunta a un 404. Los
  resultados de ficha de comerciante exigen una imagen válida, así que esas
  fichas quedan fuera de los resultados enriquecidos y de Google Imágenes.
- **Compartir**: el `og:image` de 1200×630 también da 404, y en WhatsApp o
  Instagram la ficha sale sin vista previa.

No se arregla desde el código: hay que volver a subir las portadas (los
`*-catalog-matched.json` de la raíz pueden servir para encontrar el origen) o
corregir el `images` de cada producto. El análisis del 2026-11-11 decía "las
6 019 fichas tienen imagen": tienen una *referencia* de imagen, pero no se
comprobó que existiera.

## 🟠 Alto: vistas del catálogo vacías indexadas — ✅ arreglado

`/products?editorial=Shueisha`, `?editorial=Kamite`, `?type=comic` y
`?type=protective_sleeve` salían con `index, follow`, canónica propia y cero
productos. Google las trata como 404 blandos, y la regla permitía lo mismo
con cualquier editorial de la lista que se quedara sin stock.

**Arreglo** (`57f3377`): `describeCatalogView()` recibe los conteos del
catálogo completo (`getCatalogOverview()`, en caché 5 min con la etiqueta
`products`) y marca `noindex` las vistas de un solo filtro que hoy no tienen
productos. Vuelven al índice solas con el primer producto. Si la consulta de
conteos falla, no se toca nada, para no sacar todo el catálogo del índice por
un error pasajero.

## 🟠 Alto: vistas de editorial y país fuera del sitemap — ✅ arreglado

El sitemap listaba cuatro vistas fijas (preventa, en stock, manga, figuras).
Las de editorial y país se indexaban pero no estaban en el sitemap, y solo
las enlazaba la ficha.

**Arreglo** (`57f3377`): `indexableCatalogPaths()` genera la lista con la
misma regla que decide el `index` de la página. Ya no puede haber en el
sitemap una vista que la página marque `noindex`, ni faltar una que sí se
indexa. En local: 10 vistas (manga, figuras, preventa, en stock, Ivrea,
Ovnipress, Panini Argentina, Penguin, Argentina, Japón).

## 🟠 Alto: sin analítica en producción

El HTML de producción no carga `gtag` ni trae la meta de verificación de
Search Console: `NEXT_PUBLIC_GA_ID` y `NEXT_PUBLIC_GSC_VERIFICATION` no están
definidas en Vercel. El código ya está listo (`lib/analytics.ts`). Sin esto no
se puede medir qué consultas traen tráfico ni si los cambios de SEO sirven.
Si Search Console se verificó por DNS, igual conviene enviar ahí el sitemap y
revisar el informe de páginas indexadas.

## 🟡 Medio: `og:url` del home = `/index` — ✅ arreglado

En producción, `<meta property="og:url" content="https://www.nekomangacix.com/index">`.
El `url: './'` del layout raíz, resuelto sobre `/`, da `/index`.
**Arreglo** (`ee82f44`): el home arma su metadata con `pageMetadata()`
(`path: '/'`) y conserva su título absoluto.

## 🟡 Medio: oferta sin política de devolución — ✅ arreglado; envío pendiente

Search Console marca como advertencia las fichas de comerciante sin
`hasMerchantReturnPolicy` ni `shippingDetails`.
**Arreglo** (`4b73d95`): cada `Offer` declara la política de los términos:
`RETURN_DAYS` (7) días por courier, con el costo a cargo del cliente. Las
preventas, `MerchantReturnNotPermitted`.

**Pendiente**: `shippingDetails`. Las tarifas de `lib/domain/shipping/zones.ts`
son por zona ("Norte", "Sur", "Selva"), y schema.org pide regiones ISO
(`PE-LAM`, `PE-LIM`…). Mapearlas es una decisión de negocio, no algo que
convenga adivinar.

## 🟡 Medio: paginación sin enlaces

Los botones de página del catálogo son `<button>` sin `href` (en el HTML de
`/products` no aparece ningún `?page=`). Los buscadores no pasan de la página 1:
llegan a las fichas solo por el sitemap y por los "relacionados". Ya estaba en
el análisis del 2026-11-11. Convertirlos en `<Link>` es un cambio de UI: va
con su propia pasada de `ux-audit`.

## 🟡 Medio: `nekomangacix.vercel.app` sirve el sitio entero con 200

Duplica todo el sitio. Lo mitiga la canónica, que apunta a `www`
(`<link rel="canonical" href="https://www.nekomangacix.com">`), pero lo
correcto es redirigir ese dominio a `www` desde Vercel (Settings → Domains).

## 🟡 Medio: sin páginas de serie

No existe `/series/[slug]`. La búsqueda "one piece manga perú" cae en un
tomo suelto o en el catálogo filtrado (`?series=`, `noindex`). Es la mayor
oportunidad de contenido indexable. Ya estaba propuesta en el análisis del
2026-11-11.

## Bajo

- ✅ `/coming-soon` repetía la marca en el título (`Próximamente · NEKO MANGA CIX · NEKO MANGA CIX`): arreglado en `0c27a67`.
- La página 404 emite dos meta robots (`noindex` de Next y `noindex, follow` del not-found) y `og:url` `/_not-found`. Inofensivo: no se indexa.
- El JSON-LD `Event` de `/events` no trae `image` (recomendado por Google para los eventos enriquecidos).
- No hay `/llms.txt`. Es opcional; robots ya permite todos los bots, incluidos los de IA.
- Core Web Vitals no se midió en esta auditoría: lo cubrió la tanda 7 de velocidad.

## ✅ Lo que ya está bien hecho

- **Dominio**: `nekomangacix.com` y `http://` redirigen con 308 a `https://www…`; `/products/` → `/products` con 308. `lib/site.ts` corrige `SITE_URL` aunque la variable apunte al dominio sin `www`.
- **robots.txt**: permite todo, bloquea `/admin` y `/api/`, y apunta al sitemap. No bloquea las páginas `noindex`, así Google puede leer la etiqueta (`app/robots.ts`).
- **Sitemap**: 6.019 fichas, la misma fuente que `generateStaticParams`, con `lastmod` real (`updated_at`) en todas. Las 5 de la muestra responden 200.
- **Fichas**: título `… — Manga Ivrea en Perú`, descripción con sinopsis, disponibilidad y precio; canónica, `og:image` de 1200×630, JSON-LD `Product` con precio, `PreOrder`/`InStock`, marca e imagen, y `BreadcrumbList`. Un solo `h1`. Enlazan a su editorial, autor, serie y tomos relacionados.
- **Catálogo**: búsquedas, combinaciones, orden, precio, página 2+ y valores desconocidos salen `noindex, follow` sin canónica; las vistas de un solo filtro tienen título, `h1` y canónica propios (`lib/domain/products/catalogSeo.ts`).
- **Home**: `Store` (dirección, horario, contacto, redes) y `WebSite` enlazados por `@id`; `h1` estable.
- **JSON-LD seguro**: `components/JsonLd.tsx` escapa `<` en todas las inyecciones.
- **Privadas**: carrito, login, registro, perfil y `/links` con `noindex`; `/products/<slug-inexistente>` da 404 de verdad.

## Prioridad sugerida

1. **Recuperar las 1.779 portadas**, empezando por las 33 en stock y las preventas abiertas. Es lo único que afecta a la vez a ventas, Google y redes.
2. **Definir `NEXT_PUBLIC_GA_ID`** (y la verificación de Search Console si falta), enviar el sitemap en Search Console y mergear esta rama.
3. **Paginación con enlaces y páginas de serie**: el siguiente salto de tráfico orgánico.
4. **Redirigir `nekomangacix.vercel.app`** a `www` en Vercel.
5. `shippingDetails` en la ficha, cuando se decida cómo mapear las zonas a regiones.
