-- =============================================================================
-- 026 · El estado del diseño sale solo, y “el cliente aún no lo envía”
--
--   pendiente    → falta elegir algún diseño
--   por_revisar  → ya hay diseño, pero sin archivo vigente
--   listo        → todos tienen archivo vigente
--   en_ponchador → lo pone la ficha para ponchador; de ahí solo pasa a listo
-- =============================================================================
BEGIN;

ALTER TABLE public.ubicaciones_partida ADD COLUMN diseno_por_enviar BOOLEAN NOT NULL DEFAULT false;
COMMENT ON COLUMN public.ubicaciones_partida.diseno_por_enviar IS
  'El cliente todavía no manda este diseño. Se quita solo al asignar uno.';

CREATE FUNCTION public.diseno_ya_enviado()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.diseno_por_enviar := false;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_ubicaciones_diseno_enviado
  BEFORE INSERT OR UPDATE ON public.ubicaciones_partida
  FOR EACH ROW WHEN (NEW.diseno_por_enviar AND (NEW.diseno_id IS NOT NULL OR NEW.tipo <> 'diseno'))
  EXECUTE FUNCTION public.diseno_ya_enviado();

-- Misma regla que `estadoArteDe` en la app. NULL: el producto no tiene ubicaciones.
CREATE FUNCTION public.arte_de_partida(p_partida_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
           WHEN count(*) = 0 THEN NULL
           WHEN bool_or(tipo = 'diseno' AND diseno_id IS NULL) THEN 'pendiente'
           WHEN bool_or(tipo = 'diseno' AND NOT diseno_con_archivo(diseno_id)) THEN 'por_revisar'
           ELSE 'listo' END
    FROM ubicaciones_partida WHERE partida_id = p_partida_id;
$$;

-- `p_falta`: lo que se acaba de poner no tiene archivo, así que “listo” ya no es cierto.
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

  -- Con las piezas completas, trg_partidas_promover_pedido promueve el pedido.
  UPDATE partidas_pedido SET estado_arte = v_nuevo WHERE id = p_partida_id;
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

-- Igual que en 025, más `diseno_por_enviar`.
CREATE OR REPLACE FUNCTION public.agregar_producto(p_pedido_id UUID, p_partida JSONB, p_ubicaciones JSONB, p_precios JSONB DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id UUID := (p_partida->>'id')::UUID;
  v    RECORD;
BEGIN
  PERFORM exigir_pedido_sin_empezar(p_pedido_id);
  IF EXISTS (SELECT 1 FROM partidas_pedido WHERE id = v_id AND pedido_id = p_pedido_id) THEN
    RETURN;
  END IF;
  SELECT * INTO v FROM jsonb_to_record(p_partida) AS x(
    tipo_producto TEXT, servicio TEXT, descripcion_producto TEXT, marca TEXT, foto_producto_path TEXT,
    matriz_tallas_colores JSONB, cantidad_total_piezas INT, lista_personalizacion JSONB, nombres_esperados INT,
    origen_mercancia TEXT, estado_piezas TEXT, notas_recepcion TEXT, estado_arte TEXT,
    modelo TEXT, revision TEXT);
  IF COALESCE(v.cantidad_total_piezas, 0) <= 0 THEN
    RAISE EXCEPTION 'Captura al menos una pieza';
  END IF;
  IF COALESCE(jsonb_array_length(p_ubicaciones), 0) = 0 THEN
    RAISE EXCEPTION 'Agrega al menos una ubicación';
  END IF;

  PERFORM set_config('taller.captura', v_id::TEXT, true);
  INSERT INTO partidas_pedido (id, pedido_id, tipo_producto, servicio, estacion_asignada, descripcion_producto, marca,
    foto_producto_path, matriz_tallas_colores, cantidad_total_piezas, lista_personalizacion, nombres_esperados,
    origen_mercancia, estado_piezas, cantidad_piezas_recibidas, notas_recepcion, estado_arte, modelo, revision)
  VALUES (v_id, p_pedido_id, v.tipo_producto, v.servicio, v.servicio, v.descripcion_producto, v.marca,
    v.foto_producto_path, v.matriz_tallas_colores, v.cantidad_total_piezas,
    NULLIF(v.lista_personalizacion, 'null'::jsonb), v.nombres_esperados, v.origen_mercancia, v.estado_piezas,
    CASE WHEN v.estado_piezas = 'completo_en_taller' THEN v.cantidad_total_piezas ELSE 0 END, v.notas_recepcion, v.estado_arte,
    nullif(trim(v.modelo), ''), v.revision);
  INSERT INTO ubicaciones_partida (id, partida_id, tipo, ubicacion, diseno_id, version_diseno_id,
    ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas, colores, diseno_por_enviar)
  SELECT u.id, v_id, u.tipo, u.ubicacion, u.diseno_id, u.version_diseno_id,
         u.ancho_solicitado, u.alto_solicitado, u.unidad_medida, u.instrucciones_especificas, u.colores, COALESCE(u.diseno_por_enviar, false)
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT, ubicacion TEXT, diseno_id UUID, version_diseno_id UUID,
         ancho_solicitado NUMERIC, alto_solicitado NUMERIC, unidad_medida TEXT, instrucciones_especificas TEXT, colores TEXT[],
         diseno_por_enviar BOOLEAN);

  IF p_precios IS NOT NULL AND rol_actual() IN ('admin', 'tienda') THEN
    INSERT INTO partidas_precios (partida_id, precio_prenda, precio_nombre, precio_ponchado)
    VALUES (v_id, COALESCE((p_precios->>'prenda')::NUMERIC, 0), (p_precios->>'nombre')::NUMERIC, (p_precios->>'ponchado')::NUMERIC);
    INSERT INTO ubicaciones_precios (ubicacion_id, precio)
    SELECT u.id, x.precio
      FROM jsonb_to_recordset(p_precios->'ubicaciones') AS x(id UUID, precio NUMERIC)
      JOIN ubicaciones_partida u ON u.id = x.id AND u.partida_id = v_id
     WHERE x.precio IS NOT NULL;
    INSERT INTO pedidos_financiero (pedido_id) VALUES (p_pedido_id) ON CONFLICT (pedido_id) DO NOTHING;
    PERFORM recalcular_importes(p_pedido_id);
  END IF;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (p_pedido_id, auth.uid(), 'edicion_produccion',
          'Se agregó ' || concat_ws(' ', v.tipo_producto, v.marca, nullif(trim(v.modelo), '')) || ': ' || v.cantidad_total_piezas
            || CASE WHEN v.cantidad_total_piezas = 1 THEN ' pieza.' ELSE ' piezas.' END,
          jsonb_build_object('partida_id', v_id));
END;
$$;

-- “Pendiente” ahora se lee “Falta diseño”: los pedidos abiertos que sí lo tienen pasan a lo que les toca.
UPDATE partidas_pedido pa SET estado_arte = arte_de_partida(pa.id)
  FROM pedidos pe
 WHERE pe.id = pa.pedido_id AND pa.eliminado_en IS NULL AND pe.eliminado_en IS NULL
   AND pe.estado_general NOT IN ('entregado', 'cancelado') AND pa.estado_produccion <> 'terminado'
   AND pa.estado_arte = 'pendiente' AND arte_de_partida(pa.id) IN ('por_revisar', 'listo');

REVOKE EXECUTE ON FUNCTION public.diseno_ya_enviado(), public.arte_de_partida(UUID) FROM PUBLIC, anon, authenticated;

COMMIT;
