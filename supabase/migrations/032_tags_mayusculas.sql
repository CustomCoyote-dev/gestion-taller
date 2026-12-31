-- =============================================================================
-- 032 · Tags en MAYÚSCULAS, aviso de tag nuevo y diseños creados por Taller
--
--   A. Los tags se guardan recortados, en MAYÚSCULAS y sin repetir, los mande quien los mande.
--   B. Si alguien que no es administrador estrena un tag, le llega un aviso al administrador.
--      `cambiar_tag` queda solo para él: hasta 020 también podían Tienda y el encargado.
--   C. Taller crea diseños en la bóveda, con su referencia. No los edita ni los elimina.
-- =============================================================================
BEGIN;

-- -----------------------------------------------------------------------------
-- A. Tags en MAYÚSCULAS
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.normalizar_tag(p_tag TEXT)
RETURNS TEXT LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT nullif(upper(trim(regexp_replace(p_tag, '\s+', ' ', 'g'))), '');
$$;

-- Conserva el orden en que se pusieron.
CREATE FUNCTION public.normalizar_tags(p_tags TEXT[])
RETURNS TEXT[] LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT COALESCE(array_agg(s.tag ORDER BY s.lugar), '{}')
    FROM (SELECT normalizar_tag(t.tag) AS tag, min(t.lugar) AS lugar
            FROM unnest(p_tags) WITH ORDINALITY AS t (tag, lugar)
           GROUP BY 1) s
   WHERE s.tag IS NOT NULL;
$$;

UPDATE public.disenos_boveda SET tags = normalizar_tags(tags)
 WHERE tags IS DISTINCT FROM normalizar_tags(tags);

CREATE FUNCTION public.guardar_tags_normalizados()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.tags := normalizar_tags(NEW.tags);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_disenos_tags_normalizados
  BEFORE INSERT OR UPDATE OF tags ON public.disenos_boveda
  FOR EACH ROW EXECUTE FUNCTION public.guardar_tags_normalizados();

-- -----------------------------------------------------------------------------
-- B. Aviso de tag nuevo
-- -----------------------------------------------------------------------------
ALTER TABLE public.notificaciones DROP CONSTRAINT notificaciones_tipo_check;
ALTER TABLE public.notificaciones ADD CONSTRAINT notificaciones_tipo_check
  CHECK (tipo IN ('pendiente_por', 'pedido_listo', 'pedido_nuevo', 'revision', 'tag_nuevo'));

-- El enlace lleva el tag codificado byte por byte: puede traer espacios, acentos o “&”.
CREATE FUNCTION public.notificar_tags_nuevos()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_antes TEXT[] := '{}';
  v_quien TEXT;
  v_tag   TEXT;
BEGIN
  IF auth.uid() IS NULL OR rol_actual() = 'admin' THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    v_antes := OLD.tags;
  END IF;
  SELECT nombre_completo INTO v_quien FROM perfiles_usuarios WHERE id = auth.uid();

  FOR v_tag IN
    SELECT t.tag FROM unnest(NEW.tags) AS t (tag)
     WHERE t.tag <> ALL (v_antes)
       AND NOT EXISTS (SELECT 1 FROM disenos_boveda d
                        WHERE d.id <> NEW.id AND d.eliminado_en IS NULL AND t.tag = ANY (d.tags))
  LOOP
    PERFORM notificar(ARRAY['admin'], 'tag_nuevo', 'Tag nuevo: ' || v_tag,
                      COALESCE(v_quien, 'Alguien') || ' lo puso en un diseño. Decide si se queda, se reemplaza o se quita.',
                      '/boveda?revisar=1&tag='
                        || regexp_replace(encode(convert_to(v_tag, 'UTF8'), 'hex'), '(..)', '%\1', 'g'));
  END LOOP;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_disenos_tag_nuevo_alta
  AFTER INSERT ON public.disenos_boveda
  FOR EACH ROW WHEN (NEW.tags <> '{}') EXECUTE FUNCTION public.notificar_tags_nuevos();
CREATE TRIGGER trg_disenos_tag_nuevo_cambio
  AFTER UPDATE OF tags ON public.disenos_boveda
  FOR EACH ROW WHEN (NEW.tags IS DISTINCT FROM OLD.tags) EXECUTE FUNCTION public.notificar_tags_nuevos();

-- Igual que en 020, solo para el administrador. Los repetidos los une el trigger.
CREATE OR REPLACE FUNCTION public.cambiar_tag(p_tag TEXT, p_nuevo TEXT DEFAULT NULL)
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tag   TEXT := normalizar_tag(p_tag);
  v_nuevo TEXT := normalizar_tag(p_nuevo);
  v_total INT;
BEGIN
  IF rol_actual() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Solo un administrador puede cambiar los tags' USING ERRCODE = '42501';
  END IF;
  UPDATE disenos_boveda
     SET tags = CASE WHEN v_nuevo IS NULL THEN array_remove(tags, v_tag) ELSE array_replace(tags, v_tag, v_nuevo) END
   WHERE v_tag = ANY (tags);
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;

-- -----------------------------------------------------------------------------
-- C. Taller crea diseños
-- -----------------------------------------------------------------------------
-- La referencia solo puede ser de su propia carpeta: apuntar a otro archivo lo volvería visible.
CREATE POLICY disenos_insert_operario ON public.disenos_boveda FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) = 'operario'
              AND eliminado_en IS NULL
              AND cliente_id IN (SELECT c.id FROM clientes_de_boveda() c)
              AND (imagen_referencia_path IS NULL
                   OR imagen_referencia_path ~ ('^clientes/' || cliente_id || '/disenos/' || id || '/ref/[^/]+$')));

-- Igual que en 024. El operario, además, sube la referencia de un diseño que está por crear.
CREATE OR REPLACE FUNCTION public.puede_subir_archivo(p_ruta TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN p_ruta LIKE 'catalogo/%' THEN
      COALESCE(r.rol IN ('admin', 'tienda', 'encargado_taller'), false)
      AND p_ruta ~ '^catalogo/[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$'
    WHEN r.rol IN ('admin', 'encargado_taller') THEN
      r.ruta_valida AND r.ext IN ('emb','dst','svg','ai','dxf','pdf','png','jpg','jpeg','webp')
    WHEN r.rol = 'tienda' THEN
      r.ruta_valida AND NOT r.es_version AND r.ext IN ('pdf','png','jpg','jpeg','webp')
    WHEN r.rol = 'operario' AND r.es_version THEN
      r.ext IN ('emb','dst','svg','ai','dxf','png','jpg','jpeg','webp')
      AND EXISTS (SELECT 1 FROM disenos_para_operario() o
                   WHERE o.diseno_id::TEXT = split_part(p_ruta, '/', 4) AND ruta_de_version(p_ruta, o.diseno_id))
    WHEN r.rol = 'operario' THEN
      p_ruta ~ '^clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/ref/[^/]+$'
      AND r.ext IN ('pdf','png','jpg','jpeg','webp')
      AND EXISTS (SELECT 1 FROM clientes_de_boveda() c WHERE c.id::TEXT = split_part(p_ruta, '/', 2))
      AND NOT EXISTS (SELECT 1 FROM disenos_boveda d WHERE d.id::TEXT = split_part(p_ruta, '/', 4))
    ELSE false
  END
  FROM (SELECT
    rol_actual() AS rol,
    lower(substring(p_ruta FROM '\.([^./]+)$')) AS ext,
    p_ruta ~ '^clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/v[0-9]+/' AS es_version,
    p_ruta ~ '^(clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/(ref|v[0-9]+)|pedidos/[0-9a-f-]{36}/partidas/[0-9a-f-]{36})/[^/]' AS ruta_valida
  ) r;
$$;

-- Las usan los triggers y `cambiar_tag`; nadie las llama desde la app.
REVOKE EXECUTE ON FUNCTION public.normalizar_tag(TEXT), public.normalizar_tags(TEXT[]),
  public.guardar_tags_normalizados(), public.notificar_tags_nuevos() FROM PUBLIC, anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
