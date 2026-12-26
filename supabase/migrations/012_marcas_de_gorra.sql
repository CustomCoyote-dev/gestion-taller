-- =============================================================================
-- 012_marcas_de_gorra.sql — Ajuste 2J
--   A) Lista de marcas que administra el admin.
--   B) Marca en cada producto. Se guarda el nombre: una marca escrita a mano
--      ("Otra") no entra a la lista, y renombrar la lista no cambia pedidos.
--   C) La marca se corrige junto con cantidades, nombres y ubicaciones.
-- =============================================================================

BEGIN;

-- A) -------------------------------------------------------------------------
CREATE TABLE public.marcas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     TEXT NOT NULL CHECK (nombre = trim(nombre) AND length(nombre) BETWEEN 1 AND 40),
  activa     BOOLEAN NOT NULL DEFAULT true,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_marcas_nombre ON public.marcas (lower(nombre));

ALTER TABLE public.marcas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marcas FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.marcas TO authenticated;
GRANT ALL ON public.marcas TO service_role;

CREATE POLICY marcas_select ON public.marcas FOR SELECT TO authenticated
  USING ((SELECT usuario_activo()));
CREATE POLICY marcas_insert ON public.marcas FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY marcas_update ON public.marcas FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');

INSERT INTO public.marcas (nombre) VALUES ('Kamel'), ('Yupoong');

-- B) -------------------------------------------------------------------------
ALTER TABLE public.partidas_pedido
  ADD COLUMN marca TEXT CHECK (length(trim(marca)) BETWEEN 1 AND 40);

-- Igual que en 005, más la marca: cambiarla también deja vieja la hoja impresa.
DROP TRIGGER trg_partidas_version_cambio ON public.partidas_pedido;
CREATE TRIGGER trg_partidas_version_cambio
  AFTER UPDATE ON public.partidas_pedido
  FOR EACH ROW
  WHEN ((OLD.tipo_producto, OLD.servicio, OLD.estacion_asignada, OLD.descripcion_producto,
         OLD.foto_producto_path, OLD.matriz_tallas_colores, OLD.cantidad_total_piezas,
         OLD.lista_personalizacion, OLD.eliminado_en, OLD.marca)
        IS DISTINCT FROM
        (NEW.tipo_producto, NEW.servicio, NEW.estacion_asignada, NEW.descripcion_producto,
         NEW.foto_producto_path, NEW.matriz_tallas_colores, NEW.cantidad_total_piezas,
         NEW.lista_personalizacion, NEW.eliminado_en, NEW.marca))
  EXECUTE FUNCTION public.subir_version_orden();

-- C) -------------------------------------------------------------------------
-- Mismos permisos y candados que guardar_lista_nombres.
CREATE FUNCTION public.guardar_marca(
  p_partida_id  UUID,
  p_antes       TEXT,
  p_marca       TEXT,
  p_solicitudes UUID[] DEFAULT '{}'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol     TEXT := rol_actual();
  v_pedido  pedidos%ROWTYPE;
  v_partida partidas_pedido%ROWTYPE;
  v_marca   TEXT := nullif(trim(p_marca), '');
  v_reabrir BOOLEAN;
  v_version INT;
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
  IF nullif(trim(p_antes), '') IS DISTINCT FROM v_partida.marca THEN
    RAISE EXCEPTION 'Alguien más cambió la marca mientras la editabas. Cierra, revisa cómo quedó y vuelve a intentarlo';
  END IF;
  IF length(v_marca) > 40 THEN
    RAISE EXCEPTION 'La marca es demasiado larga (máximo 40 letras)';
  END IF;
  IF v_marca IS NOT DISTINCT FROM v_partida.marca THEN
    RAISE EXCEPTION 'No hay cambios que guardar';
  END IF;

  -- Igual que editar_partida: lo terminado ya no corresponde a lo pedido.
  v_reabrir := v_partida.estado_produccion = 'terminado';
  UPDATE partidas_pedido
     SET marca = v_marca,
         estado_produccion = CASE WHEN v_reabrir THEN 'en_proceso' ELSE estado_produccion END
   WHERE id = p_partida_id;

  UPDATE solicitudes_cambio SET aplicado_en = now()
   WHERE id = ANY (p_solicitudes) AND pedido_id = v_pedido.id
     AND estado = 'aceptado_por_taller' AND aplicado_en IS NULL;

  SELECT version_orden INTO v_version FROM pedidos WHERE id = v_pedido.id;

  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_anteriores, datos_nuevos)
  VALUES (v_pedido.id, auth.uid(), 'edicion_produccion',
          'Se cambió la marca de ' || v_partida.tipo_producto || ': '
            || COALESCE(v_partida.marca, 'sin marca') || ' → ' || COALESCE(v_marca, 'sin marca') || '.'
            || CASE WHEN v_version <> v_pedido.version_orden THEN E'\nLa orden pasa a v' || v_version || '.' ELSE '' END
            || CASE WHEN v_reabrir THEN E'\nEstaba terminado: regresó a “En proceso”.' ELSE '' END,
          jsonb_build_object('partida_id', p_partida_id, 'marca', v_partida.marca),
          jsonb_build_object('partida_id', p_partida_id, 'marca', v_marca));

  RETURN jsonb_build_object('version', v_version, 'reabierta', v_reabrir);
END;
$$;

-- Igual que en 010, más la marca. p_marca NULL (o ausente, en equipos con la
-- versión anterior de la app) la deja como está; '' la quita.
DROP FUNCTION public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[]);
CREATE FUNCTION public.editar_producto(
  p_partida_id    UUID,
  p_antes         JSONB,
  p_matriz        JSONB,
  p_ubicaciones   JSONB,
  p_nombres_antes JSONB,
  p_nombres       JSONB,
  p_solicitudes   UUID[] DEFAULT '{}',
  p_marca_antes   TEXT DEFAULT NULL,
  p_marca         TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c_sin_cambios CONSTANT TEXT := 'No hay cambios que guardar';
  v_partida JSONB;
  v_nombres JSONB;
  v_marca   JSONB;
BEGIN
  -- Que alguna de las partes siga igual no es un error.
  BEGIN
    v_partida := editar_partida(p_partida_id, p_antes, p_matriz, p_ubicaciones, p_solicitudes);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
  END;
  BEGIN
    v_nombres := guardar_lista_nombres(p_partida_id, p_nombres_antes, p_nombres,
                                       CASE WHEN v_partida IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
  END;
  IF p_marca IS NOT NULL THEN
    BEGIN
      v_marca := guardar_marca(p_partida_id, p_marca_antes, p_marca,
                               CASE WHEN v_partida IS NULL AND v_nombres IS NULL THEN p_solicitudes ELSE '{}'::UUID[] END);
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> c_sin_cambios THEN RAISE; END IF;
    END;
  END IF;
  IF v_partida IS NULL AND v_nombres IS NULL AND v_marca IS NULL THEN
    RAISE EXCEPTION '%', c_sin_cambios;
  END IF;
  RETURN jsonb_build_object('version', COALESCE(v_marca, v_nombres, v_partida)->'version');
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.guardar_marca(UUID, TEXT, TEXT, UUID[]),
  public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.guardar_marca(UUID, TEXT, TEXT, UUID[]),
  public.editar_producto(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, UUID[], TEXT, TEXT)
TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
