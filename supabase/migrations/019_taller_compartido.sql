-- =============================================================================
-- 019 · El pedido entra completo al taller y cada quien toma el suyo
--
--   1. Todo operario ve y trabaja todos los pedidos del taller, con todos sus
--      productos. Ya no depende de que alguien le asigne uno por uno.
--   2. participantes_pedido: quién trabaja o trabajó en cada pedido, uno o varios.
--   3. Un pedido puede entrar al taller sin fecha de entrega y anotarse después.
--
-- El operario sigue sin leer clientes, precios, pagos, entregas, solicitudes ni bitácora.
-- partidas_pedido.operario_asignado_id se conserva como historial: la app ya no la usa.
-- =============================================================================
BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Qué ve y qué puede cambiar el operario
-- -----------------------------------------------------------------------------
-- Con trabajo pendiente en el taller. Igual que ESTADOS_OPERATIVOS en src/lib/cola.ts.
CREATE FUNCTION public.pedido_en_taller(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos
                  WHERE id = p_pedido_id AND eliminado_en IS NULL
                    AND estado_general IN ('en_preparacion', 'listo_para_producir', 'en_produccion',
                                           'control_calidad', 'listo_entrega'));
$$;

-- Base de todo el acceso del operario (políticas, archivos y nombre del cliente).
-- Los entregados se consultan; las cotizaciones y los cancelados no son del taller.
CREATE OR REPLACE FUNCTION public.mis_partidas_operario()
RETURNS TABLE (partida_id UUID, pedido_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pa.id, pa.pedido_id
    FROM partidas_pedido pa
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.eliminado_en IS NULL
     AND pe.eliminado_en IS NULL
     AND pe.estado_general NOT IN ('cotizacion', 'cancelado')
     AND rol_actual() = 'operario';
$$;

ALTER POLICY partidas_select ON public.partidas_pedido
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario'
             AND id IN (SELECT m.partida_id FROM mis_partidas_operario() m)));

-- Las columnas permitidas las sigue limitando trg_seguridad_partidas.
ALTER POLICY partidas_update_operario ON public.partidas_pedido
  USING ((SELECT rol_actual()) = 'operario' AND eliminado_en IS NULL AND pedido_en_taller(pedido_id))
  WITH CHECK ((SELECT rol_actual()) = 'operario' AND eliminado_en IS NULL AND pedido_en_taller(pedido_id));

-- Igual que en 004, sin exigir que la partida esté asignada.
CREATE OR REPLACE FUNCTION public.reportar_problema_partida(p_partida_id UUID, p_motivo TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol       TEXT := rol_actual();  -- NULL si está inactivo: no pasa ninguna condición
  v_motivo    TEXT := trim(coalesce(p_motivo, ''));
  v_pedido_id UUID;
BEGIN
  IF v_motivo = '' THEN
    RAISE EXCEPTION 'Escribe el motivo del problema';
  END IF;

  SELECT pa.pedido_id INTO v_pedido_id
    FROM partidas_pedido pa
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.id = p_partida_id
     AND pa.eliminado_en IS NULL
     AND pe.eliminado_en IS NULL
     AND (v_rol IN ('admin', 'encargado_taller')
          OR (v_rol = 'operario' AND pedido_en_taller(pe.id)))
     FOR UPDATE OF pa;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La partida no existe o no tienes permiso para reportar un problema en ella'
      USING ERRCODE = '42501';
  END IF;

  UPDATE partidas_pedido SET estado_produccion = 'pausado_con_problema' WHERE id = p_partida_id;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (v_pedido_id, auth.uid(), 'alerta_problema', v_motivo,
          jsonb_build_object('partida_id', p_partida_id, 'estado_produccion', 'pausado_con_problema'));
END;
$$;

-- Igual que en 017, sin exigir que la partida esté asignada.
CREATE OR REPLACE FUNCTION public.partida_para_avance(p_partida_id UUID)
RETURNS public.partidas_pedido LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();  -- NULL si está inactivo: no pasa ninguna condición
  v_partida partidas_pedido;
BEGIN
  SELECT pa.* INTO v_partida
    FROM partidas_pedido pa
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.id = p_partida_id
     AND pa.eliminado_en IS NULL
     AND pe.eliminado_en IS NULL
     AND v_rol IN ('admin', 'encargado_taller', 'operario')
     FOR UPDATE OF pa;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El trabajo no existe o no tienes permiso para cambiarlo' USING ERRCODE = '42501';
  END IF;
  IF v_partida.estado_produccion = 'terminado' THEN
    RAISE EXCEPTION 'Este trabajo ya está terminado';
  END IF;
  IF NOT pedido_en_taller(v_partida.pedido_id) THEN
    RAISE EXCEPTION 'Este pedido no está en el taller';
  END IF;
  RETURN v_partida;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Quién trabaja en cada pedido
-- -----------------------------------------------------------------------------
CREATE TABLE public.participantes_pedido (
  pedido_id   UUID NOT NULL REFERENCES public.pedidos (id) ON DELETE CASCADE,
  usuario_id  UUID NOT NULL REFERENCES public.perfiles_usuarios (id),
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (pedido_id, usuario_id)
);
CREATE INDEX idx_participantes_usuario ON public.participantes_pedido (usuario_id);

ALTER TABLE public.participantes_pedido ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.participantes_pedido FROM PUBLIC, anon, authenticated;
-- Se escribe solo por RPC: así cada entrada y salida queda en la bitácora.
GRANT SELECT ON public.participantes_pedido TO authenticated;
GRANT ALL ON public.participantes_pedido TO service_role;

CREATE POLICY participantes_select ON public.participantes_pedido FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'operario'
             AND pedido_id IN (SELECT m.pedido_id FROM mis_partidas_operario() m)));

-- El operario ve el nombre de sus compañeros, solo de quienes aparecen en un pedido del taller.
ALTER POLICY perfiles_select ON public.perfiles_usuarios
  USING (id = (SELECT auth.uid())
         OR (SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'operario'
             AND id IN (SELECT p.usuario_id FROM participantes_pedido p)));

-- Entra o sale. El operario solo por sí mismo; admin y encargado, por cualquiera del taller.
CREATE FUNCTION public.participar_en_pedido(p_pedido_id UUID, p_participa BOOLEAN, p_usuario_id UUID DEFAULT NULL)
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
  PERFORM 1 FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL
      AND estado_general NOT IN ('cotizacion', 'cancelado');
  IF NOT FOUND THEN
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

-- Quien avanza un trabajo participó en él, aunque no haya tocado el botón.
CREATE FUNCTION public.anotar_participante()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF rol_actual() = 'operario' THEN
    PERFORM participar_en_pedido(NEW.pedido_id, true);
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_partidas_anotar_participante
  AFTER UPDATE ON public.partidas_pedido
  FOR EACH ROW
  WHEN ((OLD.estado_produccion, OLD.primera_pieza_verificada, OLD.avance_taller, OLD.merma_piezas)
        IS DISTINCT FROM
        (NEW.estado_produccion, NEW.primera_pieza_verificada, NEW.avance_taller, NEW.merma_piezas))
  EXECUTE FUNCTION public.anotar_participante();

-- Lo asignado que ya se empezó. Lo que nadie ha empezado queda libre para quien lo tome.
INSERT INTO public.participantes_pedido (pedido_id, usuario_id)
SELECT DISTINCT pa.pedido_id, pa.operario_asignado_id
  FROM partidas_pedido pa JOIN pedidos pe ON pe.id = pa.pedido_id
 WHERE pa.operario_asignado_id IS NOT NULL AND pa.eliminado_en IS NULL
   AND pa.estado_produccion <> 'en_espera'
   AND pe.estado_general NOT IN ('cotizacion', 'cancelado');

-- -----------------------------------------------------------------------------
-- 3. Fecha de entrega: se puede aprobar sin ella y anotarla después
-- -----------------------------------------------------------------------------
ALTER TABLE public.pedidos DROP CONSTRAINT pedidos_fecha_compromiso_check;

-- p_antes: la que se veía en pantalla. Tienda puede anotar la que falta aunque el pedido
-- ya esté en producción; para cambiar una ya puesta usa "Solicitar cambio".
CREATE FUNCTION public.poner_fecha_entrega(p_pedido_id UUID, p_antes TIMESTAMPTZ, p_fecha TIMESTAMPTZ)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol    TEXT := rol_actual();
  v_pedido pedidos%ROWTYPE;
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

  UPDATE pedidos SET fecha_compromiso = p_fecha WHERE id = p_pedido_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (p_pedido_id, auth.uid(), 'edicion_produccion',
          'Fecha de entrega: ' || to_char(p_fecha AT TIME ZONE c_zona, 'DD/MM/YYYY') || '.'
            || CASE WHEN v_pedido.fecha_compromiso IS NULL THEN ' Estaba por definir.'
                    ELSE ' Antes: ' || to_char(v_pedido.fecha_compromiso AT TIME ZONE c_zona, 'DD/MM/YYYY') || '.' END,
          jsonb_build_object('fecha_compromiso', v_pedido.fecha_compromiso),
          jsonb_build_object('fecha_compromiso', p_fecha));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.anotar_participante() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.pedido_en_taller(UUID),
  public.participar_en_pedido(UUID, BOOLEAN, UUID),
  public.poner_fecha_entrega(UUID, TIMESTAMPTZ, TIMESTAMPTZ)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.pedido_en_taller(UUID),
  public.participar_en_pedido(UUID, BOOLEAN, UUID),
  public.poner_fecha_entrega(UUID, TIMESTAMPTZ, TIMESTAMPTZ)
TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
