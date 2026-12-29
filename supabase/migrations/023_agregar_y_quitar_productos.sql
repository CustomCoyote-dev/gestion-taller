-- =============================================================================
-- 023 · Agregar y quitar productos de un pedido que nadie ha empezado
--
-- Para admin, tienda y encargado, en cotizacion, en_preparacion o listo_para_producir y con
-- todos los productos en espera. Los importes los recalcula la base y todo queda en la
-- bitácora, sin precios: la lee el encargado.
-- =============================================================================
BEGIN;

-- Bloquea el pedido y revisa que se le puedan cambiar los productos.
CREATE FUNCTION public.exigir_pedido_sin_empezar(p_pedido_id UUID)
RETURNS pedidos LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido pedidos%ROWTYPE;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar los productos' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya no existe';
  END IF;
  IF v_pedido.estado_general NOT IN ('cotizacion', 'en_preparacion', 'listo_para_producir')
     OR EXISTS (SELECT 1 FROM partidas_pedido
                 WHERE pedido_id = p_pedido_id AND eliminado_en IS NULL AND estado_produccion <> 'en_espera') THEN
    RAISE EXCEPTION 'El taller ya empezó este pedido: no se le pueden agregar ni quitar productos';
  END IF;
  RETURN v_pedido;
END;
$$;

-- El semáforo lo decide quien captura, igual que en el asistente: 022 no lo recalcula aquí.
DROP TRIGGER trg_ubicaciones_arte_nueva ON public.ubicaciones_partida;
CREATE TRIGGER trg_ubicaciones_arte_nueva
  AFTER INSERT ON public.ubicaciones_partida
  FOR EACH ROW WHEN (NEW.tipo = 'diseno' AND current_user <> 'authenticated'
                     AND current_setting('taller.captura', true) IS DISTINCT FROM NEW.partida_id::TEXT)
  EXECUTE FUNCTION public.arte_desde_ubicacion();

-- `p_precios`: {prenda, nombre, ponchado, ubicaciones: [{id, precio}]}. Se ignora si quien captura no cobra.
-- El id lo pone quien llama: reintentar tras un corte de red no lo agrega dos veces.
CREATE FUNCTION public.agregar_producto(p_pedido_id UUID, p_partida JSONB, p_ubicaciones JSONB, p_precios JSONB DEFAULT NULL)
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
    origen_mercancia TEXT, estado_piezas TEXT, notas_recepcion TEXT, estado_arte TEXT);
  IF COALESCE(v.cantidad_total_piezas, 0) <= 0 THEN
    RAISE EXCEPTION 'Captura al menos una pieza';
  END IF;
  IF COALESCE(jsonb_array_length(p_ubicaciones), 0) = 0 THEN
    RAISE EXCEPTION 'Agrega al menos una ubicación';
  END IF;

  PERFORM set_config('taller.captura', v_id::TEXT, true);
  INSERT INTO partidas_pedido (id, pedido_id, tipo_producto, servicio, estacion_asignada, descripcion_producto, marca,
    foto_producto_path, matriz_tallas_colores, cantidad_total_piezas, lista_personalizacion, nombres_esperados,
    origen_mercancia, estado_piezas, cantidad_piezas_recibidas, notas_recepcion, estado_arte)
  VALUES (v_id, p_pedido_id, v.tipo_producto, v.servicio, v.servicio, v.descripcion_producto, v.marca,
    v.foto_producto_path, v.matriz_tallas_colores, v.cantidad_total_piezas,
    NULLIF(v.lista_personalizacion, 'null'::jsonb), v.nombres_esperados, v.origen_mercancia, v.estado_piezas,
    CASE WHEN v.estado_piezas = 'completo_en_taller' THEN v.cantidad_total_piezas ELSE 0 END, v.notas_recepcion, v.estado_arte);
  INSERT INTO ubicaciones_partida (id, partida_id, tipo, ubicacion, diseno_id, version_diseno_id,
    ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas, colores)
  SELECT u.id, v_id, u.tipo, u.ubicacion, u.diseno_id, u.version_diseno_id,
         u.ancho_solicitado, u.alto_solicitado, u.unidad_medida, u.instrucciones_especificas, u.colores
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT, ubicacion TEXT, diseno_id UUID, version_diseno_id UUID,
         ancho_solicitado NUMERIC, alto_solicitado NUMERIC, unidad_medida TEXT, instrucciones_especificas TEXT, colores TEXT[]);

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
          'Se agregó ' || concat_ws(' ', v.tipo_producto, v.marca) || ': ' || v.cantidad_total_piezas
            || CASE WHEN v.cantidad_total_piezas = 1 THEN ' pieza.' ELSE ' piezas.' END,
          jsonb_build_object('partida_id', v_id));
END;
$$;

CREATE FUNCTION public.quitar_producto(p_partida_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partida partidas_pedido%ROWTYPE;
  v_pedido  pedidos%ROWTYPE;
BEGIN
  SELECT * INTO v_partida FROM partidas_pedido WHERE id = p_partida_id AND eliminado_en IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este producto ya no está en el pedido';
  END IF;
  v_pedido := exigir_pedido_sin_empezar(v_partida.pedido_id);
  UPDATE partidas_pedido SET eliminado_en = now() WHERE id = p_partida_id AND eliminado_en IS NULL;
  -- Dos personas a la vez: la segunda espera el candado y aquí ya no encuentra nada.
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este producto ya no está en el pedido';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM partidas_pedido WHERE pedido_id = v_pedido.id AND eliminado_en IS NULL) THEN
    RAISE EXCEPTION 'Es el único producto del pedido. Si ya no se va a hacer, cancela el pedido';
  END IF;

  PERFORM recalcular_importes(v_pedido.id);
  -- El anticipo nunca pide más que el total.
  UPDATE pedidos_financiero SET anticipo_requerido = total WHERE pedido_id = v_pedido.id AND anticipo_requerido > total;
  -- Estaba listo por el producto que se quitó.
  IF v_pedido.estado_general = 'listo_para_producir'
     AND NOT EXISTS (SELECT 1 FROM partidas_pedido
                      WHERE pedido_id = v_pedido.id AND eliminado_en IS NULL
                        AND estado_arte = 'listo' AND estado_piezas = 'completo_en_taller') THEN
    UPDATE pedidos SET estado_general = 'en_preparacion' WHERE id = v_pedido.id;
  END IF;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion',
          'Se quitó ' || concat_ws(' ', v_partida.tipo_producto, v_partida.marca) || ': ' || v_partida.cantidad_total_piezas
            || CASE WHEN v_partida.cantidad_total_piezas = 1 THEN ' pieza.' ELSE ' piezas.' END,
          jsonb_build_object('partida_id', p_partida_id));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.exigir_pedido_sin_empezar(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.agregar_producto(UUID, JSONB, JSONB, JSONB), public.quitar_producto(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agregar_producto(UUID, JSONB, JSONB, JSONB), public.quitar_producto(UUID) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
