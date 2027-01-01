-- =============================================================================
-- 037 · “Por preparar” en Taller
--
--   A. La fecha de entrega ya se puede poner cuando lo único que falta es el archivo del diseño o su
--      prueba. Sigue bloqueada si falta anticipo, piezas, nombres o asignar un diseño.
--   B. Taller ve lo que puede ir adelantando: archivo, prueba y fecha. Ni cliente, ni dinero, ni bitácora.
--   C. Lo que ya tiene fecha cuenta en la carga del día, aunque todavía no llegue al taller.
--   D. Un aviso por pedido cuando espera archivo o prueba.
--
-- No cambia quién empieza un trabajo: `pedido_en_taller` y `exigir_pedido_en_taller` siguen igual.
-- =============================================================================
BEGIN;

ALTER TABLE public.notificaciones DROP CONSTRAINT notificaciones_tipo_check;
ALTER TABLE public.notificaciones ADD CONSTRAINT notificaciones_tipo_check
  CHECK (tipo IN ('pendiente_por', 'pedido_listo', 'pedido_nuevo', 'revision', 'tag_nuevo',
                  'esperando_fecha', 'fecha_fijada', 'prueba_ponchado', 'ponchado_pendiente'));

-- -----------------------------------------------------------------------------
-- A. Qué impide poner la fecha
-- -----------------------------------------------------------------------------
-- Igual que `faltasParaFecha` en src/lib/completo.ts: todo lo de `faltas_pedido` menos el archivo.
-- Un producto “En ponchador” puede tener además una ubicación sin diseño asignado: eso sí la bloquea.
CREATE FUNCTION public.faltas_para_fecha(p_pedido_id UUID)
RETURNS TEXT[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT array_remove(f.faltas, 'el archivo del diseño')
         || CASE WHEN NOT 'el diseño' = ANY (f.faltas)
                  AND EXISTS (SELECT 1 FROM partidas_pedido pa JOIN ubicaciones_partida u ON u.partida_id = pa.id
                               WHERE pa.pedido_id = p_pedido_id AND pa.eliminado_en IS NULL AND pa.estado_arte <> 'listo'
                                 AND u.tipo = 'diseno' AND u.diseno_id IS NULL)
                 THEN ARRAY['el diseño'] ELSE '{}'::TEXT[] END
    FROM (SELECT faltas_pedido(p_pedido_id) AS faltas) f;
$$;

-- Igual que en 029; solo cambia qué impide la fecha.
CREATE OR REPLACE FUNCTION public.decidir_pedido_completo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_faltas  TEXT[];
  v_impiden TEXT[];
BEGIN
  -- Lo que el taller ya empezó, lo cerrado y lo cancelado siguen sus propias reglas.
  IF NEW.estado_general = 'cancelado'
     OR (OLD.estado_general NOT IN ('cotizacion', 'en_preparacion', 'listo_para_producir', 'cancelado')) THEN
    RETURN NEW;
  END IF;
  v_faltas := faltas_pedido(NEW.id);

  IF NEW.fecha_compromiso IS NOT NULL AND NEW.fecha_compromiso IS DISTINCT FROM OLD.fecha_compromiso THEN
    v_impiden := faltas_para_fecha(NEW.id);
    IF v_impiden <> '{}' THEN
      RAISE EXCEPTION 'Todavía no se puede poner la fecha de entrega. Falta: %', array_to_string(v_impiden, ', ');
    END IF;
  END IF;

  IF NEW.estado_general IN ('en_preparacion', 'listo_para_producir') THEN
    NEW.estado_general := CASE WHEN v_faltas = '{}' AND NEW.fecha_compromiso IS NOT NULL
                               THEN 'listo_para_producir' ELSE 'en_preparacion' END;
  ELSIF NEW.estado_general <> 'cotizacion' AND OLD.estado_general <> 'listo_para_producir' THEN
    RAISE EXCEPTION 'Este pedido todavía no pasa al taller. Falta: %',
      array_to_string(v_faltas || CASE WHEN NEW.fecha_compromiso IS NULL THEN ARRAY['la fecha de entrega'] ELSE '{}'::TEXT[] END, ', ');
  END IF;
  RETURN NEW;
END;
$$;

-- Igual que en 036; ahora también con el archivo o su prueba pendientes.
CREATE OR REPLACE FUNCTION public.fijar_fecha_taller(p_pedido_id UUID, p_fecha TIMESTAMPTZ)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido  pedidos%ROWTYPE;
  v_impiden TEXT[];
  v_dia     TEXT;
  c_zona    CONSTANT TEXT := 'America/Tijuana';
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
  IF v_pedido.estado_general <> 'en_preparacion' THEN
    RAISE EXCEPTION 'Este pedido ya no está por preparar';
  END IF;
  v_impiden := faltas_para_fecha(p_pedido_id);
  IF v_impiden <> '{}' THEN
    RAISE EXCEPTION 'Todavía no se puede poner la fecha de entrega. Falta: %', array_to_string(v_impiden, ', ');
  END IF;

  -- Si ya no falta nada, trg_pedidos_completo lo pasa a “Por empezar” y trg_pedidos_notificar avisa al taller.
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

-- -----------------------------------------------------------------------------
-- B. Por preparar
-- -----------------------------------------------------------------------------
-- En qué va cada diseño del pedido. Igual que `FaseArchivo` en la app. Un producto con el diseño
-- marcado “Listo” a mano ya no espera su archivo.
CREATE FUNCTION public.fases_de_pedido(p_pedido_id UUID)
RETURNS TABLE (diseno_id UUID, fase TEXT, orden TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.diseno_id,
         CASE WHEN bool_and(pa.estado_arte = 'listo') OR diseno_con_archivo(u.diseno_id) THEN 'listo'
              ELSE COALESCE((SELECT CASE v.estado_ponchador WHEN 'esperando_cliente' THEN 'esperando_cliente' ELSE 'por_probar' END
                               FROM versiones_diseno v
                              WHERE v.diseno_id = u.diseno_id AND v.es_vigente AND v.eliminado_en IS NULL
                                AND v.archivo_produccion_path IS NOT NULL), 'sin_archivo') END,
         min(pa.creado_en)
    FROM partidas_pedido pa JOIN ubicaciones_partida u ON u.partida_id = pa.id
   WHERE pa.pedido_id = p_pedido_id AND pa.eliminado_en IS NULL AND u.tipo = 'diseno' AND u.diseno_id IS NOT NULL
   GROUP BY u.diseno_id;
$$;

-- Lo más atrasado de sus diseños: 'sin_archivo', 'por_probar' o 'esperando_cliente'. NULL: nada por hacer.
CREATE FUNCTION public.ponchado_de_pedido(p_pedido_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN bool_or(fase = 'sin_archivo') THEN 'sin_archivo'
              WHEN bool_or(fase = 'por_probar') THEN 'por_probar'
              WHEN bool_or(fase = 'esperando_cliente') THEN 'esperando_cliente'
              -- Puesto a mano como pendiente.
              WHEN EXISTS (SELECT 1 FROM partidas_pedido WHERE pedido_id = p_pedido_id AND eliminado_en IS NULL
                              AND estado_arte NOT IN ('pendiente', 'listo')) THEN 'sin_archivo' END
    FROM fases_de_pedido(p_pedido_id);
$$;

DROP FUNCTION public.pedidos_esperando_fecha();

-- Solo lo que le toca a Taller: lo que únicamente espera a Tienda no sale.
CREATE FUNCTION public.pedidos_por_preparar()
RETURNS TABLE (id UUID, folio TEXT, prioridad TEXT, fecha_compromiso TIMESTAMPTZ,
               productos JSONB, disenos JSONB, faltas_tienda TEXT[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pe.id, pe.folio, pe.prioridad, pe.fecha_compromiso,
         (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'tipo_producto', pa.tipo_producto, 'marca', pa.marca, 'modelo', pa.modelo,
                   'servicio', pa.servicio, 'cantidad_total_piezas', pa.cantidad_total_piezas)
                 ORDER BY pa.creado_en, pa.id), '[]')
            FROM partidas_pedido pa WHERE pa.pedido_id = pe.id AND pa.eliminado_en IS NULL),
         -- Los mismos que ya ve en la Bóveda.
         (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'id', d.id, 'nombre', d.nombre_diseno, 'imagen', COALESCE(v.vista_previa_path, d.imagen_referencia_path),
                   'fase', f.fase, 'version_vigente_id', v.id)
                 ORDER BY f.orden, d.nombre_diseno, d.id), '[]')
            FROM fases_de_pedido(pe.id) f
            JOIN disenos_boveda d ON d.id = f.diseno_id AND d.eliminado_en IS NULL
            LEFT JOIN versiones_diseno v ON v.diseno_id = d.id AND v.es_vigente AND v.eliminado_en IS NULL
           WHERE rol_actual() <> 'operario' OR d.id IN (SELECT o.diseno_id FROM disenos_para_operario() o)),
         (SELECT COALESCE(array_agg(CASE x.falta WHEN 'el anticipo' THEN 'anticipo'
                                                 WHEN 'al menos un producto' THEN 'productos'
                                                 WHEN 'el diseño' THEN 'diseno'
                                                 WHEN 'las piezas' THEN 'piezas'
                                                 WHEN 'la lista de nombres' THEN 'nombres' END ORDER BY x.n), '{}')
            FROM unnest(t.faltas) WITH ORDINALITY x(falta, n))
    FROM pedidos pe
    CROSS JOIN LATERAL (SELECT faltas_para_fecha(pe.id) AS faltas) t
   WHERE rol_actual() IN ('admin', 'operario', 'encargado_taller')
     AND pe.estado_general = 'en_preparacion' AND pe.eliminado_en IS NULL
     AND (ponchado_de_pedido(pe.id) IS NOT NULL OR (pe.fecha_compromiso IS NULL AND t.faltas = '{}'))
   ORDER BY (pe.prioridad = 'urgente') DESC, pe.fecha_compromiso NULLS LAST, pe.creado_en, pe.id;
$$;

-- -----------------------------------------------------------------------------
-- C. Carga por día
-- -----------------------------------------------------------------------------
-- Taller no lee los pedidos por completar. Aquí van todos los que ya tienen fecha, también los que
-- solo esperan a Tienda, y por eso sin decir cuáles son.
CREATE FUNCTION public.carga_por_preparar()
RETURNS TABLE (fecha_compromiso TIMESTAMPTZ, piezas INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pe.fecha_compromiso,
         COALESCE((SELECT sum(pa.cantidad_total_piezas) FROM partidas_pedido pa
                    WHERE pa.pedido_id = pe.id AND pa.eliminado_en IS NULL), 0)::INTEGER
    FROM pedidos pe
   WHERE rol_actual() IN ('admin', 'operario', 'encargado_taller')
     AND pe.estado_general = 'en_preparacion' AND pe.eliminado_en IS NULL AND pe.fecha_compromiso IS NOT NULL
   ORDER BY 1;
$$;

-- -----------------------------------------------------------------------------
-- D. Aviso de ponchado pendiente
-- -----------------------------------------------------------------------------
-- Una sola vez por pedido. Al final de la transacción, como el de la fecha: a medio guardar todavía
-- no se sabe qué le falta.
CREATE FUNCTION public.avisar_ponchado_pendiente()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido RECORD;
  v_fase   TEXT;
  v_enlace TEXT;
BEGIN
  SELECT pe.id, pe.folio, pe.prioridad INTO v_pedido FROM pedidos pe
   WHERE pe.id = (CASE TG_TABLE_NAME
                    WHEN 'pedidos' THEN (to_jsonb(NEW)->>'id')::UUID
                    WHEN 'partidas_pedido' THEN (to_jsonb(NEW)->>'pedido_id')::UUID
                    ELSE (SELECT pa.pedido_id FROM partidas_pedido pa WHERE pa.id = (to_jsonb(NEW)->>'partida_id')::UUID) END)
     AND pe.estado_general = 'en_preparacion' AND pe.eliminado_en IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_enlace := '/pedidos?preparar=' || v_pedido.id;
  IF EXISTS (SELECT 1 FROM notificaciones WHERE tipo = 'ponchado_pendiente' AND enlace = v_enlace) THEN RETURN NULL; END IF;
  v_fase := ponchado_de_pedido(v_pedido.id);
  IF v_fase IS NULL THEN RETURN NULL; END IF;

  PERFORM notificar(ARRAY['operario', 'admin'], 'ponchado_pendiente',
                    v_pedido.folio || CASE WHEN v_pedido.prioridad = 'urgente' THEN ': urgente, ' ELSE ': ' END
                      || CASE v_fase WHEN 'sin_archivo' THEN
                                       CASE WHEN EXISTS (SELECT 1 FROM partidas_pedido WHERE pedido_id = v_pedido.id AND eliminado_en IS NULL
                                                            AND estado_arte <> 'listo' AND servicio <> 'bordado')
                                            THEN 'falta archivo de producción' ELSE 'falta ponchado' END
                                     WHEN 'por_probar' THEN 'falta aprobar la prueba'
                                     ELSE 'falta que el cliente apruebe la prueba' END,
                    (SELECT string_agg(cantidad_total_piezas || ' × ' || tipo_producto, ', ' ORDER BY creado_en, id)
                       FROM partidas_pedido WHERE pedido_id = v_pedido.id AND eliminado_en IS NULL)
                      || '. Está en “Por preparar”.',
                    v_enlace);
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER trg_pedidos_ponchado_pendiente
  AFTER UPDATE ON public.pedidos
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.estado_general IS DISTINCT FROM NEW.estado_general AND NEW.estado_general = 'en_preparacion')
  EXECUTE FUNCTION public.avisar_ponchado_pendiente();
CREATE CONSTRAINT TRIGGER trg_partidas_ponchado_pendiente
  AFTER INSERT OR UPDATE OF estado_arte ON public.partidas_pedido
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.estado_arte <> 'listo' AND NEW.eliminado_en IS NULL)
  EXECUTE FUNCTION public.avisar_ponchado_pendiente();
-- Con otra ubicación todavía sin diseño, el producto no cambia de estado, pero este ya se puede ponchar.
CREATE CONSTRAINT TRIGGER trg_ubicaciones_ponchado_pendiente
  AFTER INSERT OR UPDATE OF diseno_id, tipo ON public.ubicaciones_partida
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.tipo = 'diseno' AND NEW.diseno_id IS NOT NULL)
  EXECUTE FUNCTION public.avisar_ponchado_pendiente();

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION
  public.faltas_para_fecha(UUID), public.fases_de_pedido(UUID), public.ponchado_de_pedido(UUID), public.avisar_ponchado_pendiente()
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.pedidos_por_preparar(), public.carga_por_preparar() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pedidos_por_preparar(), public.carga_por_preparar() TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
