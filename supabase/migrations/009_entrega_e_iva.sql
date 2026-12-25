-- =============================================================================
-- 009_entrega_e_iva.sql — Ajuste 2G
--   A) Entrega de cada pedido: en tienda (con su sucursal) o por envío.
--   B) IVA del 16% o del 8%.
-- =============================================================================

BEGIN;

-- =============================================================================
-- A) Entrega
-- =============================================================================
-- Tabla aparte y no columnas en pedidos: el operario puede leer sus pedidos, y
-- no debe ver domicilios ni teléfonos (RLS filtra filas, no columnas).
CREATE TABLE public.pedidos_entrega (
  pedido_id      UUID PRIMARY KEY REFERENCES public.pedidos (id) ON DELETE CASCADE,
  tipo           TEXT NOT NULL CHECK (tipo IN ('tienda', 'envio')),
  sucursal_id    UUID REFERENCES public.sucursales (id),
  recibe         TEXT,
  telefono       TEXT,
  direccion      TEXT,
  indicaciones   TEXT,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pedidos_entrega_completa_check CHECK (
    CASE tipo WHEN 'tienda' THEN sucursal_id IS NOT NULL
              ELSE trim(COALESCE(direccion, '')) <> '' END)
);

CREATE INDEX idx_pedidos_entrega_sucursal ON public.pedidos_entrega (sucursal_id);

CREATE TRIGGER trg_entrega_actualizado
  BEFORE UPDATE ON public.pedidos_entrega
  FOR EACH ROW EXECUTE FUNCTION public.marcar_actualizado_en();

ALTER TABLE public.pedidos_entrega ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pedidos_entrega FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.pedidos_entrega TO authenticated;
GRANT ALL ON public.pedidos_entrega TO service_role;

-- La entrega no cambia lo que se produce: tienda la corrige aunque el pedido
-- esté en el taller, mientras no esté cerrado.
CREATE FUNCTION public.pedido_abierto(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos
                  WHERE id = p_pedido_id AND eliminado_en IS NULL
                    AND estado_general NOT IN ('entregado', 'cancelado'));
$$;
REVOKE EXECUTE ON FUNCTION public.pedido_abierto(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pedido_abierto(UUID) TO authenticated, service_role;

CREATE POLICY entrega_select ON public.pedidos_entrega FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY entrega_insert ON public.pedidos_entrega FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller') AND pedido_abierto(pedido_id));
CREATE POLICY entrega_update ON public.pedidos_entrega FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller') AND pedido_abierto(pedido_id))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller') AND pedido_abierto(pedido_id));

-- =============================================================================
-- B) IVA del 16% o del 8%
-- =============================================================================
-- La tasa se deduce de los importes guardados: así los pedidos anteriores y los
-- equipos con la versión anterior de la app siguen siendo correctos.
-- Igual que tasaIvaDe en src/lib/pedidos.ts.
CREATE FUNCTION public.tasa_iva(p_subtotal NUMERIC, p_iva NUMERIC)
RETURNS NUMERIC LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN COALESCE(p_iva, 0) <= 0 THEN 0
              WHEN p_iva < p_subtotal * 0.12 THEN 0.08
              ELSE 0.16 END;
$$;
REVOKE EXECUTE ON FUNCTION public.tasa_iva(NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;

-- Igual que en 006, salvo el cálculo del IVA. Conserva sus permisos.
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
  v_importe   NUMERIC;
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
  IF p_antes IS DISTINCT FROM v_antes THEN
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

  DELETE FROM ubicaciones_partida
   WHERE partida_id = p_partida_id
     AND id NOT IN (SELECT (u->>'id')::UUID FROM jsonb_array_elements(p_ubicaciones) u);
  UPDATE ubicaciones_partida x
     SET ubicacion = trim(u.ubicacion), ancho_solicitado = u.ancho, alto_solicitado = u.alto,
         unidad_medida = u.unidad, instrucciones_especificas = nullif(trim(u.instrucciones), '')
    FROM jsonb_to_recordset(p_ubicaciones)
      AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC, unidad TEXT, instrucciones TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id;
  -- Un id de otra partida choca con la llave primaria y cancela todo.
  INSERT INTO ubicaciones_partida
         (id, partida_id, ubicacion, ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas)
  SELECT u.id, p_partida_id, trim(u.ubicacion), u.ancho, u.alto, u.unidad, nullif(trim(u.instrucciones), '')
    FROM jsonb_to_recordset(p_ubicaciones)
      AS u(id UUID, ubicacion TEXT, ancho NUMERIC, alto NUMERIC, unidad TEXT, instrucciones TEXT)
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

  -- Importes: mismo precio unitario, nueva cantidad ---------------------------
  IF v_total <> v_partida.cantidad_total_piezas THEN
    UPDATE partidas_precios SET subtotal_partida = round(precio_unitario * v_total, 2)
     WHERE partida_id = p_partida_id;
    IF FOUND THEN
      SELECT COALESCE(sum(pr.subtotal_partida), 0) INTO v_importe
        FROM partidas_precios pr JOIN partidas_pedido pa ON pa.id = pr.partida_id
       WHERE pa.pedido_id = v_pedido.id AND pa.eliminado_en IS NULL;
      UPDATE pedidos_financiero
         SET subtotal = v_importe,
             iva      = round(v_importe * tasa_iva(subtotal, iva), 2),
             total    = v_importe + round(v_importe * tasa_iva(subtotal, iva), 2)
       WHERE pedido_id = v_pedido.id;
    END IF;
  END IF;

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

-- La API de Supabase debe conocer la tabla nueva de inmediato.
NOTIFY pgrst, 'reload schema';
