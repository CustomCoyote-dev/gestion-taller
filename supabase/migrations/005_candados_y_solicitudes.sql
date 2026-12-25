-- =============================================================================
-- 005_candados_y_solicitudes.sql — Hito 2B
-- Candados de la Sección 4 de REGLAS_DEL_SISTEMA.md en la base de datos:
--   4.1 Release Gate: aprobación del cliente y anticipo cubierto.
--   4.3 No se entrega con partidas sin terminar.
--   4.4 Congelamiento para tienda, solicitudes de cambio y version_orden.
--
-- Los mensajes de error (P0001) se muestran tal cual al usuario.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Congelamiento: tienda solo edita antes de que el pedido entre a producción
-- -----------------------------------------------------------------------------
-- Se listan los estados abiertos: un estado futuro nace congelado.
CREATE OR REPLACE FUNCTION public.pedido_editable_por_tienda(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos
                  WHERE id = p_pedido_id
                    AND eliminado_en IS NULL
                    AND estado_general IN ('cotizacion', 'en_preparacion', 'listo_para_producir'));
$$;

CREATE OR REPLACE FUNCTION public.partida_editable_por_tienda(p_partida_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM partidas_pedido
                  WHERE id = p_partida_id
                    AND eliminado_en IS NULL
                    AND pedido_editable_por_tienda(pedido_id));
$$;

DROP POLICY pedidos_update_tienda ON public.pedidos;
CREATE POLICY pedidos_update_tienda ON public.pedidos FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL
         AND estado_general IN ('cotizacion', 'en_preparacion', 'listo_para_producir'))
  WITH CHECK ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL
              AND estado_general IN ('cotizacion', 'en_preparacion', 'listo_para_producir', 'cancelado'));

-- -----------------------------------------------------------------------------
-- 2. Candados al cambiar de estado (aplican a todos los roles)
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.validar_estado_pedido()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_falta      NUMERIC;
  v_pendientes INT;
  v_total      INT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado_general <> 'cotizacion' THEN
      RAISE EXCEPTION 'Un pedido nuevo siempre empieza como cotización';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.estado_general = OLD.estado_general THEN
    RETURN NEW;
  END IF;

  -- Regla 4.1. También al reactivar un cancelado: no debe ser un atajo.
  IF OLD.estado_general IN ('cotizacion', 'cancelado')
     AND NEW.estado_general NOT IN ('cotizacion', 'cancelado') THEN
    IF NOT NEW.aprobacion_cliente THEN
      RAISE EXCEPTION 'Falta registrar la aprobación del cliente';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM clientes WHERE id = NEW.cliente_id AND credito_autorizado) THEN
      -- FOR UPDATE: que no se borre un abono mientras se decide.
      SELECT anticipo_requerido - anticipo_pagado INTO v_falta
        FROM pedidos_financiero WHERE pedido_id = NEW.id FOR UPDATE;
      IF v_falta > 0 THEN
        RAISE EXCEPTION 'Falta cubrir $% del anticipo requerido. Registra el abono antes de enviar a preparación',
          to_char(v_falta, 'FM9,999,999,990.00');
      END IF;
    END IF;
  END IF;

  -- Regla 4.4: el taller debe resolver los cambios antes de seguir avanzando.
  IF NEW.estado_general IN ('control_calidad', 'listo_entrega', 'entregado')
     AND NEW.tiene_cambios_pendientes THEN
    RAISE EXCEPTION 'Hay una solicitud de cambio sin resolver. Acéptala o recházala antes de avanzar el pedido';
  END IF;

  -- Regla 4.3
  IF NEW.estado_general IN ('listo_entrega', 'entregado') THEN
    SELECT count(*) FILTER (WHERE estado_produccion <> 'terminado'), count(*)
      INTO v_pendientes, v_total
      FROM partidas_pedido WHERE pedido_id = NEW.id AND eliminado_en IS NULL;
    IF v_total = 0 THEN
      RAISE EXCEPTION 'El pedido no tiene productos: no hay nada que entregar';
    ELSIF v_pendientes > 0 THEN
      RAISE EXCEPTION 'No se puede entregar: productos sin terminar: %', v_pendientes;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_candado_estado_pedido
  BEFORE INSERT OR UPDATE OF estado_general ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.validar_estado_pedido();

-- -----------------------------------------------------------------------------
-- 3. version_orden y tiene_cambios_pendientes solo los mueve la base
-- -----------------------------------------------------------------------------
-- SECURITY INVOKER a propósito: desde la API current_user es 'authenticated';
-- dentro de las funciones de esta migración es el dueño.
CREATE FUNCTION public.proteger_control_cambios()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.version_orden := 1;
      NEW.tiene_cambios_pendientes := false;
    ELSIF NEW.version_orden IS DISTINCT FROM OLD.version_orden
       OR NEW.tiene_cambios_pendientes IS DISTINCT FROM OLD.tiene_cambios_pendientes THEN
      RAISE EXCEPTION 'La versión de la orden cambia sola al aceptar o hacer cambios'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_seguridad_control_cambios
  BEFORE INSERT OR UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.proteger_control_cambios();

-- Un cambio directo de admin o encargado también deja vieja la hoja impresa.
CREATE FUNCTION public.subir_version_orden()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido_id UUID;
BEGIN
  IF TG_TABLE_NAME = 'partidas_pedido' THEN
    v_pedido_id := NEW.pedido_id;
  ELSE
    SELECT pedido_id INTO v_pedido_id FROM partidas_pedido
     WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.partida_id ELSE NEW.partida_id END;
  END IF;
  UPDATE pedidos SET version_orden = version_orden + 1
   WHERE id = v_pedido_id
     AND estado_general IN ('en_produccion', 'control_calidad', 'listo_entrega');
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_partidas_version_nueva
  AFTER INSERT ON public.partidas_pedido
  FOR EACH ROW EXECUTE FUNCTION public.subir_version_orden();

-- Solo especificaciones: el avance, los semáforos y la asignación no cuentan.
CREATE TRIGGER trg_partidas_version_cambio
  AFTER UPDATE ON public.partidas_pedido
  FOR EACH ROW
  WHEN ((OLD.tipo_producto, OLD.servicio, OLD.estacion_asignada, OLD.descripcion_producto,
         OLD.foto_producto_path, OLD.matriz_tallas_colores, OLD.cantidad_total_piezas,
         OLD.lista_personalizacion, OLD.eliminado_en)
        IS DISTINCT FROM
        (NEW.tipo_producto, NEW.servicio, NEW.estacion_asignada, NEW.descripcion_producto,
         NEW.foto_producto_path, NEW.matriz_tallas_colores, NEW.cantidad_total_piezas,
         NEW.lista_personalizacion, NEW.eliminado_en))
  EXECUTE FUNCTION public.subir_version_orden();

CREATE TRIGGER trg_ubicaciones_version_nueva
  AFTER INSERT OR DELETE ON public.ubicaciones_partida
  FOR EACH ROW EXECUTE FUNCTION public.subir_version_orden();

CREATE TRIGGER trg_ubicaciones_version_cambio
  AFTER UPDATE ON public.ubicaciones_partida
  FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*)
  EXECUTE FUNCTION public.subir_version_orden();

-- -----------------------------------------------------------------------------
-- 4. Solicitudes de cambio: solo por RPC, para que la solicitud, la alerta, la
--    versión y la bitácora cambien juntas o no cambie nada.
-- -----------------------------------------------------------------------------
DROP POLICY solicitudes_insert ON public.solicitudes_cambio;
DROP POLICY solicitudes_update ON public.solicitudes_cambio;
REVOKE INSERT, UPDATE ON public.solicitudes_cambio FROM authenticated;

CREATE FUNCTION public.solicitar_cambio(p_pedido_id UUID, p_descripcion TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_texto  TEXT := trim(coalesce(p_descripcion, ''));
  v_estado TEXT;
  v_id     UUID;
BEGIN
  -- COALESCE: con rol NULL (inactivo) la comparación no debe quedar en NULL.
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para solicitar cambios' USING ERRCODE = '42501';
  END IF;
  IF v_texto = '' THEN
    RAISE EXCEPTION 'Describe el cambio que se necesita';
  END IF;

  SELECT estado_general INTO v_estado FROM pedidos
   WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El pedido ya no existe';
  END IF;
  IF v_estado NOT IN ('en_produccion', 'control_calidad', 'listo_entrega') THEN
    RAISE EXCEPTION 'Solo se solicitan cambios de pedidos que ya están en producción';
  END IF;

  INSERT INTO solicitudes_cambio (pedido_id, solicitado_por, descripcion_cambio)
  VALUES (p_pedido_id, auth.uid(), v_texto) RETURNING id INTO v_id;

  UPDATE pedidos SET tiene_cambios_pendientes = true WHERE id = p_pedido_id;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (p_pedido_id, auth.uid(), 'edicion_produccion', 'Solicitud de cambio: ' || v_texto,
          jsonb_build_object('solicitud_id', v_id, 'estado', 'pendiente_revisar'));
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.resolver_solicitud_cambio(p_solicitud_id UUID, p_aceptar BOOLEAN, p_motivo TEXT DEFAULT NULL)
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_motivo    TEXT := trim(coalesce(p_motivo, ''));
  v_pedido_id UUID;
  v_estado    TEXT;
  v_version   INT;
  v_texto     TEXT;
  v_nuevo     TEXT;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'Solo el encargado de taller o un administrador resuelve solicitudes'
      USING ERRCODE = '42501';
  END IF;
  IF p_aceptar IS NULL THEN
    RAISE EXCEPTION 'Indica si aceptas o rechazas el cambio';
  END IF;
  IF NOT p_aceptar AND v_motivo = '' THEN
    RAISE EXCEPTION 'Escribe por qué se rechaza el cambio';
  END IF;

  -- Se bloquea el pedido primero, igual que en solicitar_cambio.
  SELECT pedido_id INTO v_pedido_id FROM solicitudes_cambio WHERE id = p_solicitud_id;
  SELECT estado_general INTO v_estado FROM pedidos
   WHERE id = v_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La solicitud ya no existe';
  END IF;
  IF p_aceptar AND v_estado IN ('entregado', 'cancelado') THEN
    RAISE EXCEPTION 'El pedido ya está cerrado: no se puede aceptar el cambio';
  END IF;

  v_nuevo := CASE WHEN p_aceptar THEN 'aceptado_por_taller' ELSE 'rechazado' END;
  UPDATE solicitudes_cambio
     SET estado = v_nuevo, revisado_por = auth.uid(), revisado_en = now()
   WHERE id = p_solicitud_id AND estado = 'pendiente_revisar'
   RETURNING descripcion_cambio INTO v_texto;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alguien más ya resolvió esta solicitud';
  END IF;

  UPDATE pedidos
     SET version_orden = version_orden + CASE WHEN p_aceptar THEN 1 ELSE 0 END,
         tiene_cambios_pendientes = EXISTS (
           SELECT 1 FROM solicitudes_cambio
            WHERE pedido_id = v_pedido_id AND estado = 'pendiente_revisar')
   WHERE id = v_pedido_id
   RETURNING version_orden INTO v_version;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido_id, auth.uid(), 'edicion_produccion',
          CASE WHEN p_aceptar
               THEN 'Cambio aceptado. La orden pasa a v' || v_version || ': ' || v_texto
               ELSE 'Cambio rechazado: ' || v_texto END
          || CASE WHEN v_motivo <> '' THEN E'\nRespuesta del taller: ' || v_motivo ELSE '' END,
          jsonb_build_object('solicitud_id', p_solicitud_id, 'estado', 'pendiente_revisar'),
          jsonb_build_object('solicitud_id', p_solicitud_id, 'estado', v_nuevo,
                             'version_orden', v_version, 'motivo', nullif(v_motivo, '')));
  RETURN v_version;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. Privilegios
-- -----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION
  public.validar_estado_pedido(), public.proteger_control_cambios(), public.subir_version_orden()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION
  public.solicitar_cambio(UUID, TEXT), public.resolver_solicitud_cambio(UUID, BOOLEAN, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.solicitar_cambio(UUID, TEXT), public.resolver_solicitud_cambio(UUID, BOOLEAN, TEXT)
TO authenticated, service_role;

COMMIT;

-- La API de Supabase debe conocer las funciones nuevas de inmediato.
NOTIFY pgrst, 'reload schema';
