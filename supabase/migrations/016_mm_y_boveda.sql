-- =============================================================================
-- 016_mm_y_boveda.sql — Ajuste 2M
--   A) Milímetros en las medidas de versiones y ubicaciones.
--   B) Borrado lógico de versiones antiguas de la bóveda. Nunca se borran de
--      verdad: los pedidos anteriores las siguen citando (version_diseno_id).
-- No cambia datos existentes.
-- =============================================================================

BEGIN;

-- =============================================================================
-- A) Milímetros
-- =============================================================================
ALTER TABLE public.versiones_diseno
  DROP CONSTRAINT versiones_diseno_unidad_medida_check,
  ADD CONSTRAINT versiones_diseno_unidad_medida_check CHECK (unidad_medida IN ('mm', 'cm', 'in'));

ALTER TABLE public.ubicaciones_partida
  DROP CONSTRAINT ubicaciones_partida_unidad_medida_check,
  ADD CONSTRAINT ubicaciones_partida_unidad_medida_check CHECK (unidad_medida IN ('mm', 'cm', 'in'));

-- =============================================================================
-- B) Borrado lógico de versiones
-- =============================================================================
-- El CHECK cubre los dos sentidos: ni se elimina la vigente, ni se vuelve
-- vigente una eliminada.
ALTER TABLE public.versiones_diseno
  ADD COLUMN eliminado_en TIMESTAMPTZ NULL,
  ADD CONSTRAINT versiones_vigente_sin_eliminar CHECK (NOT (es_vigente AND eliminado_en IS NOT NULL));

ALTER POLICY versiones_select ON public.versiones_diseno
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario' AND es_vigente AND eliminado_en IS NULL
             AND diseno_id IN (SELECT o.diseno_id FROM disenos_para_operario() o)));

ALTER POLICY versiones_insert ON public.versiones_diseno
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'encargado_taller') AND eliminado_en IS NULL);

-- SECURITY DEFINER: al encargado la fila se le vuelve invisible en cuanto se
-- elimina, y el RLS rechazaría su propio UPDATE.
CREATE FUNCTION public.eliminar_version_diseno(p_version_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_version versiones_diseno%ROWTYPE;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'Solo el encargado de taller o un administrador puede eliminar versiones'
      USING ERRCODE = '42501';
  END IF;

  -- Mismo bloqueo que marcar_version_vigente: nadie la hace vigente a la mitad.
  PERFORM 1 FROM disenos_boveda
   WHERE id = (SELECT diseno_id FROM versiones_diseno WHERE id = p_version_id)
     AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta versión ya no existe';
  END IF;
  SELECT * INTO v_version FROM versiones_diseno WHERE id = p_version_id FOR UPDATE;
  IF v_version.eliminado_en IS NOT NULL THEN
    RAISE EXCEPTION 'Esta versión ya se había eliminado';
  END IF;
  IF v_version.es_vigente THEN
    RAISE EXCEPTION 'La versión vigente no se puede eliminar. Primero marca otra como vigente';
  END IF;

  UPDATE versiones_diseno
     SET eliminado_en = now(),
         -- Ya no se espera su archivo: que el siguiente envío no la reutilice.
         estado_ponchador = CASE WHEN archivo_produccion_path IS NULL AND estado_ponchador IN ('por_enviar', 'enviado')
                                 THEN 'no_aplica' ELSE estado_ponchador END
   WHERE id = p_version_id;
END;
$$;

-- Las eliminadas conservan su número: sin esta cuenta, quien no las ve volvería
-- a usarlo y chocaría con UNIQUE (diseno_id, numero_version).
CREATE FUNCTION public.siguiente_version_diseno(p_diseno_id UUID)
RETURNS INT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para subir versiones' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT COALESCE(max(numero_version), 0) + 1 FROM versiones_diseno WHERE diseno_id = p_diseno_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.eliminar_version_diseno(UUID), public.siguiente_version_diseno(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_version_diseno(UUID), public.siguiente_version_diseno(UUID) TO authenticated, service_role;

-- Igual que en 001 (conserva SECURITY INVOKER y permisos), más las eliminadas.
CREATE OR REPLACE FUNCTION public.marcar_version_vigente(p_version_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_diseno_id UUID;
BEGIN
  SELECT diseno_id INTO v_diseno_id FROM versiones_diseno WHERE id = p_version_id;

  -- Bloquea el diseño para serializar dos cambios de vigencia simultáneos.
  PERFORM 1 FROM disenos_boveda WHERE id = v_diseno_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La versión de diseño no existe o no tienes permiso para modificarla'
      USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM versiones_diseno WHERE id = p_version_id AND eliminado_en IS NOT NULL) THEN
    RAISE EXCEPTION 'Esta versión se eliminó y no puede ser la vigente';
  END IF;

  UPDATE versiones_diseno SET es_vigente = false
   WHERE diseno_id = v_diseno_id AND es_vigente AND id <> p_version_id;

  UPDATE versiones_diseno SET es_vigente = true WHERE id = p_version_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La versión de diseño no existe o no tienes permiso para modificarla'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
