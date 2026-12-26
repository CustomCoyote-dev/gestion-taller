-- =============================================================================
-- 013_nombres_y_precios.sql — Ajuste 2K
--   A) Los nombres son un bordado más: llevan ubicación, medida e hilo.
--   B) La lista de nombres puede quedar pendiente.
--   C) El precio se suma por partes: prenda + cada bordado, y aparte el cargo
--      por nombre y el ponchado.
--   D) La edición de un producto y sus importes usan lo anterior.
-- No cambia pedidos existentes: sin precio_prenda, conservan su precio_unitario.
-- =============================================================================

BEGIN;

-- A) -------------------------------------------------------------------------
ALTER TABLE public.ubicaciones_partida
  ADD COLUMN tipo TEXT NOT NULL DEFAULT 'diseno' CHECK (tipo IN ('diseno', 'nombres')),
  ADD CONSTRAINT ubicaciones_nombres_sin_diseno
    CHECK (tipo = 'diseno' OR (diseno_id IS NULL AND version_diseno_id IS NULL));
CREATE UNIQUE INDEX idx_ubicaciones_una_de_nombres ON public.ubicaciones_partida (partida_id) WHERE tipo = 'nombres';

-- B) -------------------------------------------------------------------------
-- Total de nombres que llevará el producto mientras la lista no esté completa.
ALTER TABLE public.partidas_pedido
  ADD COLUMN nombres_esperados INT CHECK (nombres_esperados > 0);

CREATE FUNCTION public.contar_nombres(p_lista JSONB)
RETURNS INT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN jsonb_typeof(p_lista) = 'array' THEN jsonb_array_length(p_lista) ELSE 0 END;
$$;

CREATE FUNCTION public.exigir_nombres_completos()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_faltan INT := NEW.nombres_esperados - contar_nombres(NEW.lista_personalizacion);
BEGIN
  IF v_faltan > 0 THEN
    RAISE EXCEPTION '%. Pide la lista a tienda antes de terminar',
      CASE WHEN v_faltan = 1 THEN 'Falta 1 nombre' ELSE 'Faltan ' || v_faltan || ' nombres' END;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_candado_nombres
  BEFORE UPDATE OF estado_produccion ON public.partidas_pedido
  FOR EACH ROW WHEN (NEW.estado_produccion = 'terminado' AND OLD.estado_produccion <> 'terminado')
  EXECUTE FUNCTION public.exigir_nombres_completos();

-- Igual que en 012, más los nombres esperados.
DROP TRIGGER trg_partidas_version_cambio ON public.partidas_pedido;
CREATE TRIGGER trg_partidas_version_cambio
  AFTER UPDATE ON public.partidas_pedido
  FOR EACH ROW
  WHEN ((OLD.tipo_producto, OLD.servicio, OLD.estacion_asignada, OLD.descripcion_producto,
         OLD.foto_producto_path, OLD.matriz_tallas_colores, OLD.cantidad_total_piezas,
         OLD.lista_personalizacion, OLD.eliminado_en, OLD.marca, OLD.nombres_esperados)
        IS DISTINCT FROM
        (NEW.tipo_producto, NEW.servicio, NEW.estacion_asignada, NEW.descripcion_producto,
         NEW.foto_producto_path, NEW.matriz_tallas_colores, NEW.cantidad_total_piezas,
         NEW.lista_personalizacion, NEW.eliminado_en, NEW.marca, NEW.nombres_esperados))
  EXECUTE FUNCTION public.subir_version_orden();

-- C) -------------------------------------------------------------------------
-- precio_unitario sigue siendo el precio por pieza: prenda + bordados.
ALTER TABLE public.partidas_precios
  ADD COLUMN precio_prenda   NUMERIC(12,2) CHECK (precio_prenda >= 0),
  ADD COLUMN precio_nombre   NUMERIC(12,2) CHECK (precio_nombre >= 0),
  -- Una sola vez por producto. 0: cortesía. NULL: no aplica.
  ADD COLUMN precio_ponchado NUMERIC(12,2) CHECK (precio_ponchado >= 0);

-- Aparte de ubicaciones_partida porque el operario sí lee las ubicaciones.
CREATE TABLE public.ubicaciones_precios (
  ubicacion_id  UUID PRIMARY KEY REFERENCES public.ubicaciones_partida (id) ON DELETE CASCADE,
  precio        NUMERIC(12,2) NOT NULL CHECK (precio >= 0)
);
ALTER TABLE public.ubicaciones_precios ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ubicaciones_precios FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ubicaciones_precios TO authenticated;
GRANT ALL ON public.ubicaciones_precios TO service_role;
-- Igual que partidas_precios.
CREATE POLICY ubicaciones_precios_select ON public.ubicaciones_precios FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY ubicaciones_precios_insert ON public.ubicaciones_precios FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY ubicaciones_precios_update ON public.ubicaciones_precios FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));

-- Igual que importePartida en src/lib/pedidos.ts. p_tasa: 0, 0.08 o 0.16; NULL conserva la del pedido.
CREATE FUNCTION public.recalcular_importes(p_pedido_id UUID, p_tasa NUMERIC DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_importe NUMERIC;
BEGIN
  UPDATE partidas_precios pr
     SET precio_unitario  = x.unitario,
         subtotal_partida = round(x.unitario * x.piezas + COALESCE(pr.precio_nombre, 0) * x.nombres
                                  + COALESCE(pr.precio_ponchado, 0), 2)
    FROM (SELECT pa.id, pa.cantidad_total_piezas AS piezas,
                 GREATEST(contar_nombres(pa.lista_personalizacion), COALESCE(pa.nombres_esperados, 0)) AS nombres,
                 CASE WHEN p.precio_prenda IS NULL THEN p.precio_unitario
                      ELSE p.precio_prenda + COALESCE((SELECT sum(up.precio) FROM ubicaciones_precios up
                                                         JOIN ubicaciones_partida u ON u.id = up.ubicacion_id
                                                        WHERE u.partida_id = pa.id), 0) END AS unitario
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

/*
  p_partidas: [{"id", "prenda", "nombre", "ponchado", "ubicaciones": [{"id", "precio"}]}]. Un precio null se quita.
  p_tasa:     0, 8 o 16.
*/
CREATE FUNCTION public.guardar_precios(p_pedido_id UUID, p_partidas JSONB, p_tasa INT, p_anticipo NUMERIC)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_total NUMERIC;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar precios' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido ya no existe'; END IF;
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

-- D) -------------------------------------------------------------------------
-- Igual que en 006, más el tipo. Conserva sus permisos.
CREATE OR REPLACE FUNCTION public.especificacion_partida(p_partida_id UUID)
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'matriz', pa.matriz_tallas_colores,
    'ubicaciones', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', u.id, 'tipo', u.tipo, 'ubicacion', u.ubicacion, 'ancho', u.ancho_solicitado, 'alto', u.alto_solicitado,
               'unidad', u.unidad_medida, 'instrucciones', u.instrucciones_especificas) ORDER BY u.id)
        FROM ubicaciones_partida u WHERE u.partida_id = pa.id), '[]'::jsonb))
    FROM partidas_pedido pa WHERE pa.id = p_partida_id;
$$;

CREATE OR REPLACE FUNCTION public.texto_ubicaciones(p_ubicaciones JSONB)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(string_agg(
           (u->>'ubicacion')
           || CASE WHEN u->>'tipo' = 'nombres' THEN ' (nombres)' ELSE '' END
           || CASE WHEN COALESCE(u->>'ancho', u->>'alto') IS NOT NULL
                   THEN ' ' || COALESCE(u->>'ancho', '—') || ' × ' || COALESCE(u->>'alto', '—') || ' ' || COALESCE(u->>'unidad', '')
                   ELSE '' END
           || CASE WHEN u->>'instrucciones' IS NOT NULL THEN ' [' || (u->>'instrucciones') || ']' ELSE '' END,
           '; ' ORDER BY u->>'ubicacion', u->>'id'), 'ninguna')
    FROM jsonb_array_elements(p_ubicaciones) u;
$$;

-- Igual que en 009, más el tipo de ubicación y los importes por partes. Conserva sus permisos.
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

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_ubicaciones) u WHERE u->>'tipo' NOT IN ('diseno', 'nombres'))
     OR (SELECT count(*) FROM jsonb_array_elements(p_ubicaciones) u WHERE u->>'tipo' = 'nombres') > 1 THEN
    RAISE EXCEPTION 'Solo puede haber una ubicación de nombres por producto';
  END IF;

  DELETE FROM ubicaciones_partida
   WHERE partida_id = p_partida_id
     AND id NOT IN (SELECT (u->>'id')::UUID FROM jsonb_array_elements(p_ubicaciones) u);
  -- Primero las que dejan de ser de nombres: solo puede haber una a la vez.
  UPDATE ubicaciones_partida x SET tipo = 'diseno'
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id AND x.tipo = 'nombres' AND u.tipo = 'diseno';
  -- Las que pasan a ser de nombres pierden su diseño y su precio.
  DELETE FROM ubicaciones_precios
   WHERE ubicacion_id IN (SELECT x.id FROM ubicaciones_partida x
                            JOIN jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT) ON u.id = x.id
                           WHERE x.partida_id = p_partida_id AND x.tipo = 'diseno' AND u.tipo = 'nombres');
  UPDATE ubicaciones_partida x SET tipo = 'nombres', diseno_id = NULL, version_diseno_id = NULL
    FROM jsonb_to_recordset(p_ubicaciones) AS u(id UUID, tipo TEXT)
   WHERE x.id = u.id AND x.partida_id = p_partida_id AND x.tipo = 'diseno' AND u.tipo = 'nombres';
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

-- Igual que en 011, más la ubicación de cada nombre y los importes. Conserva sus permisos.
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
                 OR length(n->>'texto') > 80 OR length(n->>'talla') > 20 OR length(n->>'color') > 40
                 OR length(n->>'ubicacion') > 60) THEN
    RAISE EXCEPTION 'Revisa la lista: hay un renglón sin nombre o demasiado largo';
  END IF;
  -- Solo las claves conocidas, sin espacios sobrantes; NULL si quedó vacía.
  SELECT jsonb_agg(jsonb_build_object('texto', trim(n->>'texto'), 'talla', nullif(trim(n->>'talla'), ''),
                                      'color', nullif(trim(n->>'color'), ''))
                   || CASE WHEN trim(COALESCE(n->>'ubicacion', '')) <> ''
                           THEN jsonb_build_object('ubicacion', trim(n->>'ubicacion')) ELSE '{}'::jsonb END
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
  PERFORM recalcular_importes(v_pedido.id);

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

-- Mismos permisos y candados que guardar_marca. 0: ya no hay lista pendiente.
CREATE FUNCTION public.guardar_nombres_esperados(
  p_partida_id  UUID,
  p_antes       INT,
  p_esperados   INT,
  p_solicitudes UUID[] DEFAULT '{}'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();
  v_pedido  pedidos%ROWTYPE;
  v_partida partidas_pedido%ROWTYPE;
  v_nuevo   INT := nullif(p_esperados, 0);
  v_reabrir BOOLEAN;
  v_version INT;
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
  IF nullif(p_antes, 0) IS DISTINCT FROM v_partida.nombres_esperados THEN
    RAISE EXCEPTION 'Alguien más cambió los nombres pendientes mientras editabas. Cierra, revisa cómo quedó y vuelve a intentarlo';
  END IF;
  IF v_nuevo < 0 OR v_nuevo > v_partida.cantidad_total_piezas THEN
    RAISE EXCEPTION 'No puede haber más nombres que piezas';
  END IF;
  IF v_nuevo IS NOT DISTINCT FROM v_partida.nombres_esperados THEN
    RAISE EXCEPTION 'No hay cambios que guardar';
  END IF;

  -- Igual que editar_partida: lo terminado ya no corresponde a lo pedido.
  v_reabrir := v_partida.estado_produccion = 'terminado';
  UPDATE partidas_pedido
     SET nombres_esperados = v_nuevo,
         estado_produccion = CASE WHEN v_reabrir THEN 'en_proceso' ELSE estado_produccion END
   WHERE id = p_partida_id;
  PERFORM recalcular_importes(v_pedido.id);

  UPDATE solicitudes_cambio SET aplicado_en = now()
   WHERE id = ANY (p_solicitudes) AND pedido_id = v_pedido.id
     AND estado = 'aceptado_por_taller' AND aplicado_en IS NULL;

  SELECT version_orden INTO v_version FROM pedidos WHERE id = v_pedido.id;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion',
          'Nombres de ' || v_partida.tipo_producto || ': '
            || CASE WHEN v_nuevo IS NULL THEN 'ya no hay lista pendiente.'
                    ELSE 'se esperan ' || v_nuevo || ' en total y falta completar la lista.' END
            || CASE WHEN v_version <> v_pedido.version_orden THEN E'\nLa orden pasa a v' || v_version || '.' ELSE '' END
            || CASE WHEN v_reabrir THEN E'\nEstaba terminado: regresó a “En proceso”.' ELSE '' END,
          jsonb_build_object('partida_id', p_partida_id, 'nombres_esperados', v_partida.nombres_esperados),
          jsonb_build_object('partida_id', p_partida_id, 'nombres_esperados', v_nuevo));

  RETURN jsonb_build_object('version', v_version, 'reabierta', v_reabrir);
END;
$$;

-- Igual que en 012, más los nombres esperados. p_esperados NULL (o ausente, en
-- equipos con la versión anterior) los deja como están; 0 los quita.
DROP FUNCTION public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT);
CREATE FUNCTION public.editar_producto(
  p_partida_id    UUID,
  p_antes         JSONB,
  p_matriz        JSONB,
  p_ubicaciones   JSONB,
  p_nombres_antes JSONB,
  p_nombres       JSONB,
  p_solicitudes   UUID[] DEFAULT '{}',
  p_marca_antes   TEXT DEFAULT NULL,
  p_marca         TEXT DEFAULT NULL,
  p_esperados_antes INT DEFAULT NULL,
  p_esperados     INT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c_sin_cambios CONSTANT TEXT := 'No hay cambios que guardar';
  v_partida JSONB;
  v_nombres JSONB;
  v_marca   JSONB;
  v_esperados JSONB;
BEGIN
  -- Que alguna de las partes siga igual no es un error.
  BEGIN
    v_partida := editar_partida(p_partida_id, p_antes, p_matriz, p_ubicaciones, p_solicitudes);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
  END;
  BEGIN
    v_nombres := guardar_lista_nombres(p_partida_id, p_nombres_antes, p_nombres,
                                       CASE WHEN v_partida IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
  END;
  IF p_marca IS NOT NULL THEN
    BEGIN
      v_marca := guardar_marca(p_partida_id, p_marca_antes, p_marca,
                               CASE WHEN v_partida IS NULL AND v_nombres IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
    END;
  END IF;
  IF p_esperados IS NOT NULL THEN
    BEGIN
      v_esperados := guardar_nombres_esperados(p_partida_id, p_esperados_antes, p_esperados,
                       CASE WHEN v_partida IS NULL AND v_nombres IS NULL AND v_marca IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
    END;
  END IF;
  IF COALESCE(v_partida, v_nombres, v_marca, v_esperados) IS NULL THEN
    RAISE EXCEPTION '%', c_sin_cambios;
  END IF;
  RETURN jsonb_build_object('version', COALESCE(v_esperados, v_marca, v_nombres, v_partida)->'version');
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.recalcular_importes(UUID, NUMERIC), public.exigir_nombres_completos(), public.contar_nombres(JSONB)
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.guardar_precios(UUID, JSONB, INT, NUMERIC),
  public.guardar_nombres_esperados(UUID, INT, INT, UUID[]),
  public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT, INT, INT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.guardar_precios(UUID, JSONB, INT, NUMERIC),
  public.guardar_nombres_esperados(UUID, INT, INT, UUID[]),
  public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT, INT, INT)
TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
