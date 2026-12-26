-- =============================================================================
-- 010_espera_de_anticipo.sql — Ajuste 2H
--   A) Un pedido puede guardarse sin fecha de entrega mientras es cotización:
--      se define cuando el cliente confirma el anticipo.
--   B) Cantidades, ubicaciones y nombres se corrigen juntos.
-- =============================================================================

BEGIN;

-- A) Fuera de cotización siempre hay fecha: el taller ordena su trabajo por ella.
ALTER TABLE public.pedidos
  ALTER COLUMN fecha_compromiso DROP NOT NULL,
  ADD CONSTRAINT pedidos_fecha_compromiso_check
    CHECK (fecha_compromiso IS NOT NULL OR estado_general IN ('cotizacion', 'cancelado'));

-- B) Une editar_partida y guardar_lista_nombres en una transacción: o se guarda
-- todo o nada, y la versión de la orden sube una sola vez. Los permisos y las
-- validaciones son los de cada una (SECURITY INVOKER).
CREATE FUNCTION public.editar_producto(
  p_partida_id    UUID,
  p_antes         JSONB,
  p_matriz        JSONB,
  p_ubicaciones   JSONB,
  p_nombres_antes JSONB,
  p_nombres       JSONB,
  p_solicitudes   UUID[] DEFAULT '{}'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c_sin_cambios CONSTANT TEXT := 'No hay cambios que guardar';
  v_partida JSONB;
  v_nombres JSONB;
BEGIN
  -- Que una de las dos partes siga igual no es un error.
  BEGIN
    v_partida := editar_partida(p_partida_id, p_antes, p_matriz, p_ubicaciones, p_solicitudes);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
  END;
  BEGIN
    v_nombres := guardar_lista_nombres(p_partida_id, p_nombres_antes, p_nombres,
                                       CASE WHEN v_partida IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
  END;
  IF v_partida IS NULL AND v_nombres IS NULL THEN
    RAISE EXCEPTION '%', c_sin_cambios;
  END IF;
  RETURN jsonb_build_object('version', COALESCE(v_nombres, v_partida)->'version');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[]) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
