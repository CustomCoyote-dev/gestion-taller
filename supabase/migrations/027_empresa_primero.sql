-- =============================================================================
-- 027 · Empresa primero, y el nombre de contacto es opcional
--
-- Un cliente se identifica por su empresa o, si es una persona, por su contacto:
-- al menos uno de los dos. La app arma el nombre visible en `lib/clientes.ts`.
-- =============================================================================
BEGIN;

ALTER TABLE public.clientes
  ALTER COLUMN nombre_contacto DROP NOT NULL,
  ADD CONSTRAINT clientes_empresa_o_contacto CHECK (
    COALESCE(nullif(trim(nombre_empresa), ''), nullif(trim(nombre_contacto), '')) IS NOT NULL);

-- Igual que en 021, en el orden del nombre visible. `clientes_de_mis_partidas()` no
-- cambia: entrega las dos columnas por separado, sin unirlas ni ordenar por ellas.
CREATE OR REPLACE FUNCTION public.clientes_de_boveda()
RETURNS TABLE (id UUID, nombre_contacto TEXT, nombre_empresa TEXT, es_taller BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.nombre_contacto, c.nombre_empresa, c.es_taller
    FROM clientes c
   WHERE c.eliminado_en IS NULL AND usuario_activo()
   ORDER BY COALESCE(nullif(trim(c.nombre_empresa), ''), c.nombre_contacto), c.id;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
