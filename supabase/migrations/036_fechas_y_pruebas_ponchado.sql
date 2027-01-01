-- =============================================================================
-- 036 · “Esperando fecha” para Taller y pruebas de ponchado
--
--   A. Un pedido completo al que solo le falta la fecha se le avisa a Taller, que la puede fijar.
--      Solo ve folio, prioridad y productos: ni cliente, ni precios, ni pagos, ni bitácora.
--      Sigue sin poder empezarse: `pedido_en_taller` y `exigir_pedido_en_taller` no cambian.
--   B. Un archivo puede subirse “por probar” o quedar “esperando al cliente”. Mientras, no cuenta
--      como listo. Sin dar UPDATE sobre `versiones_diseno`: se cambia con dos funciones.
--
-- Lo anterior (`no_aplica`, `aprobado`) sigue siendo listo.
-- =============================================================================
BEGIN;

ALTER TABLE public.versiones_diseno DROP CONSTRAINT versiones_diseno_estado_ponchador_check;
ALTER TABLE public.versiones_diseno ADD CONSTRAINT versiones_diseno_estado_ponchador_check
  CHECK (estado_ponchador IN ('no_aplica', 'por_enviar', 'enviado', 'recibido_por_revisar', 'esperando_cliente', 'aprobado'));

ALTER TABLE public.notificaciones DROP CONSTRAINT notificaciones_tipo_check;
ALTER TABLE public.notificaciones ADD CONSTRAINT notificaciones_tipo_check
  CHECK (tipo IN ('pendiente_por', 'pedido_listo', 'pedido_nuevo', 'revision', 'tag_nuevo',
                  'esperando_fecha', 'fecha_fijada', 'prueba_ponchado'));

-- -----------------------------------------------------------------------------
-- A. Esperando fecha
-- -----------------------------------------------------------------------------
-- Con el pedido todavía por completar: lo que empezó o ya tiene fecha no entra.
CREATE FUNCTION public.pedido_espera_fecha(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos
                  WHERE id = p_pedido_id AND eliminado_en IS NULL AND estado_general = 'en_preparacion'
                    AND fecha_compromiso IS NULL AND faltas_pedido(id) = '{}');
$$;

CREATE FUNCTION public.pedidos_esperando_fecha()
RETURNS TABLE (id UUID, folio TEXT, prioridad TEXT, productos JSONB)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pe.id, pe.folio, pe.prioridad,
         (SELECT jsonb_agg(jsonb_build_object(
                   'tipo_producto', pa.tipo_producto, 'marca', pa.marca, 'modelo', pa.modelo,
                   'servicio', pa.servicio, 'cantidad_total_piezas', pa.cantidad_total_piezas)
                 ORDER BY pa.creado_en, pa.id)
            FROM partidas_pedido pa WHERE pa.pedido_id = pe.id AND pa.eliminado_en IS NULL)
    FROM pedidos pe
   WHERE rol_actual() IN ('admin', 'operario', 'encargado_taller')
     AND pe.estado_general = 'en_preparacion' AND pe.fecha_compromiso IS NULL AND pe.eliminado_en IS NULL
     AND pedido_espera_fecha(pe.id)
   ORDER BY (pe.prioridad = 'urgente') DESC, pe.creado_en, pe.id;
$$;

CREATE FUNCTION public.fijar_fecha_taller(p_pedido_id UUID, p_fecha TIMESTAMPTZ)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido pedidos%ROWTYPE;
  v_dia    TEXT;
  c_zona   CONSTANT TEXT := 'America/Tijuana';
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'operario', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para fijar la fecha de entrega' USING ERRCODE = '42501';
  END IF;
  IF p_fecha IS NULL THEN
    RAISE EXCEPTION 'Elige la fecha de entrega';
  END IF;
  IF (p_fecha AT TIME ZONE c_zona)::DATE < (now() AT TIME ZONE c_zona)::DATE THEN
    RAISE EXCEPTION 'La fecha de entrega ya pasó. Elige hoy o una fecha posterior';
  END IF;

  -- Bloqueado: si Tienda la pone al mismo tiempo, gana la primera y la otra se entera.
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya no existe';
  END IF;
  IF v_pedido.fecha_compromiso IS NOT NULL THEN
    RAISE EXCEPTION 'Este pedido ya tiene fecha de entrega';
  END IF;
  IF NOT pedido_espera_fecha(p_pedido_id) THEN
    RAISE EXCEPTION 'Este pedido ya no está esperando fecha';
  END IF;

  -- trg_pedidos_completo lo pasa a “Por empezar” y trg_pedidos_notificar avisa al taller.
  UPDATE pedidos SET fecha_compromiso = p_fecha WHERE id = p_pedido_id;
  v_dia := to_char(p_fecha AT TIME ZONE c_zona, 'DD/MM/YYYY');
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (p_pedido_id, auth.uid(), 'edicion_produccion', 'El taller fijó la fecha de entrega: ' || v_dia || '.',
          jsonb_build_object('fecha_compromiso', NULL),
          jsonb_build_object('fecha_compromiso', p_fecha));
  PERFORM notificar(ARRAY['tienda', 'admin'], 'fecha_fijada', v_pedido.folio || ': entrega el ' || v_dia,
                    'El taller fijó la fecha. Avisa al cliente.', '/pedidos/' || p_pedido_id);
END;
$$;

-- Una sola vez por pedido. Al final de la transacción: a medio guardar, un producto puede parecer completo.
CREATE FUNCTION public.avisar_esperando_fecha()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido RECORD;
BEGIN
  FOR v_pedido IN
    SELECT pe.id, pe.folio, pe.prioridad FROM pedidos pe
     WHERE (CASE TG_TABLE_NAME
              WHEN 'clientes' THEN pe.cliente_id = (to_jsonb(NEW)->>'id')::UUID
              WHEN 'pedidos'  THEN pe.id = (to_jsonb(NEW)->>'id')::UUID
              ELSE pe.id = (to_jsonb(NEW)->>'pedido_id')::UUID END)
       AND pe.estado_general = 'en_preparacion' AND pe.fecha_compromiso IS NULL AND pe.eliminado_en IS NULL
       AND pedido_espera_fecha(pe.id)
       AND NOT EXISTS (SELECT 1 FROM notificaciones
                        WHERE tipo = 'esperando_fecha' AND enlace = '/pedidos?fecha=' || pe.id)
  LOOP
    PERFORM notificar(ARRAY['operario', 'admin'], 'esperando_fecha',
                      v_pedido.folio || CASE WHEN v_pedido.prioridad = 'urgente' THEN ': urgente, esperando fecha'
                                             ELSE ': esperando fecha' END,
                      (SELECT string_agg(cantidad_total_piezas || ' × ' || tipo_producto, ', ' ORDER BY creado_en, id)
                         FROM partidas_pedido WHERE pedido_id = v_pedido.id AND eliminado_en IS NULL)
                        || '. Ya está completo: solo falta la fecha de entrega.',
                      '/pedidos?fecha=' || v_pedido.id);
  END LOOP;
  RETURN NULL;
END;
$$;
-- Los mismos cambios que hacen revisar si un pedido está completo (029).
CREATE CONSTRAINT TRIGGER trg_partidas_esperando_fecha
  AFTER INSERT OR UPDATE OF estado_arte, estado_piezas, nombres_esperados, eliminado_en ON public.partidas_pedido
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.avisar_esperando_fecha();
CREATE CONSTRAINT TRIGGER trg_financiero_esperando_fecha
  AFTER INSERT OR UPDATE ON public.pedidos_financiero
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.avisar_esperando_fecha();
CREATE CONSTRAINT TRIGGER trg_clientes_esperando_fecha
  AFTER UPDATE OF credito_autorizado ON public.clientes
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.credito_autorizado IS DISTINCT FROM NEW.credito_autorizado)
  EXECUTE FUNCTION public.avisar_esperando_fecha();
CREATE CONSTRAINT TRIGGER trg_pedidos_esperando_fecha
  AFTER UPDATE ON public.pedidos
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.estado_general IS DISTINCT FROM NEW.estado_general AND NEW.estado_general = 'en_preparacion'
                     AND NEW.fecha_compromiso IS NULL)
  EXECUTE FUNCTION public.avisar_esperando_fecha();

-- -----------------------------------------------------------------------------
-- B. Pruebas de ponchado
-- -----------------------------------------------------------------------------
-- Igual que `archivoListo` en la app.
CREATE OR REPLACE FUNCTION public.diseno_con_archivo(p_diseno_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM versiones_diseno v JOIN disenos_boveda d ON d.id = v.diseno_id
                  WHERE v.diseno_id = p_diseno_id AND v.es_vigente AND v.archivo_produccion_path IS NOT NULL
                    AND v.estado_ponchador NOT IN ('recibido_por_revisar', 'esperando_cliente')
                    AND v.eliminado_en IS NULL AND d.eliminado_en IS NULL);
$$;

-- El mismo de 022, ahora también cuando se aprueba la prueba.
DROP TRIGGER trg_versiones_arte_listo ON public.versiones_diseno;
CREATE TRIGGER trg_versiones_arte_listo
  AFTER INSERT OR UPDATE OF es_vigente, archivo_produccion_path, eliminado_en, estado_ponchador ON public.versiones_diseno
  FOR EACH ROW WHEN (NEW.es_vigente AND NEW.archivo_produccion_path IS NOT NULL AND NEW.eliminado_en IS NULL)
  EXECUTE FUNCTION public.arte_listo_desde_version();

-- Igual que en 031; solo cambia lo que se anota: ahora puede faltar la prueba y no el archivo.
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

  -- Si con esto queda completo, trg_partidas_pedido_completo lo pasa al taller.
  PERFORM set_config('taller.arte', p_partida_id::TEXT, true);
  UPDATE partidas_pedido SET estado_arte = v_nuevo WHERE id = p_partida_id;
  PERFORM set_config('taller.arte', '', true);
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_partida.pedido_id, auth.uid(), 'cambio_estado',
          'Diseño de ' || v_partida.tipo_producto || CASE v_nuevo
            WHEN 'listo' THEN ': listo, ya tiene su archivo.'
            WHEN 'por_revisar' THEN ': pendiente, falta su archivo o aprobar su prueba.'
            ELSE ': falta el diseño.' END,
          jsonb_build_object('partida_id', p_partida_id, 'estado_arte', v_partida.estado_arte),
          jsonb_build_object('partida_id', p_partida_id, 'estado_arte', v_nuevo));
END;
$$;

-- La vigente, con su diseño bloqueado: nadie la cambia ni sube otra mientras se decide.
CREATE FUNCTION public.version_en_prueba(p_version_id UUID)
RETURNS public.versiones_diseno LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_version versiones_diseno%ROWTYPE;
BEGIN
  PERFORM 1 FROM disenos_boveda
    WHERE id = (SELECT diseno_id FROM versiones_diseno WHERE id = p_version_id) AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este diseño ya no existe';
  END IF;
  SELECT * INTO v_version FROM versiones_diseno WHERE id = p_version_id FOR UPDATE;
  IF NOT v_version.es_vigente OR v_version.eliminado_en IS NOT NULL THEN
    RAISE EXCEPTION 'Hay una versión más nueva de este diseño. Revisa cómo quedó';
  END IF;
  IF v_version.archivo_produccion_path IS NULL
     OR v_version.estado_ponchador NOT IN ('recibido_por_revisar', 'esperando_cliente') THEN
    RAISE EXCEPTION 'Este diseño ya no está en prueba';
  END IF;
  RETURN v_version;
END;
$$;

CREATE FUNCTION public.aprobar_prueba_ponchado(p_version_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();
  v_version versiones_diseno%ROWTYPE;
BEGIN
  IF COALESCE(v_rol NOT IN ('admin', 'operario', 'tienda'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para aprobar pruebas' USING ERRCODE = '42501';
  END IF;
  v_version := version_en_prueba(p_version_id);
  -- La prueba la aprueba quien borda; lo que se le preguntó al cliente, quien habla con él.
  IF v_rol <> 'admin'
     AND v_rol <> (CASE v_version.estado_ponchador WHEN 'esperando_cliente' THEN 'tienda' ELSE 'operario' END) THEN
    RAISE EXCEPTION 'No tienes permiso para aprobar esta prueba' USING ERRCODE = '42501';
  END IF;
  -- Con esto el diseño queda listo en sus pedidos; si alguno queda completo, se avisa al taller.
  UPDATE versiones_diseno SET estado_ponchador = 'aprobado' WHERE id = p_version_id;
END;
$$;

CREATE FUNCTION public.pedir_aprobacion_prueba(p_version_id UUID, p_nota TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_nota    TEXT := nullif(trim(p_nota), '');
  v_version versiones_diseno%ROWTYPE;
  v_nombre  TEXT;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'operario'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para pedir la aprobación del cliente' USING ERRCODE = '42501';
  END IF;
  IF length(v_nota) > 500 THEN
    RAISE EXCEPTION 'La nota es demasiado larga. Resúmela en menos de 500 letras';
  END IF;
  v_version := version_en_prueba(p_version_id);
  IF v_version.estado_ponchador = 'esperando_cliente' THEN
    RAISE EXCEPTION 'Ya se pidió la aprobación del cliente';
  END IF;
  UPDATE versiones_diseno SET estado_ponchador = 'esperando_cliente' WHERE id = p_version_id;
  SELECT nombre_diseno INTO v_nombre FROM disenos_boveda WHERE id = v_version.diseno_id;
  PERFORM notificar(ARRAY['tienda', 'admin'], 'prueba_ponchado', 'Falta que el cliente apruebe: ' || v_nombre,
                    concat_ws(E'\n', 'El taller ya hizo la prueba. Enséñasela al cliente y marca “Cliente aprobó ponchado”.', v_nota),
                    '/boveda?ver=ponchado&diseno=' || v_version.diseno_id);
END;
$$;

-- Igual que en 030, más qué le falta a cada uno. Cambia lo que devuelve: hay que volver a crearla.
DROP FUNCTION public.disenos_por_ponchar();
CREATE FUNCTION public.disenos_por_ponchar()
RETURNS TABLE (diseno_id UUID, urgente BOOLEAN, falta TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.diseno_id, bool_or(pe.prioridad = 'urgente'),
         COALESCE((SELECT CASE v.estado_ponchador WHEN 'esperando_cliente' THEN 'cliente' ELSE 'prueba' END
                     FROM versiones_diseno v
                    WHERE v.diseno_id = u.diseno_id AND v.es_vigente AND v.eliminado_en IS NULL
                      AND v.archivo_produccion_path IS NOT NULL), 'archivo')
    FROM ubicaciones_partida u
    JOIN partidas_pedido pa ON pa.id = u.partida_id
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE usuario_activo()
     AND u.tipo = 'diseno' AND u.diseno_id IS NOT NULL
     AND pa.eliminado_en IS NULL AND pe.eliminado_en IS NULL
     AND pe.estado_general IN ('en_preparacion', 'listo_para_producir', 'en_produccion')
     -- Un “listo” puesto a mano, o ya terminado, no espera archivo.
     AND pa.estado_arte <> 'listo' AND pa.estado_produccion <> 'terminado'
     AND NOT diseno_con_archivo(u.diseno_id)
   GROUP BY u.diseno_id
   -- Los urgentes y, entre iguales, el del pedido más antiguo.
   ORDER BY 2 DESC, min(pe.creado_en), 1;
$$;

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION
  public.pedido_espera_fecha(UUID), public.avisar_esperando_fecha(), public.version_en_prueba(UUID)
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.pedidos_esperando_fecha(), public.fijar_fecha_taller(UUID, TIMESTAMPTZ), public.disenos_por_ponchar(),
  public.aprobar_prueba_ponchado(UUID), public.pedir_aprobacion_prueba(UUID, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.pedidos_esperando_fecha(), public.fijar_fecha_taller(UUID, TIMESTAMPTZ), public.disenos_por_ponchar(),
  public.aprobar_prueba_ponchado(UUID), public.pedir_aprobacion_prueba(UUID, TEXT)
TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
