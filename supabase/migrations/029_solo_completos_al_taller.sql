-- =============================================================================
-- 029 · Al taller solo llegan pedidos completos
--
--   en_preparacion       = aprobado, pero le falta algo. Tienda lo completa; el taller no lo ve.
--   listo_para_producir  = completo y con fecha de entrega. Desde aquí es del taller.
--
-- Completo: anticipo cubierto (o crédito) y, en TODOS sus productos, diseño con su archivo, al
-- menos una parte de las piezas y la lista de nombres. La fecha se pone al final, y con ella pasa.
-- Si a un pedido sin empezar le vuelve a faltar algo, regresa. Lo ya empezado no se mueve.
-- =============================================================================
BEGIN;

-- Igual que faltasDe en src/lib/completo.ts. La fecha va aparte: es lo último.
CREATE FUNCTION public.faltas_pedido(p_pedido_id UUID)
RETURNS TEXT[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT array_remove(ARRAY[
    CASE WHEN NOT EXISTS (SELECT 1 FROM pedidos pe JOIN clientes c ON c.id = pe.cliente_id
                           WHERE pe.id = p_pedido_id AND c.credito_autorizado)
          AND EXISTS (SELECT 1 FROM pedidos_financiero f
                       WHERE f.pedido_id = p_pedido_id AND f.anticipo_requerido > f.anticipo_pagado)
         THEN 'el anticipo' END,
    CASE WHEN count(*) = 0 THEN 'al menos un producto' END,
    CASE WHEN bool_or(estado_arte = 'pendiente') THEN 'el diseño' END,
    CASE WHEN bool_or(estado_arte NOT IN ('pendiente', 'listo')) THEN 'el archivo del diseño' END,
    CASE WHEN bool_or(estado_piezas NOT IN ('completo_en_taller', 'recibido_parcial')) THEN 'las piezas' END,
    CASE WHEN bool_or(nombres_esperados IS NOT NULL) THEN 'la lista de nombres' END
  ], NULL)
    FROM partidas_pedido WHERE pedido_id = p_pedido_id AND eliminado_en IS NULL;
$$;

-- -----------------------------------------------------------------------------
-- 1. El estado sale de lo que falta, no de quien lo escribe
-- -----------------------------------------------------------------------------
DROP TRIGGER trg_partidas_promover_pedido ON public.partidas_pedido;
DROP TRIGGER trg_pedidos_promover_al_preparar ON public.pedidos;
DROP FUNCTION public.promover_pedido_por_semaforo();
DROP FUNCTION public.promover_pedido_al_preparar();

CREATE FUNCTION public.decidir_pedido_completo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_faltas TEXT[];
BEGIN
  -- Lo que el taller ya empezó, lo cerrado y lo cancelado siguen sus propias reglas.
  IF NEW.estado_general = 'cancelado'
     OR (OLD.estado_general NOT IN ('cotizacion', 'en_preparacion', 'listo_para_producir', 'cancelado')) THEN
    RETURN NEW;
  END IF;
  v_faltas := faltas_pedido(NEW.id);

  IF NEW.fecha_compromiso IS NOT NULL AND NEW.fecha_compromiso IS DISTINCT FROM OLD.fecha_compromiso
     AND v_faltas <> '{}' THEN
    RAISE EXCEPTION 'La fecha de entrega se pone cuando el pedido está completo. Falta: %', array_to_string(v_faltas, ', ');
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
-- Por nombre corre después de trg_candado_estado_pedido, que revisa aprobación y anticipo.
CREATE TRIGGER trg_pedidos_completo
  BEFORE UPDATE OF estado_general, fecha_compromiso ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.decidir_pedido_completo();

CREATE FUNCTION public.revisar_pedido_completo(p_pedido_id UUID)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  -- Solo si cambia: así no se mueve la última modificación.
  UPDATE pedidos SET estado_general = CASE estado_general WHEN 'en_preparacion' THEN 'listo_para_producir' ELSE 'en_preparacion' END
   WHERE id = p_pedido_id AND eliminado_en IS NULL
     AND estado_general IN ('en_preparacion', 'listo_para_producir')
     AND (estado_general = 'listo_para_producir')
         <> (fecha_compromiso IS NOT NULL AND faltas_pedido(id) = '{}');
$$;

-- Diseño, piezas, nombres y productos agregados o quitados.
CREATE FUNCTION public.partida_revisa_pedido()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM revisar_pedido_completo(NEW.pedido_id);
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_partidas_pedido_completo
  AFTER INSERT OR UPDATE OF estado_arte, estado_piezas, nombres_esperados, eliminado_en ON public.partidas_pedido
  FOR EACH ROW EXECUTE FUNCTION public.partida_revisa_pedido();
-- Abonos y anticipo pedido.
CREATE TRIGGER trg_financiero_pedido_completo
  AFTER INSERT OR UPDATE ON public.pedidos_financiero
  FOR EACH ROW EXECUTE FUNCTION public.partida_revisa_pedido();

CREATE FUNCTION public.credito_revisa_pedidos()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM revisar_pedido_completo(id) FROM pedidos
    WHERE cliente_id = NEW.id AND estado_general IN ('en_preparacion', 'listo_para_producir');
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_clientes_pedidos_completos
  AFTER UPDATE OF credito_autorizado ON public.clientes
  FOR EACH ROW WHEN (OLD.credito_autorizado IS DISTINCT FROM NEW.credito_autorizado)
  EXECUTE FUNCTION public.credito_revisa_pedidos();

-- Queda anotado cuándo pasó al taller y por qué regresó.
CREATE FUNCTION public.anotar_pedido_completo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (NEW.id, auth.uid(), 'cambio_estado',
          CASE WHEN NEW.estado_general = 'listo_para_producir' THEN 'El pedido está completo y pasó al taller.'
               ELSE 'El pedido salió del taller y quedó “Por completar”. Falta: '
                    || array_to_string(faltas_pedido(NEW.id)
                         || CASE WHEN NEW.fecha_compromiso IS NULL THEN ARRAY['la fecha de entrega'] ELSE '{}'::TEXT[] END, ', ') || '.' END,
          jsonb_build_object('estado_general', OLD.estado_general),
          jsonb_build_object('estado_general', NEW.estado_general));
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_pedidos_anotar_completo
  AFTER UPDATE ON public.pedidos
  FOR EACH ROW WHEN ((OLD.estado_general = 'en_preparacion' AND NEW.estado_general = 'listo_para_producir')
                     OR (OLD.estado_general = 'listo_para_producir' AND NEW.estado_general = 'en_preparacion'))
  EXECUTE FUNCTION public.anotar_pedido_completo();

-- El aviso “ya se puede empezar” dependía de que el UPDATE nombrara estado_general; con la fecha también cambia.
DROP TRIGGER trg_pedidos_notificar ON public.pedidos;
CREATE TRIGGER trg_pedidos_notificar
  AFTER UPDATE ON public.pedidos
  FOR EACH ROW WHEN (OLD.estado_general IS DISTINCT FROM NEW.estado_general AND NEW.eliminado_en IS NULL
                     AND NEW.estado_general IN ('listo_para_producir', 'listo_entrega'))
  EXECUTE FUNCTION public.notificar_estado_pedido();

-- -----------------------------------------------------------------------------
-- 2. El taller no ve ni empieza lo incompleto
-- -----------------------------------------------------------------------------
-- Igual que ESTADOS_OPERATIVOS en src/lib/cola.ts.
CREATE OR REPLACE FUNCTION public.pedido_en_taller(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos
                  WHERE id = p_pedido_id AND eliminado_en IS NULL
                    AND estado_general IN ('listo_para_producir', 'en_produccion', 'control_calidad', 'listo_entrega'));
$$;

CREATE OR REPLACE FUNCTION public.mis_partidas_operario()
RETURNS TABLE (partida_id UUID, pedido_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pa.id, pa.pedido_id
    FROM partidas_pedido pa
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.eliminado_en IS NULL
     AND pe.eliminado_en IS NULL
     AND pe.estado_general NOT IN ('cotizacion', 'en_preparacion', 'cancelado')
     AND rol_actual() = 'operario';
$$;

-- Tampoco un administrador lo empieza por error.
CREATE FUNCTION public.exigir_pedido_en_taller()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM pedidos WHERE id = NEW.pedido_id AND estado_general IN ('cotizacion', 'en_preparacion')) THEN
    RAISE EXCEPTION 'Este pedido está por completar: todavía no se puede empezar';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_partidas_exigir_taller
  BEFORE UPDATE OF estado_produccion ON public.partidas_pedido
  FOR EACH ROW WHEN (NEW.estado_produccion IN ('en_proceso', 'terminado') AND OLD.estado_produccion IS DISTINCT FROM NEW.estado_produccion)
  EXECUTE FUNCTION public.exigir_pedido_en_taller();

REVOKE EXECUTE ON FUNCTION
  public.faltas_pedido(UUID), public.decidir_pedido_completo(), public.revisar_pedido_completo(UUID),
  public.partida_revisa_pedido(), public.credito_revisa_pedidos(), public.anotar_pedido_completo(),
  public.exigir_pedido_en_taller()
FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Los pedidos que ya estaban
-- -----------------------------------------------------------------------------
SELECT revisar_pedido_completo(id) FROM pedidos
 WHERE eliminado_en IS NULL AND estado_general IN ('en_preparacion', 'listo_para_producir');

COMMIT;

NOTIFY pgrst, 'reload schema';
