-- =============================================================================
-- 003_diseno_en_ubicacion.sql
-- Enlaza cada ubicación con su diseño de la bóveda aunque todavía no tenga una
-- versión de producción. Cuando el taller suba la vigente, el pedido la muestra.
--
-- version_diseno_id se conserva: es la versión vigente al levantar el pedido.
-- =============================================================================

BEGIN;

ALTER TABLE public.ubicaciones_partida
  ADD COLUMN diseno_id UUID REFERENCES public.disenos_boveda (id);

CREATE INDEX idx_ubicaciones_diseno ON public.ubicaciones_partida (diseno_id);

UPDATE public.ubicaciones_partida u
   SET diseno_id = v.diseno_id
  FROM public.versiones_diseno v
 WHERE v.id = u.version_diseno_id;

-- Con versión ligada, el diseño siempre es el de esa versión: no pueden
-- contradecirse, aunque quien escriba envíe solo uno de los dos.
CREATE FUNCTION public.alinear_diseno_ubicacion()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.version_diseno_id IS NOT NULL THEN
    SELECT diseno_id INTO NEW.diseno_id FROM versiones_diseno WHERE id = NEW.version_diseno_id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.alinear_diseno_ubicacion() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_ubicaciones_alinear_diseno
  BEFORE INSERT OR UPDATE ON public.ubicaciones_partida
  FOR EACH ROW EXECUTE FUNCTION public.alinear_diseno_ubicacion();

-- El operario llega al diseño por el enlace directo. Sigue viendo solo los de
-- sus partidas y solo la versión vigente (políticas de 002).
CREATE OR REPLACE FUNCTION public.mis_disenos_operario()
RETURNS TABLE (diseno_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT d.id
    FROM mis_partidas_operario() mp
    JOIN ubicaciones_partida u ON u.partida_id = mp.partida_id
    JOIN disenos_boveda d      ON d.id = u.diseno_id
   WHERE d.eliminado_en IS NULL;
$$;

COMMIT;

-- La API de Supabase debe conocer la columna nueva de inmediato.
NOTIFY pgrst, 'reload schema';
