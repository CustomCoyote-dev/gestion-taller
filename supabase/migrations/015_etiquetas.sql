-- =============================================================================
-- 015_etiquetas.sql — Ajuste 2L
-- Una ubicación también puede llevar una etiqueta cosida. No exige diseño ni
-- archivo; su precio por pieza es opcional, igual que el de un bordado.
-- No cambia pedidos existentes. Las funciones conservan sus permisos.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Tipo nuevo. Solo los nombres prohíben diseño: la etiqueta puede llevar uno
--    de referencia.
-- -----------------------------------------------------------------------------
ALTER TABLE public.ubicaciones_partida
  DROP CONSTRAINT ubicaciones_partida_tipo_check,
  ADD CONSTRAINT ubicaciones_partida_tipo_check CHECK (tipo IN ('diseno', 'nombres', 'etiqueta')),
  DROP CONSTRAINT ubicaciones_nombres_sin_diseno,
  ADD CONSTRAINT ubicaciones_nombres_sin_diseno
    CHECK (tipo <> 'nombres' OR (diseno_id IS NULL AND version_diseno_id IS NULL));

-- -----------------------------------------------------------------------------
-- 2. Precios: igual que en 014, más las etiquetas
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guardar_precios(p_pedido_id UUID, p_partidas JSONB, p_tasa INT, p_anticipo NUMERIC)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_estado TEXT;
  v_total NUMERIC;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar precios' USING ERRCODE = '42501';
  END IF;
  SELECT estado_general INTO v_estado FROM pedidos
   WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido ya no existe'; END IF;
  IF v_estado IN ('entregado', 'cancelado') THEN
    RAISE EXCEPTION 'El pedido ya está cerrado y no se pueden cambiar sus precios';
  END IF;
  IF rol_actual() = 'tienda' AND NOT pedido_editable_por_tienda(p_pedido_id) THEN
    RAISE EXCEPTION 'El pedido ya entró a producción. Usa “Solicitar cambio”';
  END IF;
  IF COALESCE(p_tasa NOT IN (0, 8, 16), true) THEN RAISE EXCEPTION 'El IVA no es válido'; END IF;
  -- Si alguien agregó o quitó un producto o un bordado, los precios en pantalla ya no corresponden.
  IF (SELECT COALESCE(array_agg(id ORDER BY id), '{}') FROM partidas_pedido
       WHERE pedido_id = p_pedido_id AND eliminado_en IS NULL)
     IS DISTINCT FROM
     (SELECT COALESCE(array_agg((p->>'id')::UUID ORDER BY (p->>'id')::UUID), '{}') FROM jsonb_array_elements(p_partidas) p)
     OR (SELECT COALESCE(array_agg(u.id ORDER BY u.id), '{}') FROM ubicaciones_partida u JOIN partidas_pedido pa ON pa.id = u.partida_id
          WHERE pa.pedido_id = p_pedido_id AND pa.eliminado_en IS NULL AND u.tipo IN ('diseno', 'etiqueta'))
        IS DISTINCT FROM
        (SELECT COALESCE(array_agg((u->>'id')::UUID ORDER BY (u->>'id')::UUID), '{}')
           FROM jsonb_array_elements(p_partidas) p, jsonb_array_elements(p->'ubicaciones') u) THEN
    RAISE EXCEPTION 'Alguien más cambió los productos de este pedido. Cierra, revisa cómo quedó y vuelve a intentarlo';
  END IF;

  INSERT INTO partidas_precios (partida_id, precio_prenda, precio_nombre, precio_ponchado)
  SELECT x.id, COALESCE(x.prenda, 0), x.nombre, x.ponchado
    FROM jsonb_to_recordset(p_partidas) AS x(id UUID, prenda NUMERIC, nombre NUMERIC, ponchado NUMERIC)
  ON CONFLICT (partida_id) DO UPDATE
     SET precio_prenda = EXCLUDED.precio_prenda, precio_nombre = EXCLUDED.precio_nombre,
         precio_ponchado = EXCLUDED.precio_ponchado;

  DELETE FROM ubicaciones_precios up USING ubicaciones_partida u, partidas_pedido pa
   WHERE u.id = up.ubicacion_id AND pa.id = u.partida_id AND pa.pedido_id = p_pedido_id;
  INSERT INTO ubicaciones_precios (ubicacion_id, precio)
  SELECT u.id, u.precio
    FROM jsonb_array_elements(p_partidas) p, jsonb_to_recordset(p->'ubicaciones') AS u(id UUID, precio NUMERIC)
   WHERE u.precio IS NOT NULL;

  INSERT INTO pedidos_financiero (pedido_id) VALUES (p_pedido_id) ON CONFLICT (pedido_id) DO NOTHING;
  PERFORM recalcular_importes(p_pedido_id, p_tasa / 100.0);
  SELECT total INTO v_total FROM pedidos_financiero WHERE pedido_id = p_pedido_id;
  IF COALESCE(p_anticipo, 0) NOT BETWEEN 0 AND v_total THEN
    RAISE EXCEPTION 'El anticipo requerido no puede ser mayor que el total';
  END IF;
  UPDATE pedidos_financiero SET anticipo_requerido = COALESCE(p_anticipo, 0) WHERE pedido_id = p_pedido_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Bitácora: igual que en 014, más las etiquetas
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.texto_ubicaciones(p_ubicaciones JSONB)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(string_agg(
           (u->>'ubicacion')
           || CASE u->>'tipo' WHEN 'nombres' THEN ' (nombres)' WHEN 'etiqueta' THEN ' (etiqueta)' ELSE '' END
           || CASE
                WHEN u->>'ancho' IS NOT NULL AND u->>'alto' IS NOT NULL
                  THEN ' ' || (u->>'ancho') || ' × ' || (u->>'alto') || ' ' || COALESCE(u->>'unidad', '')
                WHEN u->>'ancho' IS NOT NULL
                  THEN ' ' || concat_ws(' ', u->>'ancho', u->>'unidad') || ' de ancho × proporcional'
                WHEN u->>'alto' IS NOT NULL
                  THEN ' ' || concat_ws(' ', u->>'alto', u->>'unidad') || ' de alto × proporcional'
                ELSE '' END
           || CASE WHEN u->>'instrucciones' IS NOT NULL THEN ' [' || (u->>'instrucciones') || ']' ELSE '' END,
           '; ' ORDER BY u->>'ubicacion', u->>'id'), 'ninguna')
    FROM jsonb_array_elements(p_ubicaciones) u;
$$;

-- -----------------------------------------------------------------------------
-- 4. Edición de un producto: igual que en 013, con los tres tipos
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.editar_partida(
  p_partida_id  UUID,
  p_antes       JSONB,
  p_matriz      JSONB,
  p_ubicaciones JSONB,
  p_solicitudes UUID[] DEFAULT '{}'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol       TEXT := rol_actual();
  v_pedido    pedidos%ROWTYPE;
  v_partida   partidas_pedido%ROWTYPE;
  v_antes     JSONB;
  v_despues   JSONB;
  v_total     BIGINT;
  v_reabrir   BOOLEAN;
  v_version   INT;
  v_mensaje   TEXT;
BEGIN
  IF COALESCE(v_rol NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para editar pedidos' USING ERRCODE = '42501';
  END IF;

  -- El pedido primero: mismo orden de bloqueo que las solicitudes.
  SELECT pe.* INTO v_pedido FROM pedidos pe
   WHERE pe.id = (SELECT pedido_id FROM partidas_pedido WHERE id = p_partida_id)
     AND pe.eliminado_en IS NULL FOR UPDATE;
  SELECT * INTO v_partida FROM partidas_pedido
   WHERE id = p_partida_id AND eliminado_en IS NULL FOR UPDATE;
  IF v_pedido.id IS NULL OR v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Este producto ya no existe';
  END IF;
  IF v_pedido.estado_general IN ('entregado', 'cancelado') THEN
    RAISE EXCEPTION 'El pedido ya está cerrado y no se puede editar';
  END IF;
  IF v_rol = 'tienda' AND NOT pedido_editable_por_tienda(v_pedido.id) THEN
    RAISE EXCEPTION 'El pedido ya entró a producción. Usa “Solicitar cambio”';
  END IF;

  v_antes := especificacion_partida(p_partida_id);
  -- Los equipos con la versión anterior de la app no mandan el tipo de ubicación.
  IF p_antes IS DISTINCT FROM v_antes
     AND p_antes IS DISTINCT FROM jsonb_set(v_antes, '{ubicaciones}', COALESCE((
           SELECT jsonb_agg(u - 'tipo' ORDER BY n)
             FROM jsonb_array_elements(v_antes->'ubicaciones') WITH ORDINALITY x(u, n)), '[]'::jsonb)) THEN
    RAISE EXCEPTION 'Alguien más cambió este producto mientras lo editabas. Cierra, revisa cómo quedó y vuelve a intentarlo';
  END IF;

  -- Cantidades: el total siempre se calcula aquí ------------------------------
  IF jsonb_typeof(p_matriz) = 'object' AND p_matriz - 'cantidad_unica' = '{}'::jsonb
     AND p_matriz->>'cantidad_unica' ~ '^\d{1,6}$' THEN
    v_total := (p_matriz->>'cantidad_unica')::INT;
  ELSIF jsonb_typeof(p_matriz) = 'array' THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_matriz) f
                WHERE jsonb_typeof(f) <> 'object' OR trim(COALESCE(f->>'color', '')) = '') THEN
      RAISE EXCEPTION 'Escribe el color de cada renglón';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_matriz) f, jsonb_each_text(f) t
                WHERE t.key <> 'color' AND COALESCE(t.value, '') !~ '^\d{1,6}$') THEN
      RAISE EXCEPTION 'Las cantidades deben ser números enteros';
    END IF;
    SELECT COALESCE(sum(t.value::INT), 0) INTO v_total
      FROM jsonb_array_elements(p_matriz) f, jsonb_each_text(f) t WHERE t.key <> 'color';
  ELSE
    RAISE EXCEPTION 'Las cantidades no son válidas';
  END IF;
  IF v_total NOT BETWEEN 1 AND 10000000 THEN
    RAISE EXCEPTION 'Captura al menos una pieza';
  END IF;

  -- Ubicaciones ---------------------------------------------------------------
  IF jsonb_typeof(p_ubicaciones) IS DISTINCT FROM 'array' OR jsonb_array_length(p_ubicaciones) = 0 THEN
    RAISE EXCEPTION 'Agrega al menos una ubicación';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_ubicaciones)
                         AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC)
              WHERE u.id IS NULL OR trim(COALESCE(u.ubicacion, '')) = '' OR u.ancho <= 0 OR u.alto <= 0) THEN
    RAISE EXCEPTION 'Revisa las ubicaciones: falta el nombre o una medida no es mayor que cero';
  END IF;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_ubicaciones) u WHERE u->>'tipo' NOT IN ('diseno', 'nombres', 'etiqueta')) THEN
    RAISE EXCEPTION 'Una ubicación solo puede llevar un diseño, los nombres o una etiqueta';
  END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(p_ubicaciones) u WHERE u->>'tipo' = 'nombres') > 1 THEN
    RAISE EXCEPTION 'Solo puede haber una ubicación de nombres por producto';
  END IF;

  DELETE FROM ubicaciones_partida
   WHERE partida_id = p_partida_id
     AND id NOT IN (SELECT (u->>'id')::UUID FROM jsonb_array_elements(p_ubicaciones) u);
  -- La que cambia de tipo ya es otro trabajo: pierde su precio y su diseño.
  DELETE FROM ubicaciones_precios
   WHERE ubicacion_id IN (SELECT x.id FROM ubicaciones_partida x
                            JOIN jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT) ON u.id = x.id
                           WHERE x.partida_id = p_partida_id AND x.tipo <> u.tipo);
  -- Primero la que deja de ser de nombres: solo puede haber una a la vez.
  UPDATE ubicaciones_partida x SET tipo = u.tipo
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id AND x.tipo = 'nombres' AND u.tipo <> 'nombres';
  UPDATE ubicaciones_partida x SET tipo = u.tipo, diseno_id = NULL, version_diseno_id = NULL
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id AND x.tipo <> u.tipo;
  UPDATE ubicaciones_partida x
     SET ubicacion = trim(u.ubicacion), ancho_solicitado = u.ancho, alto_solicitado = u.alto,
         unidad_medida = u.unidad, instrucciones_especificas = nullif(trim(u.instrucciones), '')
    FROM jsonb_to_recordset(p_ubicaciones)
      AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC, unidad TEXT, instrucciones TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id;
  -- Un id de otra partida choca con la llave primaria y cancela todo.
  INSERT INTO ubicaciones_partida
         (id, partida_id, ubicacion, ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas, tipo)
  SELECT u.id, p_partida_id, trim(u.ubicacion), u.ancho, u.alto, u.unidad, nullif(trim(u.instrucciones), ''),
         COALESCE(u.tipo, 'diseno')
    FROM jsonb_to_recordset(p_ubicaciones)
      AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC, unidad TEXT, instrucciones TEXT, tipo TEXT)
   WHERE NOT EXISTS (SELECT 1 FROM ubicaciones_partida x WHERE x.id = u.id AND x.partida_id = p_partida_id);

  UPDATE partidas_pedido
     SET matriz_tallas_colores = p_matriz, cantidad_total_piezas = v_total
   WHERE id = p_partida_id;

  v_despues := especificacion_partida(p_partida_id);
  IF v_despues = v_antes THEN
    RAISE EXCEPTION 'No hay cambios que guardar';
  END IF;

  -- Lo terminado ya no corresponde a lo pedido: el operario debe confirmarlo de
  -- nuevo, y mientras tanto la regla 4.3 impide entregar.
  v_reabrir := v_partida.estado_produccion = 'terminado';
  IF v_reabrir THEN
    UPDATE partidas_pedido SET estado_produccion = 'en_proceso' WHERE id = p_partida_id;
  END IF;

  PERFORM recalcular_importes(v_pedido.id);

  UPDATE solicitudes_cambio SET aplicado_en = now()
   WHERE id = ANY (p_solicitudes) AND pedido_id = v_pedido.id
     AND estado = 'aceptado_por_taller' AND aplicado_en IS NULL;

  SELECT version_orden INTO v_version FROM pedidos WHERE id = v_pedido.id;

  -- La bitácora la lee encargado_taller: sin precios.
  v_mensaje := 'Se editó ' || v_partida.tipo_producto || '.';
  IF v_antes->'matriz' IS DISTINCT FROM v_despues->'matriz' THEN
    v_mensaje := v_mensaje || E'\nPiezas: ' || v_partida.cantidad_total_piezas || ' → ' || v_total
      || E'\nAntes: ' || texto_matriz(v_antes->'matriz') || E'\nAhora: ' || texto_matriz(v_despues->'matriz');
  END IF;
  IF v_antes->'ubicaciones' IS DISTINCT FROM v_despues->'ubicaciones' THEN
    v_mensaje := v_mensaje || E'\nUbicaciones antes: ' || texto_ubicaciones(v_antes->'ubicaciones')
      || E'\nUbicaciones ahora: ' || texto_ubicaciones(v_despues->'ubicaciones');
  END IF;
  IF v_version <> v_pedido.version_orden THEN
    v_mensaje := v_mensaje || E'\nLa orden pasa a v' || v_version || '.';
  END IF;
  IF v_reabrir THEN
    v_mensaje := v_mensaje || E'\nEstaba terminado: regresó a “En proceso”.';
  END IF;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion', v_mensaje,
          v_antes || jsonb_build_object('partida_id', p_partida_id, 'version_orden', v_pedido.version_orden),
          v_despues || jsonb_build_object('partida_id', p_partida_id, 'version_orden', v_version));

  RETURN jsonb_build_object('version', v_version, 'piezas', v_total, 'reabierta', v_reabrir);
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
