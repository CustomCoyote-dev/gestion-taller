-- =============================================================================
-- 031 · El archivo que sube Taller también deja listo el pedido
--
-- `proteger_columnas_partida` impide que el operario cambie el diseño a mano, pero
-- también detenía el cambio automático al subir un archivo: la versión se guardaba
-- sin quedar vigente. Solo se permite el que hace la base; a mano sigue prohibido.
-- =============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.proteger_columnas_partida()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol       TEXT := rol_actual();
  v_permitido TEXT[] := ARRAY['estado_produccion', 'primera_pieza_verificada',
                              'merma_piezas', 'notas_merma'];
BEGIN
  IF TG_OP = 'UPDATE' AND current_setting('taller.avance', true) = NEW.id::TEXT THEN
    v_permitido := v_permitido || ARRAY['avance_taller', 'estado_piezas',
                                        'cantidad_piezas_recibidas', 'notas_recepcion'];
  END IF;
  -- Lo pone `recalcular_arte_partida`, solo mientras guarda.
  IF TG_OP = 'UPDATE' AND current_setting('taller.arte', true) = NEW.id::TEXT THEN
    v_permitido := v_permitido || ARRAY['estado_arte'];
  END IF;

  IF v_rol = 'operario' AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - v_permitido) IS DISTINCT FROM (to_jsonb(OLD) - v_permitido) THEN
    RAISE EXCEPTION 'El operario solo puede reportar avance y productos dañados de su partida'
      USING ERRCODE = '42501';
  END IF;

  IF v_rol = 'tienda' AND (
       (TG_OP = 'INSERT' AND NEW.operario_asignado_id IS NOT NULL)
       OR (TG_OP = 'UPDATE' AND NEW.operario_asignado_id IS DISTINCT FROM OLD.operario_asignado_id)
     ) THEN
    RAISE EXCEPTION 'Solo el encargado de taller o un administrador puede asignar operarios'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.recalcular_arte_partida(p_partida_id UUID, p_falta BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partida partidas_pedido;
  v_nuevo   TEXT := arte_de_partida(p_partida_id);
BEGIN
  SELECT pa.* INTO v_partida
    FROM partidas_pedido pa JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.id = p_partida_id AND pa.eliminado_en IS NULL AND pe.eliminado_en IS NULL
     AND pe.estado_general NOT IN ('entregado', 'cancelado');
  IF NOT FOUND OR v_nuevo IS NULL OR v_nuevo = v_partida.estado_arte THEN RETURN; END IF;
  -- Un “listo” puesto a mano solo se pierde si cambia el diseño. Con el ponchador, se espera su archivo.
  IF v_partida.estado_arte = 'listo' AND NOT p_falta THEN RETURN; END IF;
  IF v_partida.estado_arte = 'en_ponchador' AND v_nuevo <> 'listo' THEN RETURN; END IF;

  -- Si con esto queda completo, trg_partidas_pedido_completo lo pasa al taller.
  PERFORM set_config('taller.arte', p_partida_id::TEXT, true);
  UPDATE partidas_pedido SET estado_arte = v_nuevo WHERE id = p_partida_id;
  PERFORM set_config('taller.arte', '', true);
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_partida.pedido_id, auth.uid(), 'cambio_estado',
          'Diseño de ' || v_partida.tipo_producto || CASE v_nuevo
            WHEN 'listo' THEN ': listo, ya tiene su archivo.'
            WHEN 'por_revisar' THEN ': pendiente de revisión, falta su archivo.'
            ELSE ': falta el diseño.' END,
          jsonb_build_object('partida_id', p_partida_id, 'estado_arte', v_partida.estado_arte),
          jsonb_build_object('partida_id', p_partida_id, 'estado_arte', v_nuevo));
END;
$$;

COMMIT;
