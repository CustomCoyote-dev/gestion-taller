-- =============================================================================
-- 014_correcciones_2k.sql — Correcciones a la 013
--   1) guardar_precios respeta los pedidos cerrados y el congelamiento de tienda.
--   2) La bitácora vuelve a decir "proporcional" cuando falta una medida (008).
-- Solo reemplaza dos funciones: conserva sus permisos y no cambia datos.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Precios: mismos candados que la edición de productos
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
          WHERE pa.pedido_id = p_pedido_id AND pa.eliminado_en IS NULL AND u.tipo = 'diseno')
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
-- 2. Bitácora: medidas proporcionales
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.texto_ubicaciones(p_ubicaciones JSONB)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(string_agg(
           (u->>'ubicacion')
           || CASE WHEN u->>'tipo' = 'nombres' THEN ' (nombres)' ELSE '' END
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

COMMIT;

NOTIFY pgrst, 'reload schema';
