-- ============================================================
-- Activos fijos — número de serie
-- ============================================================
-- El formato controlado "Acta Entrega de Inventario" (versión 4) exige el
-- serial de cada bien, pero el inventario no lo registraba y la columna salía
-- en blanco.
--
-- Es opcional y NO es único a propósito: muchos bienes (sillas, mesas) no
-- tienen serial, y entre fabricantes distintos puede repetirse. Lo que
-- identifica al activo sigue siendo su `codigo`.
--
-- No requiere políticas nuevas: la RLS de activos_fijos aplica por fila y ya
-- cubre la columna. Es idempotente (re-ejecutable).
-- Ejecutar en Supabase → SQL Editor ANTES de desplegar el frontend que la usa.

ALTER TABLE public.activos_fijos
  ADD COLUMN IF NOT EXISTS serial text;

COMMENT ON COLUMN public.activos_fijos.serial IS
  'Número de serie del fabricante. Opcional y sin unicidad.';

-- Que la API reconozca la columna de inmediato, sin esperar el refresco.
NOTIFY pgrst, 'reload schema';
