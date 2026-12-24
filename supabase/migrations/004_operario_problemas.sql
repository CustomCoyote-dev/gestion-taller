-- =============================================================================
-- 004_operario_problemas.sql — Hito 1E
-- Reporte de problemas desde el Modo Taller.
--
-- bitacora_actividad sigue bloqueada para operario (sus diffs podrían incluir
-- precios). Esta RPC es su única vía de escritura: pausa la partida y deja la
-- alerta en la bitácora en la misma transacción.
-- =============================================================================

BEGIN;

CREATE FUNCTION public.reportar_problema_partida(p_partida_id UUID, p_motivo TEXT)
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
          OR (v_rol = 'operario' AND pa.operario_asignado_id = auth.uid()))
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

REVOKE EXECUTE ON FUNCTION public.reportar_problema_partida(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reportar_problema_partida(UUID, TEXT) TO authenticated, service_role;

COMMIT;

-- La API de Supabase debe conocer la función nueva de inmediato.
NOTIFY pgrst, 'reload schema';
