-- =============================================================================
-- 025 · Foto del catálogo por marca y modelo, y revisión solo si se pide
--
--   A. Las fotos del catálogo y los productos llevan modelo. Al corregir la marca o el modelo de
--      un producto, su foto del catálogo lo sigue; una foto propia nunca se reemplaza.
--   B. La primera pieza deja de ser obligatoria (cambia la regla 4.7). Un administrador pide
--      “primera pieza” o “muestra” cuando el cliente lo solicita.
-- =============================================================================
BEGIN;

ALTER TABLE public.catalogo_fotos
  ADD COLUMN marca  TEXT CHECK (length(trim(marca)) BETWEEN 1 AND 40),
  ADD COLUMN modelo TEXT CHECK (length(trim(modelo)) BETWEEN 1 AND 60);
ALTER TABLE public.partidas_pedido
  ADD COLUMN modelo   TEXT CHECK (length(trim(modelo)) BETWEEN 1 AND 60),
  -- NULL: no se pidió. Si ya se hizo y quedó bien, lo dice `primera_pieza_verificada`.
  ADD COLUMN revision TEXT CHECK (revision IN ('primera_pieza', 'muestra'));

-- Igual que en 013, más el modelo y la revisión: las dos cosas dejan vieja la hoja impresa.
DROP TRIGGER trg_partidas_version_cambio ON public.partidas_pedido;
CREATE TRIGGER trg_partidas_version_cambio
  AFTER UPDATE ON public.partidas_pedido
  FOR EACH ROW
  WHEN ((OLD.tipo_producto, OLD.servicio, OLD.estacion_asignada, OLD.descripcion_producto,
         OLD.foto_producto_path, OLD.matriz_tallas_colores, OLD.cantidad_total_piezas,
         OLD.lista_personalizacion, OLD.eliminado_en, OLD.marca, OLD.nombres_esperados, OLD.modelo, OLD.revision)
        IS DISTINCT FROM
        (NEW.tipo_producto, NEW.servicio, NEW.estacion_asignada, NEW.descripcion_producto,
         NEW.foto_producto_path, NEW.matriz_tallas_colores, NEW.cantidad_total_piezas,
         NEW.lista_personalizacion, NEW.eliminado_en, NEW.marca, NEW.nombres_esperados, NEW.modelo, NEW.revision))
  EXECUTE FUNCTION public.subir_version_orden();

-- -----------------------------------------------------------------------------
-- A. Marca y modelo
-- -----------------------------------------------------------------------------
-- Misma regla que `fotoDeCatalogo` en la app: marca y modelo juntos, sin distinguir mayúsculas.
CREATE FUNCTION public.foto_de_catalogo(p_tipo TEXT, p_marca TEXT, p_modelo TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.foto_path FROM catalogo_fotos c
   WHERE c.eliminado_en IS NULL AND c.tipo_producto = p_tipo
     AND concat_ws(' ', trim(c.marca), trim(c.modelo)) <> ''
     AND lower(concat_ws(' ', trim(c.marca), trim(c.modelo))) = lower(concat_ws(' ', trim(p_marca), trim(p_modelo)))
   ORDER BY c.nombre, c.id LIMIT 1;
$$;

CREATE FUNCTION public.seguir_foto_catalogo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.foto_producto_path IS NULL OR NEW.foto_producto_path LIKE 'catalogo/%' THEN
    -- Sin otra que corresponda, se quita la de la marca y modelo de antes; una elegida a mano se queda.
    NEW.foto_producto_path := COALESCE(
      foto_de_catalogo(NEW.tipo_producto, NEW.marca, NEW.modelo),
      nullif(NEW.foto_producto_path, foto_de_catalogo(OLD.tipo_producto, OLD.marca, OLD.modelo)));
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_partidas_foto_catalogo
  BEFORE UPDATE OF marca, modelo ON public.partidas_pedido
  FOR EACH ROW WHEN ((OLD.marca, OLD.modelo) IS DISTINCT FROM (NEW.marca, NEW.modelo))
  EXECUTE FUNCTION public.seguir_foto_catalogo();

-- Mismos permisos y candados que guardar_marca.
CREATE FUNCTION public.guardar_modelo(
  p_partida_id  UUID,
  p_antes       TEXT,
  p_modelo       TEXT,
  p_solicitudes UUID[] DEFAULT '{}'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();
  v_pedido  pedidos%ROWTYPE;
  v_partida partidas_pedido%ROWTYPE;
  v_modelo   TEXT := nullif(trim(p_modelo), '');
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
  IF nullif(trim(p_antes), '') IS DISTINCT FROM v_partida.modelo THEN
    RAISE EXCEPTION 'Alguien más cambió el modelo mientras lo editabas. Cierra, revisa cómo quedó y vuelve a intentarlo';
  END IF;
  IF length(v_modelo) > 60 THEN
    RAISE EXCEPTION 'El modelo es demasiado largo (máximo 60 letras)';
  END IF;
  IF v_modelo IS NOT DISTINCT FROM v_partida.modelo THEN
    RAISE EXCEPTION 'No hay cambios que guardar';
  END IF;

  -- Igual que en guardar_marca: lo terminado ya no corresponde a lo pedido.
  v_reabrir := v_partida.estado_produccion = 'terminado';
  UPDATE partidas_pedido
     SET modelo = v_modelo,
         estado_produccion = CASE WHEN v_reabrir THEN 'en_proceso' ELSE estado_produccion END
   WHERE id = p_partida_id;

  UPDATE solicitudes_cambio SET aplicado_en = now()
   WHERE id = ANY (p_solicitudes) AND pedido_id = v_pedido.id
     AND estado = 'aceptado_por_taller' AND aplicado_en IS NULL;

  SELECT version_orden INTO v_version FROM pedidos WHERE id = v_pedido.id;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion',
          'Se cambió el modelo de ' || v_partida.tipo_producto || ': '
            || COALESCE(v_partida.modelo, 'sin modelo') || ' → ' || COALESCE(v_modelo, 'sin modelo') || '.'
            || CASE WHEN v_version <> v_pedido.version_orden THEN E'\nLa orden pasa a v' || v_version || '.' ELSE '' END
            || CASE WHEN v_reabrir THEN E'\nEstaba terminado: regresó a “En proceso”.' ELSE '' END,
          jsonb_build_object('partida_id', p_partida_id, 'modelo', v_partida.modelo),
          jsonb_build_object('partida_id', p_partida_id, 'modelo', v_modelo));

  RETURN jsonb_build_object('version', v_version, 'reabierta', v_reabrir);
END;
$$;

-- Igual que en 013, más el modelo. p_modelo NULL (o ausente, en equipos con la versión anterior)
-- lo deja como está; vacío lo quita.
DROP FUNCTION public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT, INT, INT);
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
  p_esperados     INT DEFAULT NULL,
  p_modelo_antes  TEXT DEFAULT NULL,
  p_modelo        TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c_sin_cambios CONSTANT TEXT := 'No hay cambios que guardar';
  v_partida JSONB;
  v_nombres JSONB;
  v_marca   JSONB;
  v_esperados JSONB;
  v_modelo  JSONB;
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
  IF p_modelo IS NOT NULL THEN
    BEGIN
      v_modelo := guardar_modelo(p_partida_id, p_modelo_antes, p_modelo,
                    CASE WHEN COALESCE(v_partida, v_nombres, v_marca, v_esperados) IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
    END;
  END IF;
  IF COALESCE(v_partida, v_nombres, v_marca, v_esperados, v_modelo) IS NULL THEN
    RAISE EXCEPTION '%', c_sin_cambios;
  END IF;
  RETURN jsonb_build_object('version', COALESCE(v_modelo, v_esperados, v_marca, v_nombres, v_partida)->'version');
END;
$$;

-- Igual que en 023, más el modelo y la revisión.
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
          'Se agregó ' || concat_ws(' ', v.tipo_producto, v.marca, nullif(trim(v.modelo), '')) || ': ' || v.cantidad_total_piezas
            || CASE WHEN v.cantidad_total_piezas = 1 THEN ' pieza.' ELSE ' piezas.' END,
          jsonb_build_object('partida_id', v_id));
END;
$$;

-- -----------------------------------------------------------------------------
-- B. Primera pieza o muestra, solo si un administrador la pide
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exigir_primera_pieza()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.estado_produccion = 'terminado' AND NEW.revision IS NOT NULL AND NOT NEW.primera_pieza_verificada
     AND (TG_OP = 'INSERT' OR OLD.estado_produccion <> 'terminado' OR OLD.primera_pieza_verificada) THEN
    RAISE EXCEPTION '%', CASE NEW.revision
      WHEN 'muestra' THEN 'Falta aprobar la muestra antes de terminar'
      ELSE 'Falta revisar la primera pieza antes de terminar' END;
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.proteger_revision()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND rol_actual() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Solo un administrador puede pedir una primera pieza o una muestra' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_partidas_revision_nueva
  BEFORE INSERT ON public.partidas_pedido
  FOR EACH ROW WHEN (NEW.revision IS NOT NULL) EXECUTE FUNCTION public.proteger_revision();
CREATE TRIGGER trg_partidas_revision_cambio
  BEFORE UPDATE ON public.partidas_pedido
  FOR EACH ROW WHEN (NEW.revision IS DISTINCT FROM OLD.revision) EXECUTE FUNCTION public.proteger_revision();

ALTER TABLE public.notificaciones DROP CONSTRAINT notificaciones_tipo_check;
ALTER TABLE public.notificaciones ADD CONSTRAINT notificaciones_tipo_check
  CHECK (tipo IN ('pendiente_por', 'pedido_listo', 'pedido_nuevo', 'revision'));

-- `p_revision` NULL: ya no hace falta.
CREATE FUNCTION public.pedir_revision(p_partida_id UUID, p_revision TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido  pedidos%ROWTYPE;
  v_partida partidas_pedido%ROWTYPE;
  v_cual    TEXT := CASE p_revision WHEN 'muestra' THEN 'una muestra' ELSE 'una primera pieza' END;
BEGIN
  IF rol_actual() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Solo un administrador puede pedir una primera pieza o una muestra' USING ERRCODE = '42501';
  END IF;
  IF p_revision NOT IN ('primera_pieza', 'muestra') THEN
    RAISE EXCEPTION 'Elige primera pieza o muestra';
  END IF;
  SELECT pe.* INTO v_pedido FROM pedidos pe
   WHERE pe.id = (SELECT pedido_id FROM partidas_pedido WHERE id = p_partida_id) AND pe.eliminado_en IS NULL FOR UPDATE;
  SELECT * INTO v_partida FROM partidas_pedido WHERE id = p_partida_id AND eliminado_en IS NULL FOR UPDATE;
  IF v_pedido.id IS NULL OR v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Este producto ya no existe';
  END IF;
  IF v_pedido.estado_general IN ('entregado', 'cancelado') OR v_partida.estado_produccion = 'terminado' THEN
    RAISE EXCEPTION 'Este producto ya está terminado: ya no se puede cambiar la revisión';
  END IF;
  IF p_revision IS NOT DISTINCT FROM v_partida.revision THEN
    RETURN;
  END IF;

  UPDATE partidas_pedido
     SET revision = p_revision,
         -- Lo que se pide ahora todavía no se ha revisado.
         primera_pieza_verificada = CASE WHEN p_revision IS NULL THEN primera_pieza_verificada ELSE false END
   WHERE id = p_partida_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion',
          v_partida.tipo_producto || CASE WHEN p_revision IS NULL THEN ': ya no se necesita revisar una pieza antes de seguir.'
                                          ELSE ': se pidió ' || v_cual || ' antes de seguir.' END,
          jsonb_build_object('partida_id', p_partida_id, 'revision', v_partida.revision),
          jsonb_build_object('partida_id', p_partida_id, 'revision', p_revision));
  -- Antes de llegar al taller no hace falta avisar: lo verá al abrir el trabajo.
  IF p_revision IS NOT NULL AND pedido_en_taller(v_pedido.id) THEN
    PERFORM notificar(ARRAY['operario', 'encargado_taller'], 'revision', v_pedido.folio || ': haz primero ' || v_cual,
                      concat_ws(' ', v_partida.tipo_producto, v_partida.marca, v_partida.modelo) || '. No sigas con las demás hasta que quede aprobada.',
                      '/taller/' || p_partida_id);
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.foto_de_catalogo(TEXT, TEXT, TEXT), public.seguir_foto_catalogo(), public.proteger_revision()
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.guardar_modelo(UUID, TEXT, TEXT, UUID[]),
  public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT, INT, INT, TEXT, TEXT),
  public.pedir_revision(UUID, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.guardar_modelo(UUID, TEXT, TEXT, UUID[]),
  public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT, INT, INT, TEXT, TEXT),
  public.pedir_revision(UUID, TEXT)
TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
