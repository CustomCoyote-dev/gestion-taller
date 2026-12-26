-- =============================================================================
-- 011_prendas_por_llegar.sql — Ajuste 2I
-- La lista de nombres puede marcar una prenda que todavía no llega:
--   {"texto": "...", "talla": "...", "color": "...", "falta": true}
-- "falta" solo se guarda cuando es verdadero: las listas anteriores no cambian.
-- =============================================================================

BEGIN;

-- Igual que en 007, salvo que conserva "falta". Mantiene sus permisos.
CREATE OR REPLACE FUNCTION public.guardar_lista_nombres(
  p_partida_id  UUID,
  p_antes       JSONB,
  p_lista       JSONB,
  p_solicitudes UUID[] DEFAULT '{}'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();
  v_pedido  pedidos%ROWTYPE;
  v_partida partidas_pedido%ROWTYPE;
  v_lista   JSONB;
  v_reabrir BOOLEAN;
  v_version INT;
  v_total   INT;
BEGIN
  IF COALESCE(v_rol NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para editar pedidos' USING ERRCODE = '42501';
  END IF;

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
  IF NULLIF(p_antes, 'null'::jsonb) IS DISTINCT FROM NULLIF(v_partida.lista_personalizacion, 'null'::jsonb) THEN
    RAISE EXCEPTION 'Alguien más cambió esta lista mientras la editabas. Cierra, revisa cómo quedó y vuelve a intentarlo';
  END IF;

  IF jsonb_typeof(p_lista) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lista) > 2000 THEN
    RAISE EXCEPTION 'La lista de nombres no es válida';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_lista) n
              WHERE jsonb_typeof(n) <> 'object' OR trim(COALESCE(n->>'texto', '')) = ''
                 OR length(n->>'texto') > 80 OR length(n->>'talla') > 20 OR length(n->>'color') > 40) THEN
    RAISE EXCEPTION 'Revisa la lista: hay un renglón sin nombre o demasiado largo';
  END IF;
  -- Solo las claves conocidas, sin espacios sobrantes; NULL si quedó vacía.
  SELECT jsonb_agg(jsonb_build_object('texto', trim(n->>'texto'), 'talla', nullif(trim(n->>'talla'), ''),
                                      'color', nullif(trim(n->>'color'), ''))
                   || CASE WHEN n->'falta' = 'true'::jsonb THEN '{"falta": true}'::jsonb ELSE '{}'::jsonb END ORDER BY i)
    INTO v_lista FROM jsonb_array_elements(p_lista) WITH ORDINALITY x(n, i);
  IF v_lista IS NOT DISTINCT FROM NULLIF(v_partida.lista_personalizacion, 'null'::jsonb) THEN
    RAISE EXCEPTION 'No hay cambios que guardar';
  END IF;
  v_total := COALESCE(jsonb_array_length(v_lista), 0);

  -- Igual que editar_partida: lo terminado ya no corresponde a lo pedido.
  v_reabrir := v_partida.estado_produccion = 'terminado';
  UPDATE partidas_pedido
     SET lista_personalizacion = v_lista,
         estado_produccion = CASE WHEN v_reabrir THEN 'en_proceso' ELSE estado_produccion END
   WHERE id = p_partida_id;

  UPDATE solicitudes_cambio SET aplicado_en = now()
   WHERE id = ANY (p_solicitudes) AND pedido_id = v_pedido.id
     AND estado = 'aceptado_por_taller' AND aplicado_en IS NULL;

  SELECT version_orden INTO v_version FROM pedidos WHERE id = v_pedido.id;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion',
          'Se editó la lista de nombres de ' || v_partida.tipo_producto || ': '
            || CASE WHEN v_total = 0 THEN 'se quitó' WHEN v_total = 1 THEN 'ahora tiene 1 nombre'
                    ELSE 'ahora tiene ' || v_total || ' nombres' END || '.'
            || CASE WHEN v_version <> v_pedido.version_orden THEN E'\nLa orden pasa a v' || v_version || '.' ELSE '' END
            || CASE WHEN v_reabrir THEN E'\nEstaba terminado: regresó a “En proceso”.' ELSE '' END,
          jsonb_build_object('partida_id', p_partida_id, 'lista', v_partida.lista_personalizacion),
          jsonb_build_object('partida_id', p_partida_id, 'lista', v_lista));

  RETURN jsonb_build_object('version', v_version, 'nombres', v_total, 'reabierta', v_reabrir);
END;
$$;

COMMIT;
