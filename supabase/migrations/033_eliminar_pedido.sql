-- =============================================================================
-- 033 · Tienda elimina pedidos cancelados sin abonos
-- =============================================================================
-- Antes solo el administrador. Si el cliente dejó dinero, sigue siendo decisión suya: eliminar el
-- pedido esconde el pago. Es borrado lógico: nada sale de la base.
-- Va por función y no por política: Tienda no puede leer lo eliminado, y por eso tampoco marcarlo.
BEGIN;

CREATE FUNCTION public.eliminar_pedido(p_pedido_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol    TEXT := rol_actual();
  v_pedido pedidos%ROWTYPE;
BEGIN
  IF v_rol IS NULL OR v_rol NOT IN ('admin', 'tienda') THEN
    RAISE EXCEPTION 'No tienes permiso para eliminar pedidos';
  END IF;
  -- FOR UPDATE: un abono que se registre a la vez espera a que esto termine.
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya no existe';
  END IF;
  IF v_rol = 'tienda' THEN
    IF v_pedido.estado_general <> 'cancelado' THEN
      RAISE EXCEPTION 'Primero cancela el pedido';
    END IF;
    IF EXISTS (SELECT 1 FROM pagos_pedido WHERE pedido_id = p_pedido_id) THEN
      RAISE EXCEPTION 'Este pedido tiene abonos. Solo un administrador puede eliminarlo';
    END IF;
  END IF;

  UPDATE pedidos SET eliminado_en = now() WHERE id = p_pedido_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje)
  VALUES (p_pedido_id, auth.uid(), 'cambio_estado', 'Pedido eliminado.');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.eliminar_pedido(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_pedido(UUID) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
