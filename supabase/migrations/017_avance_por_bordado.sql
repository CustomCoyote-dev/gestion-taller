-- =============================================================================
-- 017 · Avance del operario: conteo de piezas y bordados hechos, uno por uno
--
-- El operario no puede tocar el semáforo de piezas ni las notas de recepción
-- directamente. Aquí lo hace solo por RPC, en su propia partida, y queda en la bitácora.
-- =============================================================================
BEGIN;

-- {"piezas": {"total": 12, "faltan": {"VERDE": 2}}, "u:<ubicación>:<diseño>": true, "n:<nombre>": true}
ALTER TABLE public.partidas_pedido
  ADD COLUMN avance_taller JSONB NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(avance_taller) = 'object');

-- Igual que en 002, más lo que escriben las RPC de abajo mientras dura su propio UPDATE.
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

-- Bloquea y devuelve la partida, si quien llama puede trabajar en ella ahora.
CREATE FUNCTION public.partida_para_avance(p_partida_id UUID)
RETURNS public.partidas_pedido LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();  -- NULL si está inactivo: no pasa ninguna condición
  v_partida partidas_pedido;
BEGIN
  SELECT pa.* INTO v_partida
    FROM partidas_pedido pa
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.id = p_partida_id
     AND pa.eliminado_en IS NULL
     AND pe.eliminado_en IS NULL
     AND (v_rol IN ('admin', 'encargado_taller')
          OR (v_rol = 'operario' AND pa.operario_asignado_id = auth.uid()))
     FOR UPDATE OF pa;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El trabajo no existe o no tienes permiso para cambiarlo' USING ERRCODE = '42501';
  END IF;
  IF v_partida.estado_produccion = 'terminado' THEN
    RAISE EXCEPTION 'Este trabajo ya está terminado';
  END IF;
  IF EXISTS (SELECT 1 FROM pedidos WHERE id = v_partida.pedido_id
                AND estado_general IN ('cotizacion', 'entregado', 'cancelado')) THEN
    RAISE EXCEPTION 'Este pedido no está en el taller';
  END IF;
  RETURN v_partida;
END;
$$;

-- Marca (true) o desmarca (null) bordados y nombres. Junta los cambios: dos toques seguidos no se pisan.
CREATE FUNCTION public.guardar_avance_taller(p_partida_id UUID, p_cambios JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF jsonb_typeof(p_cambios) IS DISTINCT FROM 'object' OR EXISTS (
       SELECT 1 FROM jsonb_each(p_cambios) c
        WHERE c.key !~ '^[un]:' OR length(c.key) > 400
           OR c.value NOT IN ('true'::jsonb, 'null'::jsonb)) THEN
    RAISE EXCEPTION 'El avance no es válido';
  END IF;
  PERFORM partida_para_avance(p_partida_id);

  PERFORM set_config('taller.avance', p_partida_id::TEXT, true);
  UPDATE partidas_pedido
     SET avance_taller = jsonb_strip_nulls(avance_taller || p_cambios)
   WHERE id = p_partida_id;
  PERFORM set_config('taller.avance', '', true);
END;
$$;

-- Conteo de piezas. `p_faltan`: {"VERDE": 2, "BLANCO talla S": 1}; vacío si están todas.
-- Mueve el semáforo de piezas y empieza el trabajo si hay con qué.
CREATE FUNCTION public.contar_piezas_taller(p_partida_id UUID, p_faltan JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partida partidas_pedido;
  v_faltan  INT;
  v_antes   INT;
  v_avance  JSONB;
  v_texto   TEXT;
  v_notas   TEXT;
BEGIN
  IF jsonb_typeof(p_faltan) IS DISTINCT FROM 'object' OR EXISTS (
       SELECT 1 FROM jsonb_each_text(p_faltan) c
        WHERE c.value !~ '^[1-9][0-9]{0,5}$' OR length(c.key) NOT BETWEEN 1 AND 200) THEN
    RAISE EXCEPTION 'El conteo no es válido';
  END IF;
  v_partida := partida_para_avance(p_partida_id);

  SELECT coalesce(sum(value::INT), 0), string_agg(value || ' ' || key, ', ' ORDER BY key)
    INTO v_faltan, v_texto
    FROM jsonb_each_text(p_faltan);
  IF v_faltan > v_partida.cantidad_total_piezas THEN
    RAISE EXCEPTION 'Faltan más piezas de las que lleva el trabajo';
  END IF;
  v_texto := CASE WHEN v_faltan = 0 THEN 'Piezas completas' ELSE 'Faltan ' || v_texto END;

  -- Llegaron piezas: lo ya marcado solo se hizo en las que había, así que vuelve a quedar pendiente.
  -- Los nombres no: cada uno es de una sola pieza.
  v_avance := v_partida.avance_taller;
  SELECT coalesce(sum(value::INT), 0) INTO v_antes
    FROM jsonb_each_text(coalesce(v_avance #> '{piezas,faltan}', '{}'::jsonb));
  IF v_faltan < v_antes THEN
    SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) INTO v_avance
      FROM jsonb_each(v_avance) WHERE key NOT LIKE 'u:%';
  END IF;

  -- Se cambia solo el renglón del conteo: lo que anotó quien recibió se queda.
  SELECT string_agg(l, E'\n' ORDER BY n) INTO v_notas
    FROM regexp_split_to_table(coalesce(v_partida.notas_recepcion, ''), E'\n') WITH ORDINALITY AS r(l, n)
   WHERE l NOT LIKE 'Conteo del taller:%';
  IF v_faltan > 0 THEN
    v_notas := concat_ws(E'\n', nullif(v_notas, ''), 'Conteo del taller: ' || v_texto);
  END IF;

  PERFORM set_config('taller.avance', p_partida_id::TEXT, true);
  UPDATE partidas_pedido
     SET avance_taller = v_avance || jsonb_build_object('piezas',
           jsonb_build_object('total', cantidad_total_piezas, 'faltan', p_faltan)),
         estado_piezas = CASE WHEN v_faltan = 0 THEN 'completo_en_taller' ELSE 'recibido_parcial' END,
         cantidad_piezas_recibidas = CASE WHEN v_faltan = 0 THEN cantidad_total_piezas ELSE 0 END,
         notas_recepcion = nullif(v_notas, ''),
         estado_produccion = CASE WHEN estado_produccion = 'en_espera' AND v_faltan < cantidad_total_piezas
                                  THEN 'en_proceso' ELSE estado_produccion END
   WHERE id = p_partida_id;
  PERFORM set_config('taller.avance', '', true);

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (v_partida.pedido_id, auth.uid(), 'edicion_produccion',
          v_partida.tipo_producto || ', conteo del taller: ' || lower(left(v_texto, 1)) || substr(v_texto, 2) || '.',
          jsonb_build_object('partida_id', p_partida_id, 'faltan', p_faltan));
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.partida_para_avance(UUID),
  public.guardar_avance_taller(UUID, JSONB),
  public.contar_piezas_taller(UUID, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.guardar_avance_taller(UUID, JSONB),
  public.contar_piezas_taller(UUID, JSONB)
  TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
