-- ============================================
-- NekoMangaCix - 015: Índices para ordenar el catálogo sin ir a disco
--
-- Cada página del catálogo pide productos activos ordenados por título (o por
-- precio, o por fecha) y luego por id. Ningún índice cubría ese orden, así que
-- Postgres ordenaba en memoria todas las filas que pasaban el filtro y, con
-- filas de ~1 KB y `work_mem` de 2 MB, escribía el orden en archivos
-- temporales. En el plan gratis eso gasta el presupuesto de Disk IO y la base
-- se congela. Estos índices entregan las filas ya ordenadas.
--
-- No cambia datos ni permisos. Se puede revertir con el bloque del final.
-- ============================================

-- Vista "recomendada": un grupo por disponibilidad (en stock, preventa,
-- agotado), cada uno por título. También sirve a los conteos por grupo.
create index if not exists products_active_stock_title_idx
  on public.products (stock_status, title, id)
  where is_active;

-- Orden por nombre, con o sin otros filtros.
create index if not exists products_active_title_id_idx
  on public.products (title, id)
  where is_active;

-- Orden por precio (subiendo y bajando usan el mismo índice).
create index if not exists products_active_price_id_idx
  on public.products (price_pen, id)
  where is_active;

-- Listados por fecha (perfil, admin): el índice anterior no traía el id.
create index if not exists products_active_created_id_idx
  on public.products (created_at desc, id)
  where is_active;

analyze public.products;

-- ── Revertir ────────────────────────────────────────────────────────────────
-- drop index if exists public.products_active_stock_title_idx;
-- drop index if exists public.products_active_title_id_idx;
-- drop index if exists public.products_active_price_id_idx;
-- drop index if exists public.products_active_created_id_idx;
