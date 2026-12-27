-- =============================================================================
-- 021 · Diseños propios del taller
--
-- Viven en la carpeta de un cliente marcado `es_taller`, uno solo, y se pueden usar en
-- el pedido de cualquier cliente. Se reconoce por la marca: su nombre se puede cambiar.
-- =============================================================================
BEGIN;

ALTER TABLE public.clientes
  ADD COLUMN es_taller BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT clientes_taller_sin_eliminar CHECK (NOT (es_taller AND eliminado_en IS NOT NULL));
CREATE UNIQUE INDEX idx_clientes_un_taller ON public.clientes (es_taller) WHERE es_taller;

INSERT INTO public.clientes (nombre_contacto, es_taller) VALUES ('Taller', true);

-- Igual que en 008, con la marca. Cambia lo que devuelve: hay que volver a crearla.
DROP FUNCTION public.clientes_de_boveda();
CREATE FUNCTION public.clientes_de_boveda()
RETURNS TABLE (id UUID, nombre_contacto TEXT, nombre_empresa TEXT, es_taller BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.nombre_contacto, c.nombre_empresa, c.es_taller
    FROM clientes c
   WHERE c.eliminado_en IS NULL AND usuario_activo()
   ORDER BY c.nombre_contacto, c.id;
$$;
REVOKE EXECUTE ON FUNCTION public.clientes_de_boveda() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clientes_de_boveda() TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
