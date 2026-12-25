-- =============================================================================
-- 007_control_de_piso.sql — Hito 2C
--   1. Regla 4.7: nada se marca terminado sin verificar la primera pieza.
--   2. Regla 4.6: ficha para el ponchador externo y desde cuándo se espera.
--   3. Lista de nombres por producto, con versión de la orden y bitácora.
--   4. Correos de las cuentas para el panel de usuarios (solo admin).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Primera pieza
-- -----------------------------------------------------------------------------
-- Solo revisa el momento de terminar: lo ya terminado antes de esta regla se
-- puede seguir usando.
CREATE FUNCTION public.exigir_primera_pieza()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.estado_produccion = 'terminado' AND NOT NEW.primera_pieza_verificada
     AND (TG_OP = 'INSERT' OR OLD.estado_produccion <> 'terminado' OR OLD.primera_pieza_verificada) THEN
    RAISE EXCEPTION 'Marca “Primera pieza verificada” antes de terminar';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_candado_primera_pieza
  BEFORE INSERT OR UPDATE ON public.partidas_pedido
  FOR EACH ROW EXECUTE FUNCTION public.exigir_primera_pieza();

-- -----------------------------------------------------------------------------
-- 2. Ponchador externo
-- -----------------------------------------------------------------------------
/*
  La espera vive en una versión sin archivo con estado "enviado". Volver a copiar
  la ficha no reinicia los días mientras algún producto siga esperando ese diseño.
*/
CREATE FUNCTION public.enviar_a_ponchador(p_ubicacion_id UUID, p_tela TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido    pedidos%ROWTYPE;
  v_partida   partidas_pedido%ROWTYPE;
  v_ubicacion ubicaciones_partida%ROWTYPE;
  v_nombre    TEXT;
  v_version   versiones_diseno%ROWTYPE;
  v_reenvio   BOOLEAN := false;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'Solo el encargado de taller o un administrador puede enviar al ponchador'
      USING ERRCODE = '42501';
  END IF;

  SELECT pe.* INTO v_pedido FROM pedidos pe
   WHERE pe.id = (SELECT pa.pedido_id FROM partidas_pedido pa
                    JOIN ubicaciones_partida u ON u.partida_id = pa.id WHERE u.id = p_ubicacion_id)
     AND pe.eliminado_en IS NULL FOR UPDATE;
  SELECT * INTO v_ubicacion FROM ubicaciones_partida WHERE id = p_ubicacion_id;
  SELECT * INTO v_partida FROM partidas_pedido
   WHERE id = v_ubicacion.partida_id AND eliminado_en IS NULL FOR UPDATE;
  IF v_pedido.id IS NULL OR v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Este producto ya no existe';
  END IF;
  IF v_pedido.estado_general IN ('entregado', 'cancelado') THEN
    RAISE EXCEPTION 'El pedido ya está cerrado';
  END IF;
  IF v_partida.servicio <> 'bordado' THEN
    RAISE EXCEPTION 'Solo los bordados se envían al ponchador';
  END IF;
  IF v_partida.estado_arte = 'listo' THEN
    RAISE EXCEPTION 'El arte de este producto ya está listo';
  END IF;
  IF trim(COALESCE(p_tela, '')) = '' THEN
    RAISE EXCEPTION 'Escribe la tela: el ponchador la necesita';
  END IF;

  -- Mismo bloqueo que marcar_version_vigente: serializa los números de versión.
  SELECT nombre_diseno INTO v_nombre FROM disenos_boveda
   WHERE id = v_ubicacion.diseno_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Asigna primero el diseño de esta ubicación';
  END IF;
  IF EXISTS (SELECT 1 FROM versiones_diseno
              WHERE diseno_id = v_ubicacion.diseno_id AND es_vigente AND archivo_produccion_path IS NOT NULL) THEN
    RAISE EXCEPTION 'Este diseño ya tiene archivo de producción vigente';
  END IF;

  SELECT * INTO v_version FROM versiones_diseno
   WHERE diseno_id = v_ubicacion.diseno_id AND archivo_produccion_path IS NULL
     AND estado_ponchador IN ('por_enviar', 'enviado')
   ORDER BY (estado_ponchador = 'enviado') DESC, numero_version DESC LIMIT 1;

  IF v_version.id IS NULL THEN
    INSERT INTO versiones_diseno (diseno_id, numero_version, es_vigente, estado_ponchador, fecha_envio_ponchador, subido_por)
    SELECT v_ubicacion.diseno_id, COALESCE(max(numero_version), 0) + 1, false, 'enviado', now(), auth.uid()
      FROM versiones_diseno WHERE diseno_id = v_ubicacion.diseno_id
    RETURNING * INTO v_version;
  ELSE
    v_reenvio := v_version.estado_ponchador = 'enviado' AND v_version.fecha_envio_ponchador IS NOT NULL
      AND EXISTS (SELECT 1 FROM ubicaciones_partida u
                    JOIN partidas_pedido pa ON pa.id = u.partida_id AND pa.eliminado_en IS NULL
                    JOIN pedidos pe ON pe.id = pa.pedido_id AND pe.eliminado_en IS NULL
                   WHERE u.diseno_id = v_ubicacion.diseno_id AND pa.estado_arte = 'en_ponchador'
                     AND pe.estado_general NOT IN ('entregado', 'cancelado'));
    IF NOT v_reenvio THEN
      UPDATE versiones_diseno SET estado_ponchador = 'enviado', fecha_envio_ponchador = now()
       WHERE id = v_version.id RETURNING * INTO v_version;
    END IF;
  END IF;

  UPDATE partidas_pedido SET estado_arte = 'en_ponchador'
   WHERE id = v_partida.id AND estado_arte <> 'en_ponchador';

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'cambio_estado',
          CASE WHEN v_reenvio THEN 'Se volvió a generar la ficha para el ponchador: ' ELSE 'Se envió al ponchador: ' END
            || v_partida.tipo_producto || ', ' || v_ubicacion.ubicacion || ', diseño “' || v_nombre
            || '”. Tela: ' || trim(p_tela) || '.',
          jsonb_build_object('estado_arte', v_partida.estado_arte),
          jsonb_build_object('estado_arte', 'en_ponchador', 'partida_id', v_partida.id,
                             'ubicacion_id', p_ubicacion_id, 'version_diseno_id', v_version.id));

  RETURN jsonb_build_object('fecha', v_version.fecha_envio_ponchador, 'reenvio', v_reenvio);
END;
$$;

-- Al subir el archivo ya no se espera al ponchador.
CREATE FUNCTION public.cerrar_espera_ponchador()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE versiones_diseno SET estado_ponchador = 'recibido_por_revisar'
   WHERE diseno_id = NEW.diseno_id AND id <> NEW.id
     AND estado_ponchador IN ('por_enviar', 'enviado') AND archivo_produccion_path IS NULL;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_versiones_cerrar_espera
  AFTER INSERT ON public.versiones_diseno
  FOR EACH ROW WHEN (NEW.archivo_produccion_path IS NOT NULL)
  EXECUTE FUNCTION public.cerrar_espera_ponchador();

-- -----------------------------------------------------------------------------
-- 3. Lista de nombres: [{"texto": "...", "talla": "M" | null, "color": "..." | null}]
-- -----------------------------------------------------------------------------
/*
  p_antes: la lista que el usuario tenía en pantalla (NULL si no había).
  p_lista: la lista completa; vacía la quita.
*/
CREATE FUNCTION public.guardar_lista_nombres(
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
                                      'color', nullif(trim(n->>'color'), '')) ORDER BY i)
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

-- -----------------------------------------------------------------------------
-- 4. Correos de las cuentas
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.correos_usuarios()
RETURNS TABLE (id UUID, correo TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF rol_actual() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Solo un administrador puede ver los correos' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT u.id, u.email::TEXT FROM auth.users u JOIN perfiles_usuarios p ON p.id = u.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.exigir_primera_pieza(), public.cerrar_espera_ponchador()
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.enviar_a_ponchador(UUID, TEXT), public.guardar_lista_nombres(UUID, JSONB, JSONB, UUID[]),
  public.correos_usuarios()
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.enviar_a_ponchador(UUID, TEXT), public.guardar_lista_nombres(UUID, JSONB, JSONB, UUID[]),
  public.correos_usuarios()
TO authenticated, service_role;

COMMIT;

-- La API de Supabase debe conocer las funciones nuevas de inmediato.
NOTIFY pgrst, 'reload schema';
