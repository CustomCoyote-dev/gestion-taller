-- =============================================================================
-- 030 · Qué diseños sin archivo ya espera un pedido aprobado
--
-- Taller no puede leer los pedidos por completar (029). Aquí solo sabe qué diseño
-- hace falta y si urge: ni pedido, ni cliente, ni precios.
-- =============================================================================
BEGIN;

CREATE FUNCTION public.disenos_por_ponchar()
RETURNS TABLE (diseno_id UUID, urgente BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.diseno_id, bool_or(pe.prioridad = 'urgente')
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
REVOKE EXECUTE ON FUNCTION public.disenos_por_ponchar() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.disenos_por_ponchar() TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
