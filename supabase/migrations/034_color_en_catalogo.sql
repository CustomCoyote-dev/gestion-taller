-- =============================================================================
-- 034 · Color en las fotos del catálogo
--
--   Un modelo puede tener una foto por cada color. Su portada es siempre la misma: la foto sin
--   color; si no hay, la negra; si no, la primera por color.
-- =============================================================================
BEGIN;

ALTER TABLE public.catalogo_fotos
  ADD COLUMN color TEXT CHECK (length(trim(color)) BETWEEN 1 AND 60);

-- Misma regla que `portadaDe` en la app. COLLATE "C": el mismo orden que compara el navegador.
CREATE OR REPLACE FUNCTION public.foto_de_catalogo(p_tipo TEXT, p_marca TEXT, p_modelo TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.foto_path FROM catalogo_fotos c
   WHERE c.eliminado_en IS NULL AND c.tipo_producto = p_tipo
     AND concat_ws(' ', trim(c.marca), trim(c.modelo)) <> ''
     AND lower(concat_ws(' ', trim(c.marca), trim(c.modelo))) = lower(concat_ws(' ', trim(p_marca), trim(p_modelo)))
   ORDER BY CASE WHEN c.color IS NULL THEN 0 WHEN trim(c.color) ~* '(^| )BLACK$' THEN 1 ELSE 2 END,
            trim(c.color) COLLATE "C", c.nombre COLLATE "C", c.id
   LIMIT 1;
$$;

-- Igual que en 025, pero la foto de antes puede ser la de cualquier color del modelo, no solo su portada.
CREATE OR REPLACE FUNCTION public.seguir_foto_catalogo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_nueva TEXT;
BEGIN
  IF NEW.foto_producto_path IS NULL OR NEW.foto_producto_path LIKE 'catalogo/%' THEN
    v_nueva := foto_de_catalogo(NEW.tipo_producto, NEW.marca, NEW.modelo);
    -- Sin otra que corresponda, se quita la de la marca y modelo de antes; una elegida a mano se queda.
    IF v_nueva IS NOT NULL OR EXISTS (
      SELECT 1 FROM catalogo_fotos c
       WHERE c.foto_path = NEW.foto_producto_path AND c.tipo_producto = OLD.tipo_producto
         AND concat_ws(' ', trim(c.marca), trim(c.modelo)) <> ''
         AND lower(concat_ws(' ', trim(c.marca), trim(c.modelo))) = lower(concat_ws(' ', trim(OLD.marca), trim(OLD.modelo)))
    ) THEN
      NEW.foto_producto_path := v_nueva;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
