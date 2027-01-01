-- =============================================================================
-- 035 · La foto de un producto guardado sigue a su primer color
--
--   Igual que al capturarlo: si el modelo tiene foto de ese color, es esa; si no, su portada.
--   Una foto propia, o una del catálogo que no es del modelo, no se toca.
-- =============================================================================
BEGIN;

-- Misma regla que `fotoDeCatalogo` en la app.
CREATE FUNCTION public.foto_de_producto(p_tipo TEXT, p_marca TEXT, p_modelo TEXT, p_matriz JSONB)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH primero AS (
    SELECT upper(trim(f.fila->>'color')) AS color
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_matriz) = 'array' THEN p_matriz ELSE '[]'::jsonb END)
           WITH ORDINALITY AS f(fila, n)
     WHERE trim(f.fila->>'color') <> ''
     ORDER BY f.n LIMIT 1
  )
  SELECT COALESCE(
    (SELECT c.foto_path FROM catalogo_fotos c JOIN primero p ON upper(trim(c.color)) = p.color
      WHERE c.eliminado_en IS NULL AND c.tipo_producto = p_tipo
        AND concat_ws(' ', trim(c.marca), trim(c.modelo)) <> ''
        AND lower(concat_ws(' ', trim(c.marca), trim(c.modelo))) = lower(concat_ws(' ', trim(p_marca), trim(p_modelo)))
      ORDER BY c.nombre COLLATE "C", c.id LIMIT 1),
    foto_de_catalogo(p_tipo, p_marca, p_modelo));
$$;
REVOKE EXECUTE ON FUNCTION public.foto_de_producto(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.seguir_foto_catalogo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_nueva       TEXT;
  v_otro_modelo BOOLEAN := (OLD.marca, OLD.modelo) IS DISTINCT FROM (NEW.marca, NEW.modelo);
  v_del_modelo  BOOLEAN;
BEGIN
  IF NEW.foto_producto_path IS NOT NULL AND NEW.foto_producto_path NOT LIKE 'catalogo/%' THEN
    RETURN NEW;
  END IF;
  v_nueva := foto_de_producto(NEW.tipo_producto, NEW.marca, NEW.modelo, NEW.matriz_tallas_colores);
  -- Cambiaron cantidades u otros colores: la foto que le toca es la misma.
  IF NOT v_otro_modelo
     AND v_nueva IS NOT DISTINCT FROM foto_de_producto(OLD.tipo_producto, OLD.marca, OLD.modelo, OLD.matriz_tallas_colores) THEN
    RETURN NEW;
  END IF;
  v_del_modelo := EXISTS (
    SELECT 1 FROM catalogo_fotos c
     WHERE c.foto_path = NEW.foto_producto_path AND c.tipo_producto = OLD.tipo_producto
       AND concat_ws(' ', trim(c.marca), trim(c.modelo)) <> ''
       AND lower(concat_ws(' ', trim(c.marca), trim(c.modelo))) = lower(concat_ws(' ', trim(OLD.marca), trim(OLD.modelo))));
  -- Con otro modelo manda su foto. Con el mismo, una elegida a mano se queda.
  IF v_del_modelo OR NEW.foto_producto_path IS NULL OR (v_otro_modelo AND v_nueva IS NOT NULL) THEN
    NEW.foto_producto_path := v_nueva;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER trg_partidas_foto_catalogo ON public.partidas_pedido;
CREATE TRIGGER trg_partidas_foto_catalogo
  BEFORE UPDATE OF marca, modelo, matriz_tallas_colores ON public.partidas_pedido
  FOR EACH ROW WHEN ((OLD.marca, OLD.modelo, OLD.matriz_tallas_colores) IS DISTINCT FROM (NEW.marca, NEW.modelo, NEW.matriz_tallas_colores))
  EXECUTE FUNCTION public.seguir_foto_catalogo();

COMMIT;

NOTIFY pgrst, 'reload schema';
