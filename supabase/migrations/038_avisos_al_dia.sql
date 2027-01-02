-- =============================================================================
-- 038 · Avisos al día
--
-- Un aviso sin leer se cierra solo, para todos, en cuanto lo que pedía ya no hace falta.
-- No se borra: los avisos de “una sola vez por pedido” buscan el anterior para no repetirse.
-- `fecha_fijada` solo informa: se queda hasta que cada quien lo lea.
--
-- No cambia quién recibe cada aviso ni quién lo puede leer.
-- =============================================================================
BEGIN;

-- Con valor: lo cerró la app. Vacía y con `leida_en`: lo leyó la persona.
ALTER TABLE public.notificaciones ADD COLUMN resuelta_en TIMESTAMPTZ NULL;
CREATE INDEX idx_notificaciones_pendientes ON public.notificaciones (enlace) WHERE leida_en IS NULL;

-- -----------------------------------------------------------------------------
-- A. Cerrar
-- -----------------------------------------------------------------------------
-- SKIP LOCKED: si alguien lo está marcando como leído en ese momento, no se espera. Así un aviso
-- nunca detiene ni tumba el trabajo que lo resolvió.
CREATE FUNCTION public.cerrar_avisos(p_tipo TEXT, p_enlaces TEXT[])
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE notificaciones SET leida_en = now(), resuelta_en = now()
   WHERE id IN (SELECT id FROM notificaciones
                 WHERE leida_en IS NULL AND tipo = p_tipo AND enlace = ANY (p_enlaces)
                   FOR UPDATE SKIP LOCKED);
$$;

-- Todo lo que depende de cómo va el pedido. Las condiciones son las mismas con que se avisa.
CREATE FUNCTION public.cerrar_avisos_pedido(p_pedido_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_estado TEXT;
  v_fecha  TIMESTAMPTZ;
BEGIN
  SELECT CASE WHEN eliminado_en IS NULL THEN estado_general ELSE 'eliminado' END, fecha_compromiso
    INTO v_estado, v_fecha FROM pedidos WHERE id = p_pedido_id;
  IF NOT FOUND THEN RETURN; END IF;

  IF v_estado <> 'en_preparacion' OR ponchado_de_pedido(p_pedido_id) IS NULL THEN
    PERFORM cerrar_avisos('ponchado_pendiente', ARRAY['/pedidos?preparar=' || p_pedido_id]);
  END IF;
  -- Si vuelve a faltarle algo sigue abierto: se avisa una sola vez.
  IF v_estado <> 'en_preparacion' OR v_fecha IS NOT NULL THEN
    PERFORM cerrar_avisos('esperando_fecha', ARRAY['/pedidos?fecha=' || p_pedido_id]);
  END IF;
  -- Igual si regresa a preparación antes de empezarse.
  IF v_estado NOT IN ('en_preparacion', 'listo_para_producir') THEN
    PERFORM cerrar_avisos('pedido_nuevo', ARRAY['/taller/pedido/' || p_pedido_id]);
  END IF;
  -- También si se reabrió un producto: ya no se puede entregar. Al terminarlo se avisa otra vez.
  IF v_estado <> 'listo_entrega' THEN
    PERFORM cerrar_avisos('pedido_listo', ARRAY['/pedidos/' || p_pedido_id]);
  END IF;
  IF v_estado IN ('entregado', 'cancelado', 'eliminado') THEN
    PERFORM cerrar_avisos('revision', ARRAY(SELECT '/taller/' || id FROM partidas_pedido WHERE pedido_id = p_pedido_id));
    PERFORM cerrar_avisos('pendiente_por', ARRAY(SELECT '/pedidos/' || p_pedido_id || '?producto=' || id
                                                   FROM partidas_pedido WHERE pedido_id = p_pedido_id));
  END IF;
END;
$$;

CREATE FUNCTION public.cerrar_avisos_prueba(p_diseno_id UUID)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT cerrar_avisos('prueba_ponchado', ARRAY['/boveda?ver=ponchado&diseno=' || p_diseno_id])
   WHERE NOT EXISTS (SELECT 1 FROM versiones_diseno v JOIN disenos_boveda d ON d.id = v.diseno_id
                      WHERE v.diseno_id = p_diseno_id AND v.es_vigente AND v.estado_ponchador = 'esperando_cliente'
                        AND v.eliminado_en IS NULL AND d.eliminado_en IS NULL);
$$;

-- -----------------------------------------------------------------------------
-- B. Cuándo se revisan: pedido y diseño
-- -----------------------------------------------------------------------------
-- Al final de la transacción, igual que los avisos: a medio guardar, un pedido puede parecer resuelto.
-- Cerrado por error ya no volvería a avisar.
CREATE FUNCTION public.revisar_avisos()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_fila      JSONB := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_diseno_id UUID;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'pedidos' THEN
      PERFORM cerrar_avisos_pedido((v_fila->>'id')::UUID);
    WHEN 'partidas_pedido' THEN
      PERFORM cerrar_avisos_pedido((v_fila->>'pedido_id')::UUID);
    WHEN 'ubicaciones_partida' THEN
      PERFORM cerrar_avisos_pedido(pedido_id) FROM partidas_pedido WHERE id = (v_fila->>'partida_id')::UUID;
    ELSE
      v_diseno_id := (v_fila->>CASE TG_TABLE_NAME WHEN 'disenos_boveda' THEN 'id' ELSE 'diseno_id' END)::UUID;
      PERFORM cerrar_avisos_prueba(v_diseno_id);
      -- Con otra ubicación sin diseño, el producto no cambia de estado aunque este ya tenga su archivo.
      PERFORM cerrar_avisos_pedido(pe.id) FROM pedidos pe
        WHERE pe.estado_general = 'en_preparacion' AND pe.eliminado_en IS NULL
          AND EXISTS (SELECT 1 FROM partidas_pedido pa JOIN ubicaciones_partida u ON u.partida_id = pa.id
                       WHERE pa.pedido_id = pe.id AND pa.eliminado_en IS NULL AND u.diseno_id = v_diseno_id);
  END CASE;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER trg_pedidos_avisos_al_dia
  AFTER UPDATE ON public.pedidos
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.estado_general IS DISTINCT FROM NEW.estado_general
                     OR OLD.fecha_compromiso IS DISTINCT FROM NEW.fecha_compromiso
                     OR OLD.eliminado_en IS DISTINCT FROM NEW.eliminado_en)
  EXECUTE FUNCTION public.revisar_avisos();
CREATE CONSTRAINT TRIGGER trg_partidas_avisos_al_dia
  AFTER UPDATE ON public.partidas_pedido
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.estado_arte IS DISTINCT FROM NEW.estado_arte
                     OR OLD.eliminado_en IS DISTINCT FROM NEW.eliminado_en)
  EXECUTE FUNCTION public.revisar_avisos();
CREATE CONSTRAINT TRIGGER trg_ubicaciones_avisos_al_dia
  AFTER UPDATE OF diseno_id, tipo OR DELETE ON public.ubicaciones_partida
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.revisar_avisos();
CREATE CONSTRAINT TRIGGER trg_versiones_avisos_al_dia
  AFTER INSERT OR UPDATE OF es_vigente, archivo_produccion_path, eliminado_en, estado_ponchador ON public.versiones_diseno
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.revisar_avisos();
CREATE CONSTRAINT TRIGGER trg_disenos_avisos_al_dia
  AFTER UPDATE OF eliminado_en ON public.disenos_boveda
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.eliminado_en IS DISTINCT FROM NEW.eliminado_en)
  EXECUTE FUNCTION public.revisar_avisos();

-- -----------------------------------------------------------------------------
-- C. Cada producto: revisión y “Pendiente por…”
-- -----------------------------------------------------------------------------
-- En el momento y no al final: `pedir_revision` y `pendiente_por` cambian el producto y luego avisan,
-- y ese aviso nuevo debe quedar abierto.
CREATE FUNCTION public.cerrar_avisos_producto()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.revision IS DISTINCT FROM OLD.revision OR NEW.primera_pieza_verificada
     OR NEW.estado_produccion = 'terminado' OR NEW.eliminado_en IS NOT NULL THEN
    PERFORM cerrar_avisos('revision', ARRAY['/taller/' || NEW.id]);
  END IF;
  IF (NEW.estado_produccion IS DISTINCT FROM OLD.estado_produccion AND NEW.estado_produccion IN ('en_proceso', 'terminado'))
     OR NEW.eliminado_en IS NOT NULL THEN
    PERFORM cerrar_avisos('pendiente_por', ARRAY['/pedidos/' || NEW.pedido_id || '?producto=' || NEW.id]);
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_partidas_cerrar_avisos
  AFTER UPDATE ON public.partidas_pedido
  FOR EACH ROW WHEN (OLD.estado_produccion IS DISTINCT FROM NEW.estado_produccion
                     OR OLD.revision IS DISTINCT FROM NEW.revision
                     OR OLD.primera_pieza_verificada IS DISTINCT FROM NEW.primera_pieza_verificada
                     OR OLD.eliminado_en IS DISTINCT FROM NEW.eliminado_en)
  EXECUTE FUNCTION public.cerrar_avisos_producto();

-- Igual que en 024; solo cambia el enlace, que ahora dice de qué producto es. Sin eso, reanudar uno
-- cerraría también lo pendiente de los demás.
CREATE OR REPLACE FUNCTION public.pendiente_por(p_partida_id UUID, p_motivo TEXT, p_pausar BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_motivo  TEXT := trim(coalesce(p_motivo, ''));
  v_partida partidas_pedido;
  v_folio   TEXT;
BEGIN
  IF v_motivo = '' THEN
    RAISE EXCEPTION 'Escribe qué falta';
  END IF;
  IF length(v_motivo) > 500 THEN
    RAISE EXCEPTION 'El motivo es demasiado largo. Resúmelo en menos de 500 letras';
  END IF;
  -- También con el producto terminado: pausarlo es la forma de reabrirlo.
  SELECT * INTO v_partida FROM partidas_pedido
   WHERE id = p_partida_id AND eliminado_en IS NULL AND pedido_en_taller(pedido_id)
     AND rol_actual() IN ('admin', 'encargado_taller', 'operario')
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El trabajo no existe o no tienes permiso para cambiarlo' USING ERRCODE = '42501';
  END IF;
  SELECT folio INTO v_folio FROM pedidos WHERE id = v_partida.pedido_id;

  IF p_pausar THEN
    UPDATE partidas_pedido SET estado_produccion = 'pausado_con_problema' WHERE id = p_partida_id;
  END IF;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (v_partida.pedido_id, auth.uid(), 'alerta_problema', v_motivo,
          jsonb_build_object('partida_id', p_partida_id, 'pausado', COALESCE(p_pausar, false)));
  -- El motivo lo acaba de escribir el taller: no sale de la bitácora.
  PERFORM notificar(ARRAY['admin', 'tienda', 'encargado_taller'], 'pendiente_por',
                    v_folio || ': ' || v_partida.tipo_producto
                      || CASE WHEN p_pausar THEN ' en pausa, pendiente' ELSE ' pendiente' END,
                    v_motivo, '/pedidos/' || v_partida.pedido_id || '?producto=' || p_partida_id);
END;
$$;

-- -----------------------------------------------------------------------------
-- D. Tags
-- -----------------------------------------------------------------------------
-- Cuando ya ningún diseño lo lleva: lo cambió `cambiar_tag`, lo quitaron a mano o se eliminó el diseño.
CREATE FUNCTION public.cerrar_avisos_tag()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- El enlace, igual que en `notificar_tags_nuevos`.
  PERFORM cerrar_avisos('tag_nuevo', ARRAY(
    SELECT '/boveda?revisar=1&tag=' || regexp_replace(encode(convert_to(t.tag, 'UTF8'), 'hex'), '(..)', '%\1', 'g')
      FROM unnest(OLD.tags) AS t (tag)
     WHERE NOT EXISTS (SELECT 1 FROM disenos_boveda d WHERE d.eliminado_en IS NULL AND t.tag = ANY (d.tags))));
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_disenos_cerrar_avisos_tag
  AFTER UPDATE OF tags, eliminado_en ON public.disenos_boveda
  FOR EACH ROW WHEN (OLD.tags <> '{}' AND (OLD.tags IS DISTINCT FROM NEW.tags OR OLD.eliminado_en IS DISTINCT FROM NEW.eliminado_en))
  EXECUTE FUNCTION public.cerrar_avisos_tag();

-- -----------------------------------------------------------------------------
-- E. Lo que ya estaba abierto y resuelto
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  PERFORM cerrar_avisos_pedido(id) FROM pedidos;
  PERFORM cerrar_avisos_prueba(id) FROM disenos_boveda;
  PERFORM cerrar_avisos('revision', ARRAY(SELECT '/taller/' || id FROM partidas_pedido
    WHERE revision IS NULL OR primera_pieza_verificada OR estado_produccion = 'terminado' OR eliminado_en IS NOT NULL));
  -- Los anteriores no dicen de qué producto son: se cierran si el pedido ya no tiene nada en pausa ni por terminar.
  PERFORM cerrar_avisos('pendiente_por', ARRAY(SELECT '/pedidos/' || pe.id FROM pedidos pe
    WHERE pe.eliminado_en IS NOT NULL OR pe.estado_general IN ('entregado', 'cancelado')
       OR NOT EXISTS (SELECT 1 FROM partidas_pedido pa
                       WHERE pa.pedido_id = pe.id AND pa.eliminado_en IS NULL AND pa.estado_produccion <> 'terminado')));
  PERFORM cerrar_avisos('tag_nuevo', ARRAY(SELECT n.enlace FROM notificaciones n
    WHERE n.tipo = 'tag_nuevo' AND n.leida_en IS NULL
      AND NOT EXISTS (SELECT 1 FROM disenos_boveda d, unnest(d.tags) AS t (tag)
                       WHERE d.eliminado_en IS NULL
                         AND n.enlace = '/boveda?revisar=1&tag='
                                        || regexp_replace(encode(convert_to(t.tag, 'UTF8'), 'hex'), '(..)', '%\1', 'g'))));
END $$;

-- Las usan los triggers; nadie las llama desde la app. `pendiente_por` conserva sus permisos.
REVOKE EXECUTE ON FUNCTION
  public.cerrar_avisos(TEXT, TEXT[]), public.cerrar_avisos_pedido(UUID), public.cerrar_avisos_prueba(UUID),
  public.revisar_avisos(), public.cerrar_avisos_producto(), public.cerrar_avisos_tag()
FROM PUBLIC, anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
