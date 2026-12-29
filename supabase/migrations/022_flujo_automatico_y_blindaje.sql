-- =============================================================================
-- 022 · El pedido avanza solo, y blindajes de 019 y 021
--
--   A1. Diseño con archivo vigente → semáforo de diseño en “listo”.
--   A2. Alguien empieza o cuenta piezas → en_produccion: tienda ya no edita libremente.
--   A3. Todo terminado → listo_entrega. Si se reabre un producto, regresa a en_produccion.
--   A4. entregar_pedido: también tienda puede entregar.
--   A5. participar_en_pedido, clientes.es_taller y poner_fecha_entrega.
--   A6. motivo_pausa: el operario ve por qué está en pausa, sin leer la bitácora.
--
-- No mueve los pedidos que ya existen: solo actúa con el siguiente cambio de cada uno.
-- =============================================================================
BEGIN;

-- -----------------------------------------------------------------------------
-- A1. Semáforo de diseño
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.diseno_con_archivo(p_diseno_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM versiones_diseno v JOIN disenos_boveda d ON d.id = v.diseno_id
                  WHERE v.diseno_id = p_diseno_id AND v.es_vigente AND v.archivo_produccion_path IS NOT NULL
                    AND v.eliminado_en IS NULL AND d.eliminado_en IS NULL);
$$;

-- `p_falta`: lo que se acaba de poner no tiene archivo, así que “listo” ya no es cierto.
CREATE FUNCTION public.recalcular_arte_partida(p_partida_id UUID, p_falta BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partida partidas_pedido;
  v_nuevo   TEXT;
BEGIN
  SELECT pa.* INTO v_partida
    FROM partidas_pedido pa JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.id = p_partida_id AND pa.eliminado_en IS NULL AND pe.eliminado_en IS NULL
     AND pe.estado_general NOT IN ('entregado', 'cancelado');
  IF NOT FOUND THEN RETURN; END IF;

  IF p_falta THEN
    v_nuevo := CASE WHEN v_partida.estado_arte = 'listo' THEN 'pendiente' END;
  ELSIF v_partida.estado_arte <> 'listo'
        AND EXISTS (SELECT 1 FROM ubicaciones_partida WHERE partida_id = p_partida_id)
        AND NOT EXISTS (SELECT 1 FROM ubicaciones_partida
                         WHERE partida_id = p_partida_id AND tipo = 'diseno'
                           AND NOT COALESCE(diseno_con_archivo(diseno_id), false)) THEN
    v_nuevo := 'listo';
  END IF;
  IF v_nuevo IS NULL THEN RETURN; END IF;

  -- Con las piezas completas, trg_partidas_promover_pedido promueve el pedido.
  UPDATE partidas_pedido SET estado_arte = v_nuevo WHERE id = p_partida_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_partida.pedido_id, auth.uid(), 'cambio_estado',
          'Diseño de ' || v_partida.tipo_producto
            || CASE WHEN v_nuevo = 'listo' THEN ': listo, ya tiene su archivo.' ELSE ': pendiente, falta su archivo.' END,
          jsonb_build_object('partida_id', p_partida_id, 'estado_arte', v_partida.estado_arte),
          jsonb_build_object('partida_id', p_partida_id, 'estado_arte', v_nuevo));
END;
$$;

CREATE FUNCTION public.arte_listo_desde_version()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partida_id UUID;
BEGIN
  FOR v_partida_id IN
    SELECT DISTINCT partida_id FROM ubicaciones_partida WHERE diseno_id = NEW.diseno_id AND tipo = 'diseno' ORDER BY 1
  LOOP
    PERFORM recalcular_arte_partida(v_partida_id, false);
  END LOOP;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_versiones_arte_listo
  AFTER INSERT OR UPDATE OF es_vigente, archivo_produccion_path, eliminado_en ON public.versiones_diseno
  FOR EACH ROW WHEN (NEW.es_vigente AND NEW.archivo_produccion_path IS NOT NULL AND NEW.eliminado_en IS NULL)
  EXECUTE FUNCTION public.arte_listo_desde_version();

CREATE FUNCTION public.arte_desde_ubicacion()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM recalcular_arte_partida(OLD.partida_id, false);
  ELSE
    PERFORM recalcular_arte_partida(NEW.partida_id,
      NEW.tipo = 'diseno' AND NOT COALESCE(diseno_con_archivo(NEW.diseno_id), false));
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_ubicaciones_arte_cambio
  AFTER UPDATE ON public.ubicaciones_partida
  FOR EACH ROW WHEN (OLD.diseno_id IS DISTINCT FROM NEW.diseno_id OR OLD.tipo IS DISTINCT FROM NEW.tipo)
  EXECUTE FUNCTION public.arte_desde_ubicacion();
-- Solo lo que agrega editar_partida. El asistente (rol authenticated) manda el semáforo ya decidido por quien captura.
CREATE TRIGGER trg_ubicaciones_arte_nueva
  AFTER INSERT ON public.ubicaciones_partida
  FOR EACH ROW WHEN (NEW.tipo = 'diseno' AND current_user <> 'authenticated')
  EXECUTE FUNCTION public.arte_desde_ubicacion();
CREATE TRIGGER trg_ubicaciones_arte_quitada
  AFTER DELETE ON public.ubicaciones_partida
  FOR EACH ROW WHEN (OLD.tipo = 'diseno')
  EXECUTE FUNCTION public.arte_desde_ubicacion();

-- -----------------------------------------------------------------------------
-- A2 y A3. El estado del pedido sigue al trabajo
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.avanzar_pedido_desde_partida()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_estado  TEXT;
  v_cambios BOOLEAN;
  v_nuevo   TEXT;
  v_mensaje TEXT;
BEGIN
  -- Con el pedido bloqueado, dos personas que terminan a la vez no se quedan esperando una a la otra.
  SELECT estado_general, tiene_cambios_pendientes INTO v_estado, v_cambios
    FROM pedidos WHERE id = NEW.pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND OR NEW.eliminado_en IS NOT NULL THEN RETURN NULL; END IF;

  IF NEW.estado_produccion = 'terminado' AND OLD.estado_produccion <> 'terminado' AND NOT v_cambios
     AND v_estado IN ('en_preparacion', 'listo_para_producir', 'en_produccion', 'control_calidad')
     AND NOT EXISTS (SELECT 1 FROM partidas_pedido
                      WHERE pedido_id = NEW.pedido_id AND eliminado_en IS NULL AND estado_produccion <> 'terminado') THEN
    v_nuevo := 'listo_entrega';
    v_mensaje := 'Todos los productos están terminados. El pedido quedó “Listo”.';
  ELSIF OLD.estado_produccion = 'terminado' AND NEW.estado_produccion <> 'terminado' AND v_estado = 'listo_entrega' THEN
    v_nuevo := 'en_produccion';
    v_mensaje := 'Se reabrió ' || NEW.tipo_producto || '. El pedido regresó a “En trabajo”.';
  ELSIF v_estado IN ('en_preparacion', 'listo_para_producir')
        AND ((NEW.estado_produccion IN ('en_proceso', 'terminado') AND OLD.estado_produccion <> NEW.estado_produccion)
             OR (NEW.avance_taller <> '{}'::jsonb AND OLD.avance_taller <> NEW.avance_taller)) THEN
    v_nuevo := 'en_produccion';
    v_mensaje := 'Empezó el trabajo en el taller. El pedido quedó “En trabajo”.';
  ELSE
    RETURN NULL;
  END IF;

  UPDATE pedidos SET estado_general = v_nuevo WHERE id = NEW.pedido_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (NEW.pedido_id, auth.uid(), 'cambio_estado', v_mensaje,
          jsonb_build_object('estado_general', v_estado),
          jsonb_build_object('estado_general', v_nuevo, 'partida_id', NEW.id));
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_partidas_avanzar_pedido
  AFTER UPDATE OF estado_produccion, avance_taller ON public.partidas_pedido
  FOR EACH ROW WHEN (OLD.estado_produccion IS DISTINCT FROM NEW.estado_produccion
                     OR OLD.avance_taller IS DISTINCT FROM NEW.avance_taller)
  EXECUTE FUNCTION public.avanzar_pedido_desde_partida();

-- Se terminó todo mientras había un cambio por revisar, y el taller lo rechazó: ya no falta nada.
-- Si lo aceptó, primero hay que capturarlo en el producto.
CREATE FUNCTION public.pedido_listo_sin_cambios()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM solicitudes_cambio
              WHERE pedido_id = NEW.id AND estado = 'aceptado_por_taller' AND aplicado_en IS NULL)
     OR (SELECT count(*) = 0 OR bool_or(estado_produccion <> 'terminado')
           FROM partidas_pedido WHERE pedido_id = NEW.id AND eliminado_en IS NULL) THEN
    RETURN NULL;
  END IF;
  UPDATE pedidos SET estado_general = 'listo_entrega' WHERE id = NEW.id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (NEW.id, auth.uid(), 'cambio_estado', 'Todos los productos están terminados. El pedido quedó “Listo”.',
          jsonb_build_object('estado_general', NEW.estado_general), jsonb_build_object('estado_general', 'listo_entrega'));
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_pedidos_listo_sin_cambios
  AFTER UPDATE OF tiene_cambios_pendientes ON public.pedidos
  FOR EACH ROW WHEN (OLD.tiene_cambios_pendientes AND NOT NEW.tiene_cambios_pendientes
                     AND NEW.estado_general IN ('en_produccion', 'control_calidad'))
  EXECUTE FUNCTION public.pedido_listo_sin_cambios();

-- -----------------------------------------------------------------------------
-- A4. Entregar
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.entregar_pedido(p_pedido_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido pedidos%ROWTYPE;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para entregar pedidos' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya no existe';
  END IF;
  IF v_pedido.estado_general = 'entregado' THEN
    RAISE EXCEPTION 'Este pedido ya se había entregado';
  END IF;
  IF v_pedido.estado_general <> 'listo_entrega' THEN
    RAISE EXCEPTION 'Este pedido todavía no está listo para entregarse';
  END IF;
  -- validar_estado_pedido exige aquí todo terminado (regla 4.3) y sin cambios por revisar (4.4).
  UPDATE pedidos SET estado_general = 'entregado' WHERE id = p_pedido_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (p_pedido_id, auth.uid(), 'cambio_estado', 'El pedido se entregó al cliente.',
          jsonb_build_object('estado_general', 'listo_entrega'), jsonb_build_object('estado_general', 'entregado'));
END;
$$;

-- -----------------------------------------------------------------------------
-- A5. Blindajes
-- -----------------------------------------------------------------------------
-- Igual que en 019, pero ya entregado nadie entra ni sale.
CREATE OR REPLACE FUNCTION public.participar_en_pedido(p_pedido_id UUID, p_participa BOOLEAN, p_usuario_id UUID DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();
  v_usuario UUID := COALESCE(p_usuario_id, auth.uid());
  v_nombre  TEXT;
BEGIN
  IF COALESCE(v_rol NOT IN ('admin', 'encargado_taller', 'operario'), true)
     OR (v_rol = 'operario' AND v_usuario <> auth.uid()) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar quién trabaja en este pedido' USING ERRCODE = '42501';
  END IF;
  IF NOT pedido_en_taller(p_pedido_id) THEN
    RAISE EXCEPTION 'Este pedido no está en el taller';
  END IF;

  IF p_participa THEN
    SELECT nombre_completo INTO v_nombre FROM perfiles_usuarios
     WHERE id = v_usuario AND activo AND rol IN ('admin', 'encargado_taller', 'operario');
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Esa persona no trabaja en el taller';
    END IF;
    INSERT INTO participantes_pedido (pedido_id, usuario_id) VALUES (p_pedido_id, v_usuario) ON CONFLICT DO NOTHING;
  ELSE
    SELECT nombre_completo INTO v_nombre FROM perfiles_usuarios WHERE id = v_usuario;
    DELETE FROM participantes_pedido WHERE pedido_id = p_pedido_id AND usuario_id = v_usuario;
  END IF;
  IF FOUND THEN
    INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
    VALUES (p_pedido_id, auth.uid(), 'edicion_produccion',
            v_nombre || CASE WHEN p_participa THEN ' trabaja en este pedido.' ELSE ' ya no aparece en este pedido.' END,
            jsonb_build_object('participante', v_usuario, 'participa', p_participa));
  END IF;
END;
$$;

-- Igual que en 005, más la carpeta del taller: es una sola, la creó 021 y nadie la mueve, ni admin.
CREATE OR REPLACE FUNCTION public.proteger_credito_cliente()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF rol_actual() <> 'admin' AND (
       (TG_OP = 'INSERT' AND NEW.credito_autorizado)
       OR (TG_OP = 'UPDATE' AND NEW.credito_autorizado IS DISTINCT FROM OLD.credito_autorizado)
     ) THEN
    RAISE EXCEPTION 'Solo un administrador puede autorizar crédito' USING ERRCODE = '42501';
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.es_taller)
     OR (TG_OP = 'UPDATE' AND NEW.es_taller IS DISTINCT FROM OLD.es_taller) THEN
    RAISE EXCEPTION 'La carpeta del taller no se puede cambiar' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- Igual que en 019. Cambiar una fecha que el taller ya tenía impresa sube la versión de la orden.
CREATE OR REPLACE FUNCTION public.poner_fecha_entrega(p_pedido_id UUID, p_antes TIMESTAMPTZ, p_fecha TIMESTAMPTZ)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol    TEXT := rol_actual();
  v_pedido pedidos%ROWTYPE;
  v_sube   BOOLEAN;
  c_zona   CONSTANT TEXT := 'America/Tijuana';
BEGIN
  IF COALESCE(v_rol NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar la fecha de entrega' USING ERRCODE = '42501';
  END IF;
  IF p_fecha IS NULL THEN
    RAISE EXCEPTION 'Elige la fecha de entrega';
  END IF;
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya no existe';
  END IF;
  IF v_pedido.estado_general IN ('entregado', 'cancelado') THEN
    RAISE EXCEPTION 'El pedido ya está cerrado y no se puede editar';
  END IF;
  IF v_pedido.fecha_compromiso IS DISTINCT FROM p_antes THEN
    RAISE EXCEPTION 'Alguien más cambió la fecha mientras la editabas. Revisa cómo quedó y vuelve a intentarlo';
  END IF;
  IF v_rol = 'tienda' AND v_pedido.fecha_compromiso IS NOT NULL AND NOT pedido_editable_por_tienda(p_pedido_id) THEN
    RAISE EXCEPTION 'El pedido ya entró a producción. Usa “Solicitar cambio”';
  END IF;
  IF v_pedido.fecha_compromiso = p_fecha THEN
    RETURN;
  END IF;
  v_sube := v_pedido.fecha_compromiso IS NOT NULL
            AND v_pedido.estado_general IN ('en_produccion', 'control_calidad', 'listo_entrega');

  UPDATE pedidos SET fecha_compromiso = p_fecha, version_orden = version_orden + CASE WHEN v_sube THEN 1 ELSE 0 END
   WHERE id = p_pedido_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (p_pedido_id, auth.uid(), 'edicion_produccion',
          'Fecha de entrega: ' || to_char(p_fecha AT TIME ZONE c_zona, 'DD/MM/YYYY') || '.'
            || CASE WHEN v_pedido.fecha_compromiso IS NULL THEN ' Estaba por definir.'
                    ELSE ' Antes: ' || to_char(v_pedido.fecha_compromiso AT TIME ZONE c_zona, 'DD/MM/YYYY') || '.' END
            || CASE WHEN v_sube THEN E'\nLa orden pasa a v' || (v_pedido.version_orden + 1) || '.' ELSE '' END,
          jsonb_build_object('fecha_compromiso', v_pedido.fecha_compromiso),
          jsonb_build_object('fecha_compromiso', p_fecha));
END;
$$;

-- -----------------------------------------------------------------------------
-- A6. Por qué está en pausa
-- -----------------------------------------------------------------------------
-- Solo el último aviso de una partida en pausa: lo escribe el propio taller. Nada más de la bitácora.
CREATE FUNCTION public.motivo_pausa(p_partida_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.mensaje
    FROM partidas_pedido pa
    JOIN bitacora_actividad b ON b.pedido_id = pa.pedido_id AND b.tipo_evento = 'alerta_problema'
                             AND b.datos_nuevos->>'partida_id' = pa.id::TEXT
   WHERE pa.id = p_partida_id AND pa.eliminado_en IS NULL AND pa.estado_produccion = 'pausado_con_problema'
     AND pedido_en_taller(pa.pedido_id)
     AND rol_actual() IN ('admin', 'encargado_taller', 'operario')
   ORDER BY b.creado_en DESC LIMIT 1;
$$;

-- -----------------------------------------------------------------------------
-- Permisos. Las que se reemplazaron conservan los suyos.
-- -----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION
  public.diseno_con_archivo(UUID),
  public.recalcular_arte_partida(UUID, BOOLEAN),
  public.arte_listo_desde_version(),
  public.arte_desde_ubicacion(),
  public.avanzar_pedido_desde_partida(),
  public.pedido_listo_sin_cambios()
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.entregar_pedido(UUID), public.motivo_pausa(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entregar_pedido(UUID), public.motivo_pausa(UUID) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
