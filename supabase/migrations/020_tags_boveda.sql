-- =============================================================================
-- 020 · Tags de la bóveda
--
-- Agrupan diseños por tema ("Vaquero") sin sacarlos de la carpeta de su cliente.
-- Los pone quien ya puede editar el diseño; el operario solo los ve.
-- =============================================================================
BEGIN;

ALTER TABLE public.disenos_boveda
  ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(tags) <= 20 AND array_position(tags, NULL) IS NULL AND array_position(tags, '') IS NULL);

-- Corrige el nombre de un tag en todos sus diseños a la vez. Sin p_nuevo, se los quita.
CREATE FUNCTION public.cambiar_tag(p_tag TEXT, p_nuevo TEXT DEFAULT NULL)
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_nuevo TEXT := nullif(trim(p_nuevo), '');
  v_total INT;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar los tags' USING ERRCODE = '42501';
  END IF;
  UPDATE disenos_boveda
     SET tags = CASE WHEN v_nuevo IS NULL OR (v_nuevo <> p_tag AND v_nuevo = ANY (tags))
                     THEN array_remove(tags, p_tag) ELSE array_replace(tags, p_tag, v_nuevo) END
   WHERE p_tag = ANY (tags);
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cambiar_tag(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cambiar_tag(TEXT, TEXT) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
