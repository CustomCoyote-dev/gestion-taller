-- =============================================================================
-- 024 · Modo Taller, tres roles y campana de notificaciones
--
--   A. `operario` se muestra como “Taller”. Sube versiones de producción y decide la vigente.
--      Ya no se crean cuentas `encargado_taller`; las que existen siguen funcionando.
--   B. Campana: tabla `notificaciones` y sus tres primeros avisos.
--   C. “Pendiente por…”: avisa, y la persona decide si sigue o pausa.
--   D. completar_codigo_madeira: el código que falta, sin UPDATE directo sobre la versión.
--   E. Corrige 023: pausar un producto que no empezó no impide agregar ni quitar productos.
--
-- El operario sigue sin leer clientes, entregas, solicitudes, bitácora, precios ni pagos.
-- =============================================================================
BEGIN;

-- -----------------------------------------------------------------------------
-- A. Tres roles
-- -----------------------------------------------------------------------------
CREATE FUNCTION public.sin_encargados_nuevos()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'El rol de encargado ya no se asigna. Usa Taller o Administrador';
END;
$$;
CREATE TRIGGER trg_perfiles_sin_encargado_nuevo
  BEFORE INSERT ON public.perfiles_usuarios
  FOR EACH ROW WHEN (NEW.rol = 'encargado_taller')
  EXECUTE FUNCTION public.sin_encargados_nuevos();
CREATE TRIGGER trg_perfiles_sin_encargado_cambio
  BEFORE UPDATE OF rol ON public.perfiles_usuarios
  FOR EACH ROW WHEN (NEW.rol = 'encargado_taller' AND OLD.rol <> 'encargado_taller')
  EXECUTE FUNCTION public.sin_encargados_nuevos();

-- ¿La ruta es de la carpeta de versiones de ese diseño? Sin esto, una versión podría apuntar a un
-- archivo ajeno y volverlo visible para quien la guardó.
CREATE FUNCTION public.ruta_de_version(p_ruta TEXT, p_diseno_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM disenos_boveda d
                  WHERE d.id = p_diseno_id
                    AND p_ruta ~ ('^clientes/' || d.cliente_id || '/disenos/' || d.id || '/v[0-9]+/[^/]+$'));
$$;

-- El Taller ve el historial, no solo la vigente: tiene que poder elegir cuál lo es.
ALTER POLICY versiones_select ON public.versiones_diseno
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario' AND eliminado_en IS NULL
             AND diseno_id IN (SELECT o.diseno_id FROM disenos_para_operario() o)));

-- Solo agregar, a su nombre y con archivo. Nace sin ser la vigente: de eso se encarga la RPC.
CREATE POLICY versiones_insert_operario ON public.versiones_diseno FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) = 'operario'
              AND eliminado_en IS NULL AND NOT es_vigente
              AND subido_por = (SELECT auth.uid())
              AND diseno_id IN (SELECT o.diseno_id FROM disenos_para_operario() o)
              AND COALESCE(ruta_de_version(archivo_produccion_path, diseno_id), false)
              AND (vista_previa_path IS NULL OR ruta_de_version(vista_previa_path, diseno_id)));

CREATE OR REPLACE FUNCTION public.siguiente_version_diseno(p_diseno_id UUID)
RETURNS INT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'encargado_taller', 'operario'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para subir versiones' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT COALESCE(max(numero_version), 0) + 1 FROM versiones_diseno WHERE diseno_id = p_diseno_id);
END;
$$;

-- Igual que en 016, pero con los permisos aquí: el operario la usa sin tener UPDATE sobre la tabla.
CREATE OR REPLACE FUNCTION public.marcar_version_vigente(p_version_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol       TEXT := rol_actual();
  v_diseno_id UUID;
BEGIN
  SELECT diseno_id INTO v_diseno_id FROM versiones_diseno WHERE id = p_version_id;

  -- El diseño bloqueado evita que dos personas dejen dos vigentes.
  PERFORM 1 FROM disenos_boveda WHERE id = v_diseno_id FOR UPDATE;
  IF NOT FOUND
     OR COALESCE(v_rol NOT IN ('admin', 'encargado_taller', 'operario'), true)
     OR (v_rol = 'operario' AND NOT EXISTS (SELECT 1 FROM disenos_para_operario() o WHERE o.diseno_id = v_diseno_id)) THEN
    RAISE EXCEPTION 'La versión de diseño no existe o no tienes permiso para modificarla'
      USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM versiones_diseno WHERE id = p_version_id AND eliminado_en IS NOT NULL) THEN
    RAISE EXCEPTION 'Esta versión se eliminó y no puede ser la vigente';
  END IF;

  UPDATE versiones_diseno SET es_vigente = false
   WHERE diseno_id = v_diseno_id AND es_vigente AND id <> p_version_id;
  UPDATE versiones_diseno SET es_vigente = true WHERE id = p_version_id;
END;
$$;

-- Igual que en 008. El operario: archivos de producción y su vista previa, en un diseño que existe.
CREATE OR REPLACE FUNCTION public.puede_subir_archivo(p_ruta TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN p_ruta LIKE 'catalogo/%' THEN
      COALESCE(r.rol IN ('admin', 'tienda', 'encargado_taller'), false)
      AND p_ruta ~ '^catalogo/[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$'
    WHEN r.rol IN ('admin', 'encargado_taller') THEN
      r.ruta_valida AND r.ext IN ('emb','dst','svg','ai','dxf','pdf','png','jpg','jpeg','webp')
    WHEN r.rol = 'tienda' THEN
      r.ruta_valida AND NOT r.es_version AND r.ext IN ('pdf','png','jpg','jpeg','webp')
    WHEN r.rol = 'operario' THEN
      r.es_version AND r.ext IN ('emb','dst','svg','ai','dxf','png','jpg','jpeg','webp')
      AND EXISTS (SELECT 1 FROM disenos_para_operario() o
                   WHERE o.diseno_id::TEXT = split_part(p_ruta, '/', 4) AND ruta_de_version(p_ruta, o.diseno_id))
    ELSE false
  END
  FROM (SELECT
    rol_actual() AS rol,
    lower(substring(p_ruta FROM '\.([^./]+)$')) AS ext,
    p_ruta ~ '^clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/v[0-9]+/' AS es_version,
    p_ruta ~ '^(clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/(ref|v[0-9]+)|pedidos/[0-9a-f-]{36}/partidas/[0-9a-f-]{36})/[^/]' AS ruta_valida
  ) r;
$$;

-- Igual que en 008, con los archivos de todo el historial y no solo de la vigente.
CREATE OR REPLACE FUNCTION public.archivo_visible_para_operario(p_ruta TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (COALESCE(rol_actual() = 'operario', false) AND p_ruta LIKE 'catalogo/%')
      OR EXISTS (
           SELECT 1 FROM mis_partidas_operario() mp
            WHERE p_ruta LIKE 'pedidos/' || mp.pedido_id || '/partidas/' || mp.partida_id || '/%')
      OR EXISTS (
           SELECT 1 FROM mis_partidas_operario() mp
             JOIN partidas_pedido pa ON pa.id = mp.partida_id
            WHERE pa.foto_producto_path = p_ruta)
      OR EXISTS (
           SELECT 1 FROM disenos_para_operario() o
             JOIN disenos_boveda d ON d.id = o.diseno_id
            WHERE d.imagen_referencia_path = p_ruta)
      OR EXISTS (
           SELECT 1 FROM disenos_para_operario() o
             JOIN versiones_diseno v ON v.diseno_id = o.diseno_id AND v.eliminado_en IS NULL
            WHERE p_ruta IN (v.archivo_produccion_path, v.vista_previa_path));
$$;

-- -----------------------------------------------------------------------------
-- B. Campana
-- -----------------------------------------------------------------------------
-- PRIVACIDAD: nunca llevan cliente ni precios, sea para quien sea, y nunca copian la bitácora.
CREATE TABLE public.notificaciones (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  UUID NOT NULL REFERENCES public.perfiles_usuarios (id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL CHECK (tipo IN ('pendiente_por', 'pedido_listo', 'pedido_nuevo')),
  titulo      TEXT NOT NULL,
  mensaje     TEXT NOT NULL,
  enlace      TEXT NULL CHECK (enlace ~ '^/[^/]'),
  leida_en    TIMESTAMPTZ NULL,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notificaciones_usuario ON public.notificaciones (usuario_id, creado_en DESC);

ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notificaciones FROM PUBLIC, anon, authenticated;
-- Solo se leen y se marcan: nadie las escribe ni las cambia desde la app.
GRANT SELECT ON public.notificaciones TO authenticated;
GRANT UPDATE (leida_en) ON public.notificaciones TO authenticated;
GRANT ALL ON public.notificaciones TO service_role;

CREATE POLICY notificaciones_select ON public.notificaciones FOR SELECT TO authenticated
  USING (usuario_id = (SELECT auth.uid()) AND (SELECT usuario_activo()));
CREATE POLICY notificaciones_update ON public.notificaciones FOR UPDATE TO authenticated
  USING (usuario_id = (SELECT auth.uid()) AND (SELECT usuario_activo()))
  WITH CHECK (usuario_id = (SELECT auth.uid()));

-- A cada persona activa de esos roles, menos a quien lo provocó. No repite una igual sin leer.
CREATE FUNCTION public.notificar(p_roles TEXT[], p_tipo TEXT, p_titulo TEXT, p_mensaje TEXT, p_enlace TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, enlace)
  SELECT u.id, p_tipo, p_titulo, p_mensaje, p_enlace
    FROM perfiles_usuarios u
   WHERE u.activo AND u.rol = ANY (p_roles) AND u.id IS DISTINCT FROM auth.uid()
     AND NOT EXISTS (SELECT 1 FROM notificaciones n
                      WHERE n.usuario_id = u.id AND n.leida_en IS NULL AND n.tipo = p_tipo
                        AND n.titulo = p_titulo AND n.mensaje = p_mensaje AND n.enlace = p_enlace);
$$;

CREATE FUNCTION public.notificar_estado_pedido()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_productos TEXT;
  v_enlace    TEXT;
BEGIN
  SELECT string_agg(cantidad_total_piezas || ' × ' || tipo_producto, ', ' ORDER BY creado_en, id) INTO v_productos
    FROM partidas_pedido WHERE pedido_id = NEW.id AND eliminado_en IS NULL;

  IF NEW.estado_general = 'listo_entrega' THEN
    PERFORM notificar(ARRAY['admin', 'tienda'], 'pedido_listo', NEW.folio || ' está listo',
                      concat_ws('. ', v_productos, 'Ya se puede entregar.'), '/pedidos/' || NEW.id);
  ELSE
    v_enlace := '/taller/pedido/' || NEW.id;
    -- Una sola vez por pedido, aunque regrese a preparación y vuelva a quedar listo.
    IF NOT EXISTS (SELECT 1 FROM notificaciones WHERE tipo = 'pedido_nuevo' AND enlace = v_enlace) THEN
      PERFORM notificar(ARRAY['operario', 'encargado_taller'], 'pedido_nuevo',
                        NEW.folio || CASE WHEN NEW.prioridad = 'urgente' THEN ': urgente, ya se puede empezar'
                                          ELSE ': ya se puede empezar' END,
                        COALESCE(v_productos, 'Pedido nuevo'), v_enlace);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER trg_pedidos_notificar
  AFTER UPDATE OF estado_general ON public.pedidos
  FOR EACH ROW WHEN (OLD.estado_general IS DISTINCT FROM NEW.estado_general AND NEW.eliminado_en IS NULL
                     AND NEW.estado_general IN ('listo_para_producir', 'listo_entrega'))
  EXECUTE FUNCTION public.notificar_estado_pedido();

-- -----------------------------------------------------------------------------
-- C. Pendiente por…
-- -----------------------------------------------------------------------------
-- `p_pausar` en false: falta algo, pero se sigue con lo que hay (28 de 30 piezas).
CREATE FUNCTION public.pendiente_por(p_partida_id UUID, p_motivo TEXT, p_pausar BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_motivo  TEXT := trim(coalesce(p_motivo, ''));
  v_partida partidas_pedido;
  v_folio   TEXT;
BEGIN
  IF v_motivo = '' THEN
    RAISE EXCEPTION 'Escribe qué falta';
  END IF;
  IF length(v_motivo) > 500 THEN
    RAISE EXCEPTION 'El motivo es demasiado largo. Resúmelo en menos de 500 letras';
  END IF;
  -- También con el producto terminado: pausarlo es la forma de reabrirlo.
  SELECT * INTO v_partida FROM partidas_pedido
   WHERE id = p_partida_id AND eliminado_en IS NULL AND pedido_en_taller(pedido_id)
     AND rol_actual() IN ('admin', 'encargado_taller', 'operario')
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El trabajo no existe o no tienes permiso para cambiarlo' USING ERRCODE = '42501';
  END IF;
  SELECT folio INTO v_folio FROM pedidos WHERE id = v_partida.pedido_id;

  IF p_pausar THEN
    UPDATE partidas_pedido SET estado_produccion = 'pausado_con_problema' WHERE id = p_partida_id;
  END IF;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (v_partida.pedido_id, auth.uid(), 'alerta_problema', v_motivo,
          jsonb_build_object('partida_id', p_partida_id, 'pausado', COALESCE(p_pausar, false)));
  -- El motivo lo acaba de escribir el taller: no sale de la bitácora.
  PERFORM notificar(ARRAY['admin', 'tienda', 'encargado_taller'], 'pendiente_por',
                    v_folio || ': ' || v_partida.tipo_producto
                      || CASE WHEN p_pausar THEN ' en pausa, pendiente' ELSE ' pendiente' END,
                    v_motivo, '/pedidos/' || v_partida.pedido_id);
END;
$$;

-- La usa la versión anterior de la app, que puede seguir abierta: ahora también avisa.
CREATE OR REPLACE FUNCTION public.reportar_problema_partida(p_partida_id UUID, p_motivo TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT pendiente_por(p_partida_id, p_motivo, true);
$$;

-- -----------------------------------------------------------------------------
-- D. Código Madeira
-- -----------------------------------------------------------------------------
-- `p_version_id`, `p_orden` y `p_color`: lo que se veía en pantalla. Si ya cambió, no se escribe.
CREATE FUNCTION public.completar_codigo_madeira(p_partida_id UUID, p_version_id UUID, p_orden INT, p_color TEXT, p_codigo TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido_id UUID;
  v_version   versiones_diseno%ROWTYPE;
  v_diseno    TEXT;
  v_lugar     INT;
  v_hilo      JSONB;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'encargado_taller', 'operario'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para capturar códigos de hilo' USING ERRCODE = '42501';
  END IF;
  IF p_codigo IS NULL OR p_codigo !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'El código Madeira lleva exactamente 4 dígitos';
  END IF;

  -- Con la versión bloqueada, dos personas no escriben a la vez en la misma lista.
  SELECT * INTO v_version FROM versiones_diseno WHERE id = p_version_id FOR UPDATE;
  SELECT pa.pedido_id, d.nombre_diseno INTO v_pedido_id, v_diseno
    FROM partidas_pedido pa
    JOIN ubicaciones_partida u ON u.partida_id = pa.id AND u.diseno_id = v_version.diseno_id
    JOIN disenos_boveda d      ON d.id = u.diseno_id AND d.eliminado_en IS NULL
   WHERE pa.id = p_partida_id AND pa.eliminado_en IS NULL AND pedido_en_taller(pa.pedido_id)
   LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este diseño no es de un pedido que esté en el taller' USING ERRCODE = '42501';
  END IF;
  IF NOT v_version.es_vigente OR v_version.eliminado_en IS NOT NULL THEN
    RAISE EXCEPTION 'El archivo del diseño cambió. Revisa los colores y vuelve a intentarlo';
  END IF;

  SELECT h.lugar - 1, h.hilo INTO v_lugar, v_hilo
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(v_version.secuencia_hilos) = 'array'
                                   THEN v_version.secuencia_hilos ELSE '[]'::jsonb END)
         WITH ORDINALITY AS h(hilo, lugar)
   WHERE h.hilo->>'orden' = p_orden::TEXT
   LIMIT 1;
  IF NOT FOUND OR upper(trim(coalesce(v_hilo->>'nombre_color', ''))) <> upper(trim(coalesce(p_color, ''))) THEN
    RAISE EXCEPTION 'Los colores del diseño cambiaron. Revísalos y vuelve a intentarlo';
  END IF;
  IF upper(trim(coalesce(v_hilo->>'marca', ''))) <> 'MADEIRA' THEN
    RAISE EXCEPTION 'Este hilo no es Madeira';
  END IF;
  IF trim(coalesce(v_hilo->>'codigo_hilo', '')) <> '' THEN
    RAISE EXCEPTION 'Alguien más ya capturó el código de este hilo';
  END IF;

  UPDATE versiones_diseno
     SET secuencia_hilos = jsonb_set(secuencia_hilos, ARRAY[v_lugar::TEXT, 'codigo_hilo'], to_jsonb(p_codigo))
   WHERE id = p_version_id;
  INSERT INTO bitacora_actividad (pedido_id, usuario_id, tipo_evento, mensaje, datos_nuevos)
  VALUES (v_pedido_id, auth.uid(), 'edicion_produccion',
          'Código Madeira ' || p_codigo || ' en “' || v_diseno || '”, hilo ' || p_orden
            || coalesce(': ' || nullif(trim(v_hilo->>'nombre_color'), ''), '') || '.',
          jsonb_build_object('partida_id', p_partida_id, 'version_id', p_version_id, 'orden', p_orden, 'codigo_hilo', p_codigo));
END;
$$;

-- -----------------------------------------------------------------------------
-- E. Agregar y quitar productos
-- -----------------------------------------------------------------------------
-- Igual que en 023. Un producto en pausa solo cuenta como empezado si ya tenía avance.
CREATE OR REPLACE FUNCTION public.exigir_pedido_sin_empezar(p_pedido_id UUID)
RETURNS pedidos LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pedido pedidos%ROWTYPE;
BEGIN
  IF COALESCE(rol_actual() NOT IN ('admin', 'tienda', 'encargado_taller'), true) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar los productos' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya no existe';
  END IF;
  -- Empezar cualquier producto pasa el pedido a en_produccion (022).
  IF v_pedido.estado_general NOT IN ('cotizacion', 'en_preparacion', 'listo_para_producir')
     OR EXISTS (SELECT 1 FROM partidas_pedido
                 WHERE pedido_id = p_pedido_id AND eliminado_en IS NULL
                   AND (estado_produccion IN ('en_proceso', 'terminado')
                        OR (estado_produccion = 'pausado_con_problema'
                            AND (primera_pieza_verificada OR avance_taller <> '{}'::jsonb)))) THEN
    RAISE EXCEPTION 'El taller ya empezó este pedido: no se le pueden agregar ni quitar productos';
  END IF;
  RETURN v_pedido;
END;
$$;

-- -----------------------------------------------------------------------------
-- Permisos. Las que se reemplazaron conservan los suyos.
-- -----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION
  public.sin_encargados_nuevos(),
  public.notificar(TEXT[], TEXT, TEXT, TEXT, TEXT),
  public.notificar_estado_pedido()
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.ruta_de_version(TEXT, UUID),
  public.pendiente_por(UUID, TEXT, BOOLEAN),
  public.completar_codigo_madeira(UUID, UUID, INT, TEXT, TEXT)
FROM PUBLIC, anon;
-- ruta_de_version la evalúa la política de INSERT con el rol de quien sube.
GRANT EXECUTE ON FUNCTION
  public.ruta_de_version(TEXT, UUID),
  public.pendiente_por(UUID, TEXT, BOOLEAN),
  public.completar_codigo_madeira(UUID, UUID, INT, TEXT, TEXT)
TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
