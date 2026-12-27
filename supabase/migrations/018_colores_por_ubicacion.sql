-- =============================================================================
-- 018 · En qué colores va cada diseño o etiqueta
--
-- `colores` NULL: va en todas las piezas, como hasta ahora. Los nombres no lo usan: cada
-- uno ya dice de qué color es su prenda. Lo que va en algunas se cobra solo en esas.
-- No cambia ningún pedido existente.
-- =============================================================================
BEGIN;

ALTER TABLE public.ubicaciones_partida
  ADD COLUMN colores TEXT[] CHECK (
    colores IS NULL OR (cardinality(colores) > 0 AND array_position(colores, NULL) IS NULL AND tipo <> 'nombres'));

-- Piezas de esos colores. Igual que piezasDeColores en src/lib/piezas-ubicacion.ts.
CREATE FUNCTION public.piezas_de_colores(p_matriz JSONB, p_colores TEXT[])
RETURNS INT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(sum(t.value::INT), 0)::INT
    FROM jsonb_array_elements(CASE jsonb_typeof(p_matriz) WHEN 'array' THEN p_matriz ELSE '[]'::jsonb END) f,
         jsonb_each_text(f) t
   WHERE t.key <> 'color' AND t.value ~ '^\d+$' AND f->>'color' = ANY (p_colores);
$$;
REVOKE EXECUTE ON FUNCTION public.piezas_de_colores(JSONB, TEXT[]) FROM PUBLIC, anon, authenticated;

-- 1. Precios: igual que en 013, más lo que va solo en algunos colores -----------
CREATE OR REPLACE FUNCTION public.recalcular_importes(p_pedido_id UUID, p_tasa NUMERIC DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_importe NUMERIC;
BEGIN
  UPDATE partidas_precios pr
     SET precio_unitario  = x.unitario,
         subtotal_partida = round(x.unitario * x.piezas + x.parciales + COALESCE(pr.precio_nombre, 0) * x.nombres
                                  + COALESCE(pr.precio_ponchado, 0), 2)
    FROM (SELECT pa.id, pa.cantidad_total_piezas AS piezas,
                 GREATEST(contar_nombres(pa.lista_personalizacion), COALESCE(pa.nombres_esperados, 0)) AS nombres,
                 CASE WHEN p.precio_prenda IS NULL THEN p.precio_unitario
                      ELSE p.precio_prenda + COALESCE((SELECT sum(up.precio) FROM ubicaciones_precios up
                                                         JOIN ubicaciones_partida u ON u.id = up.ubicacion_id
                                                        WHERE u.partida_id = pa.id AND u.colores IS NULL), 0) END AS unitario,
                 -- Lo que va solo en algunos colores se cobra nada más en esas piezas.
                 COALESCE((SELECT sum(up.precio * piezas_de_colores(pa.matriz_tallas_colores, u.colores))
                             FROM ubicaciones_precios up JOIN ubicaciones_partida u ON u.id = up.ubicacion_id
                            WHERE u.partida_id = pa.id AND u.colores IS NOT NULL AND p.precio_prenda IS NOT NULL), 0) AS parciales
            FROM partidas_pedido pa JOIN partidas_precios p ON p.partida_id = pa.id
           WHERE pa.pedido_id = p_pedido_id) x
   WHERE pr.partida_id = x.id;
  -- Los pedidos que levanta el encargado nacen sin precios.
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(sum(pr.subtotal_partida), 0) INTO v_importe
    FROM partidas_precios pr JOIN partidas_pedido pa ON pa.id = pr.partida_id
   WHERE pa.pedido_id = p_pedido_id AND pa.eliminado_en IS NULL;
  UPDATE pedidos_financiero f
     SET subtotal = v_importe,
         iva      = round(v_importe * COALESCE(p_tasa, tasa_iva(f.subtotal, f.iva)), 2),
         total    = v_importe + round(v_importe * COALESCE(p_tasa, tasa_iva(f.subtotal, f.iva)), 2)
   WHERE f.pedido_id = p_pedido_id AND (p_tasa IS NOT NULL OR f.subtotal <> v_importe);
END;
$$;

-- 2. Edición de un producto: igual que en 013 y 015, más los colores ------------
CREATE OR REPLACE FUNCTION public.especificacion_partida(p_partida_id UUID)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'matriz', pa.matriz_tallas_colores,
    'ubicaciones', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', u.id, 'tipo', u.tipo, 'ubicacion', u.ubicacion, 'ancho', u.ancho_solicitado, 'alto', u.alto_solicitado,
               'unidad', u.unidad_medida, 'instrucciones', u.instrucciones_especificas)
             -- Solo cuando los lleva: un equipo con la app anterior sigue editando los demás pedidos.
             || CASE WHEN u.colores IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('colores', to_jsonb(u.colores)) END
             ORDER BY u.id)
        FROM ubicaciones_partida u WHERE u.partida_id = pa.id), '[]'::jsonb))
    FROM partidas_pedido pa WHERE pa.id = p_partida_id;
$$;

CREATE OR REPLACE FUNCTION public.texto_ubicaciones(p_ubicaciones JSONB)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(string_agg(
           (u->>'ubicacion')
           || CASE u->>'tipo' WHEN 'nombres' THEN ' (nombres)' WHEN 'etiqueta' THEN ' (etiqueta)' ELSE '' END
           || CASE WHEN jsonb_typeof(u->'colores') = 'array'
                   THEN ' solo en ' || (SELECT string_agg(c, ', ') FROM jsonb_array_elements_text(u->'colores') c) ELSE '' END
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

  -- Los colores salen de la matriz: si se quitó uno, hay que volver a decir en cuáles va.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_ubicaciones) u
              WHERE jsonb_typeof(COALESCE(u->'colores', 'null'::jsonb)) NOT IN ('null', 'array')
                 OR (jsonb_typeof(u->'colores') = 'array' AND (
                       u->>'tipo' = 'nombres' OR jsonb_array_length(u->'colores') = 0
                       OR jsonb_typeof(p_matriz) <> 'array'
                       OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE jsonb_typeof(u->'colores') WHEN 'array' THEN u->'colores' ELSE '[]' END) c
                                   WHERE piezas_de_colores(p_matriz, ARRAY[c]) = 0)))) THEN
    RAISE EXCEPTION 'Revisa en qué colores va cada diseño';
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
  UPDATE ubicaciones_partida x SET tipo = u.tipo, diseno_id = NULL, version_diseno_id = NULL, colores = NULL
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id AND x.tipo <> u.tipo;
  UPDATE ubicaciones_partida x
     SET ubicacion = trim(u.ubicacion), ancho_solicitado = u.ancho, alto_solicitado = u.alto,
         unidad_medida = u.unidad, instrucciones_especificas = nullif(trim(u.instrucciones), ''),
         colores = u.colores
    FROM jsonb_to_recordset(p_ubicaciones)
      AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC, unidad TEXT, instrucciones TEXT, colores TEXT[])
   WHERE x.id = u.id AND x.partida_id = p_partida_id;
  -- Un id de otra partida choca con la llave primaria y cancela todo.
  INSERT INTO ubicaciones_partida
         (id, partida_id, ubicacion, ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas, tipo, colores)
  SELECT u.id, p_partida_id, trim(u.ubicacion), u.ancho, u.alto, u.unidad, nullif(trim(u.instrucciones), ''),
         COALESCE(u.tipo, 'diseno'), u.colores
    FROM jsonb_to_recordset(p_ubicaciones)
      AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC, unidad TEXT, instrucciones TEXT, tipo TEXT, colores TEXT[])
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

-- 3. Conteo del taller: igual que en 017, reabre solo los bordados del color que llegó ----
CREATE OR REPLACE FUNCTION public.contar_piezas_taller(p_partida_id UUID, p_faltan JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partida partidas_pedido;
  v_faltan  INT;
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
  -- Solo los bordados que van en el color que llegó. Los nombres no: cada uno es de una sola pieza.
  SELECT COALESCE(jsonb_object_agg(a.key, a.value), '{}'::jsonb) INTO v_avance
    FROM jsonb_each(v_partida.avance_taller) a
   WHERE NOT (a.key LIKE 'u:%' AND EXISTS (
           SELECT 1
             FROM jsonb_each_text(COALESCE(v_partida.avance_taller #> '{piezas,faltan}', '{}'::jsonb)) o
             LEFT JOIN ubicaciones_partida u ON u.id::TEXT = substring(a.key FROM 3 FOR 36)
            WHERE o.value::INT > COALESCE((p_faltan->>o.key)::INT, 0)
              AND (u.colores IS NULL OR EXISTS (
                    SELECT 1 FROM unnest(u.colores) c WHERE o.key = c OR starts_with(o.key, c || ' talla ')))));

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

COMMIT;

NOTIFY pgrst, 'reload schema';
