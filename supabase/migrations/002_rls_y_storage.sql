-- =============================================================================
-- 002_rls_y_storage.sql — Hito 1A
-- Seguridad según la matriz de la Sección 2 de REGLAS_DEL_SISTEMA.md
--
-- Tres capas:
--   1. GRANTs: anon no tiene ningún privilegio; authenticated no tiene DELETE
--      en tablas principales.
--   2. RLS: qué FILAS ve o modifica cada rol.
--   3. Triggers trg_seguridad_*: qué COLUMNAS puede modificar cada rol (RLS no
--      distingue columnas).
--
-- Un usuario con perfil inactivo, o sin perfil, obtiene rol NULL y no pasa
-- ninguna política. service_role y el SQL Editor no están sujetos a RLS.
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. Funciones helper (SECURITY DEFINER: leen sin RLS y evitan la recursión)
-- =============================================================================

CREATE FUNCTION public.usuario_activo()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT activo FROM perfiles_usuarios WHERE id = auth.uid()), false);
$$;

-- Rol del usuario autenticado; NULL si no hay sesión, perfil, o está inactivo.
CREATE FUNCTION public.rol_actual()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT rol FROM perfiles_usuarios WHERE id = auth.uid() AND activo;
$$;

-- ¿El pedido existe, no está eliminado y no está congelado en producción?
CREATE FUNCTION public.pedido_editable_por_tienda(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos
                  WHERE id = p_pedido_id
                    AND eliminado_en IS NULL
                    AND estado_general <> 'en_produccion');
$$;

CREATE FUNCTION public.partida_editable_por_tienda(p_partida_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM partidas_pedido pa
                   JOIN pedidos pe ON pe.id = pa.pedido_id
                  WHERE pa.id = p_partida_id
                    AND pa.eliminado_en IS NULL
                    AND pe.eliminado_en IS NULL
                    AND pe.estado_general <> 'en_produccion');
$$;

CREATE FUNCTION public.pedido_activo(p_pedido_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM pedidos WHERE id = p_pedido_id AND eliminado_en IS NULL);
$$;

-- Partidas vigentes asignadas al operario autenticado (base de todo su acceso).
CREATE FUNCTION public.mis_partidas_operario()
RETURNS TABLE (partida_id UUID, pedido_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT pa.id, pa.pedido_id
    FROM partidas_pedido pa
    JOIN pedidos pe ON pe.id = pa.pedido_id
   WHERE pa.operario_asignado_id = auth.uid()
     AND pa.eliminado_en IS NULL
     AND pe.eliminado_en IS NULL
     AND rol_actual() = 'operario';
$$;

CREATE FUNCTION public.mis_disenos_operario()
RETURNS TABLE (diseno_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT d.id
    FROM mis_partidas_operario() mp
    JOIN ubicaciones_partida u ON u.partida_id = mp.partida_id
    JOIN versiones_diseno v    ON v.id = u.version_diseno_id
    JOIN disenos_boveda d      ON d.id = v.diseno_id
   WHERE d.eliminado_en IS NULL;
$$;

-- Rutas de Storage que puede abrir el operario: fotos de sus partidas,
-- referencia de sus diseños y archivos de la versión VIGENTE (no historial).
CREATE FUNCTION public.archivo_visible_para_operario(p_ruta TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
           SELECT 1 FROM mis_partidas_operario() mp
            WHERE p_ruta LIKE 'pedidos/' || mp.pedido_id || '/partidas/' || mp.partida_id || '/%')
      OR EXISTS (
           SELECT 1 FROM mis_partidas_operario() mp
             JOIN partidas_pedido pa ON pa.id = mp.partida_id
            WHERE pa.foto_producto_path = p_ruta)
      OR EXISTS (
           SELECT 1 FROM mis_disenos_operario() md
             JOIN disenos_boveda d ON d.id = md.diseno_id
            WHERE d.imagen_referencia_path = p_ruta)
      OR EXISTS (
           SELECT 1 FROM mis_disenos_operario() md
             JOIN versiones_diseno v ON v.diseno_id = md.diseno_id AND v.es_vigente
            WHERE p_ruta IN (v.archivo_produccion_path, v.vista_previa_path));
$$;

-- El operario NO tiene acceso a la tabla clientes (contiene teléfono, correo,
-- crédito...). Esta RPC le entrega solo nombre y empresa de sus órdenes.
CREATE FUNCTION public.clientes_de_mis_partidas()
RETURNS TABLE (pedido_id UUID, cliente_id UUID, nombre_contacto TEXT, nombre_empresa TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT pe.id, c.id, c.nombre_contacto, c.nombre_empresa
    FROM mis_partidas_operario() mp
    JOIN pedidos pe ON pe.id = mp.pedido_id
    JOIN clientes c ON c.id = pe.cliente_id;
$$;

-- =============================================================================
-- 2. Protección por columna
-- =============================================================================

-- operario: en su partida solo cambia avance y merma. Se compara la fila
-- completa menos lo permitido, así cualquier columna futura nace bloqueada.
-- tienda: la asignación de operario es del Pizarrón (solo lectura para tienda).
CREATE FUNCTION public.proteger_columnas_partida()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_rol       TEXT := rol_actual();
  v_permitido TEXT[] := ARRAY['estado_produccion', 'primera_pieza_verificada',
                              'merma_piezas', 'notas_merma'];
BEGIN
  IF v_rol = 'operario' AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - v_permitido) IS DISTINCT FROM (to_jsonb(OLD) - v_permitido) THEN
    RAISE EXCEPTION 'El operario solo puede reportar avance y merma de su partida'
      USING ERRCODE = '42501';
  END IF;

  IF v_rol = 'tienda' AND (
       (TG_OP = 'INSERT' AND NEW.operario_asignado_id IS NOT NULL)
       OR (TG_OP = 'UPDATE' AND NEW.operario_asignado_id IS DISTINCT FROM OLD.operario_asignado_id)
     ) THEN
    RAISE EXCEPTION 'Solo el encargado de taller o un administrador puede asignar operarios'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_seguridad_partidas
  BEFORE INSERT OR UPDATE ON public.partidas_pedido
  FOR EACH ROW EXECUTE FUNCTION public.proteger_columnas_partida();

-- tienda fija la prioridad al cotizar; después la prioridad y el orden de la
-- cola pertenecen al Pizarrón Digital.
CREATE FUNCTION public.proteger_columnas_pedido()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF rol_actual() = 'tienda'
     AND OLD.estado_general <> 'cotizacion'
     AND (NEW.prioridad IS DISTINCT FROM OLD.prioridad
          OR NEW.orden_cola IS DISTINCT FROM OLD.orden_cola) THEN
    RAISE EXCEPTION 'Solo el encargado de taller o un administrador puede cambiar la prioridad en el Pizarrón'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_seguridad_pedidos
  BEFORE UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.proteger_columnas_pedido();

-- credito_autorizado: configurable solo por admin (Sección 3.3).
CREATE FUNCTION public.proteger_credito_cliente()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF rol_actual() <> 'admin' AND (
       (TG_OP = 'INSERT' AND NEW.credito_autorizado)
       OR (TG_OP = 'UPDATE' AND NEW.credito_autorizado IS DISTINCT FROM OLD.credito_autorizado)
     ) THEN
    RAISE EXCEPTION 'Solo un administrador puede autorizar crédito' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_seguridad_clientes
  BEFORE INSERT OR UPDATE ON public.clientes
  FOR EACH ROW EXECUTE FUNCTION public.proteger_credito_cliente();

-- =============================================================================
-- 3. Activar RLS en todas las tablas
-- =============================================================================
ALTER TABLE public.sucursales          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfiles_usuarios   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes_fiscales   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disenos_boveda      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.versiones_diseno    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_financiero  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos_pedido        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partidas_pedido     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partidas_precios    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubicaciones_partida ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bitacora_actividad  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitudes_cambio  ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 4. Privilegios (Supabase otorga ALL por defecto: se retira y se da lo mínimo)
-- =============================================================================
REVOKE ALL ON
  public.sucursales, public.perfiles_usuarios, public.clientes, public.clientes_fiscales,
  public.disenos_boveda, public.versiones_diseno, public.pedidos, public.pedidos_financiero,
  public.pagos_pedido, public.partidas_pedido, public.partidas_precios,
  public.ubicaciones_partida, public.bitacora_actividad, public.solicitudes_cambio
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON SEQUENCE public.pedidos_folio_seq FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON
  public.sucursales, public.perfiles_usuarios, public.clientes, public.clientes_fiscales,
  public.disenos_boveda, public.versiones_diseno, public.pedidos, public.pedidos_financiero,
  public.pagos_pedido, public.partidas_pedido, public.partidas_precios,
  public.ubicaciones_partida, public.solicitudes_cambio
TO authenticated;

-- La bitácora es inmutable: ni siquiera admin edita o borra desde la app.
GRANT SELECT, INSERT ON public.bitacora_actividad TO authenticated;

-- DELETE físico solo en estas dos tablas hijas, que no tienen eliminado_en.
GRANT DELETE ON public.ubicaciones_partida, public.pagos_pedido TO authenticated;

GRANT ALL ON
  public.sucursales, public.perfiles_usuarios, public.clientes, public.clientes_fiscales,
  public.disenos_boveda, public.versiones_diseno, public.pedidos, public.pedidos_financiero,
  public.pagos_pedido, public.partidas_pedido, public.partidas_precios,
  public.ubicaciones_partida, public.bitacora_actividad, public.solicitudes_cambio
TO service_role;

-- Las funciones de trigger no se llaman directamente.
REVOKE EXECUTE ON FUNCTION
  public.asignar_folio_pedido(), public.marcar_actualizado_en(),
  public.pedido_antes_de_actualizar(), public.tocar_pedido_desde_partida(),
  public.tocar_pedido_desde_ubicacion(), public.calcular_anticipo_pagado(),
  public.recalcular_anticipo_desde_pagos(), public.promover_pedido_por_semaforo(),
  public.promover_pedido_al_preparar(), public.proteger_columnas_partida(),
  public.proteger_columnas_pedido(), public.proteger_credito_cliente()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION
  public.usuario_activo(), public.rol_actual(),
  public.pedido_editable_por_tienda(UUID), public.partida_editable_por_tienda(UUID),
  public.pedido_activo(UUID), public.mis_partidas_operario(), public.mis_disenos_operario(),
  public.archivo_visible_para_operario(TEXT), public.clientes_de_mis_partidas(),
  public.marcar_version_vigente(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.usuario_activo(), public.rol_actual(),
  public.pedido_editable_por_tienda(UUID), public.partida_editable_por_tienda(UUID),
  public.pedido_activo(UUID), public.mis_partidas_operario(), public.mis_disenos_operario(),
  public.archivo_visible_para_operario(TEXT), public.clientes_de_mis_partidas(),
  public.marcar_version_vigente(UUID)
TO authenticated, service_role;

-- =============================================================================
-- 5. Políticas
-- "(SELECT rol_actual())" hace que Postgres evalúe el rol una vez por consulta
-- y no una vez por fila.
-- =============================================================================

-- sucursales ------------------------------------------------------------------
CREATE POLICY sucursales_select ON public.sucursales FOR SELECT TO authenticated
  USING ((SELECT usuario_activo()));
CREATE POLICY sucursales_insert ON public.sucursales FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY sucursales_update ON public.sucursales FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');

-- perfiles_usuarios -----------------------------------------------------------
-- Cada quien lee su propio perfil (aun inactivo, para poder avisarle). El
-- personal de tienda y taller ve los nombres para asignar y leer la bitácora.
CREATE POLICY perfiles_select ON public.perfiles_usuarios FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid())
         OR (SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY perfiles_insert ON public.perfiles_usuarios FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY perfiles_update ON public.perfiles_usuarios FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');

-- clientes (operario: sin acceso; usa clientes_de_mis_partidas) ---------------
CREATE POLICY clientes_select ON public.clientes FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL));
CREATE POLICY clientes_insert ON public.clientes FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda') AND eliminado_en IS NULL);
CREATE POLICY clientes_update_admin ON public.clientes FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY clientes_update_tienda ON public.clientes FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL)
  WITH CHECK ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL);

-- clientes_fiscales (solo admin y tienda) -------------------------------------
CREATE POLICY fiscales_select ON public.clientes_fiscales FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY fiscales_insert ON public.clientes_fiscales FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY fiscales_update ON public.clientes_fiscales FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));

-- disenos_boveda --------------------------------------------------------------
CREATE POLICY disenos_select ON public.disenos_boveda FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario'
             AND id IN (SELECT diseno_id FROM mis_disenos_operario())));
CREATE POLICY disenos_insert ON public.disenos_boveda FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
              AND eliminado_en IS NULL);
CREATE POLICY disenos_update_admin ON public.disenos_boveda FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY disenos_update_personal ON public.disenos_boveda FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
  WITH CHECK ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL);

-- versiones_diseno (operario: solo la vigente) --------------------------------
CREATE POLICY versiones_select ON public.versiones_diseno FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'operario' AND es_vigente
             AND diseno_id IN (SELECT m.diseno_id FROM mis_disenos_operario() m)));
CREATE POLICY versiones_insert ON public.versiones_diseno FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'encargado_taller'));
CREATE POLICY versiones_update ON public.versiones_diseno FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'encargado_taller'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'encargado_taller'));

-- pedidos ---------------------------------------------------------------------
CREATE POLICY pedidos_select ON public.pedidos FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario'
             AND id IN (SELECT m.pedido_id FROM mis_partidas_operario() m)));
CREATE POLICY pedidos_insert ON public.pedidos FOR INSERT TO authenticated
  WITH CHECK (eliminado_en IS NULL
              AND creado_por = (SELECT auth.uid())
              AND ((SELECT rol_actual()) IN ('admin', 'encargado_taller')
                   OR ((SELECT rol_actual()) = 'tienda' AND estado_general <> 'en_produccion')));
CREATE POLICY pedidos_update_admin ON public.pedidos FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY pedidos_update_encargado ON public.pedidos FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'encargado_taller' AND eliminado_en IS NULL)
  WITH CHECK ((SELECT rol_actual()) = 'encargado_taller' AND eliminado_en IS NULL);
-- Congelamiento: tienda no toca un pedido en producción ni puede ponerlo ahí.
CREATE POLICY pedidos_update_tienda ON public.pedidos FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL
         AND estado_general <> 'en_produccion')
  WITH CHECK ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL
              AND estado_general <> 'en_produccion');

-- pedidos_financiero (encargado: solo lectura; operario: nada) ----------------
CREATE POLICY financiero_select ON public.pedidos_financiero FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY financiero_insert ON public.pedidos_financiero FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY financiero_update ON public.pedidos_financiero FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));

-- pagos_pedido (solo admin y tienda; borrar un abono, solo admin) -------------
CREATE POLICY pagos_select ON public.pagos_pedido FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY pagos_insert ON public.pagos_pedido FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) = 'admin'
              OR ((SELECT rol_actual()) = 'tienda' AND recibido_por = (SELECT auth.uid())));
CREATE POLICY pagos_update ON public.pagos_pedido FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY pagos_delete ON public.pagos_pedido FOR DELETE TO authenticated
  USING ((SELECT rol_actual()) = 'admin');

-- partidas_pedido -------------------------------------------------------------
CREATE POLICY partidas_select ON public.partidas_pedido FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario'
             AND operario_asignado_id = (SELECT auth.uid())
             AND eliminado_en IS NULL
             AND pedido_activo(pedido_id)));
CREATE POLICY partidas_insert ON public.partidas_pedido FOR INSERT TO authenticated
  WITH CHECK (eliminado_en IS NULL
              AND ((SELECT rol_actual()) IN ('admin', 'encargado_taller')
                   OR ((SELECT rol_actual()) = 'tienda' AND pedido_editable_por_tienda(pedido_id))));
CREATE POLICY partidas_update_admin ON public.partidas_pedido FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY partidas_update_encargado ON public.partidas_pedido FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'encargado_taller' AND eliminado_en IS NULL)
  WITH CHECK ((SELECT rol_actual()) = 'encargado_taller' AND eliminado_en IS NULL);
CREATE POLICY partidas_update_tienda ON public.partidas_pedido FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL
         AND pedido_editable_por_tienda(pedido_id))
  WITH CHECK ((SELECT rol_actual()) = 'tienda' AND eliminado_en IS NULL
              AND pedido_editable_por_tienda(pedido_id));
-- Las columnas permitidas las limita trg_seguridad_partidas.
CREATE POLICY partidas_update_operario ON public.partidas_pedido FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'operario' AND eliminado_en IS NULL
         AND operario_asignado_id = (SELECT auth.uid()) AND pedido_activo(pedido_id))
  WITH CHECK ((SELECT rol_actual()) = 'operario' AND eliminado_en IS NULL
              AND operario_asignado_id = (SELECT auth.uid()));

-- partidas_precios (encargado: solo lectura; operario: nada) ------------------
CREATE POLICY precios_select ON public.partidas_precios FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY precios_insert ON public.partidas_precios FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));
CREATE POLICY precios_update ON public.partidas_precios FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda'));

-- ubicaciones_partida ---------------------------------------------------------
CREATE POLICY ubicaciones_select ON public.ubicaciones_partida FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'operario'
             AND partida_id IN (SELECT m.partida_id FROM mis_partidas_operario() m)));
CREATE POLICY ubicaciones_insert ON public.ubicaciones_partida FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'encargado_taller')
              OR ((SELECT rol_actual()) = 'tienda' AND partida_editable_por_tienda(partida_id)));
CREATE POLICY ubicaciones_update ON public.ubicaciones_partida FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'tienda' AND partida_editable_por_tienda(partida_id)))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'encargado_taller')
              OR ((SELECT rol_actual()) = 'tienda' AND partida_editable_por_tienda(partida_id)));
CREATE POLICY ubicaciones_delete ON public.ubicaciones_partida FOR DELETE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'tienda' AND partida_editable_por_tienda(partida_id)));

-- bitacora_actividad (operario: sin acceso, los diffs podrían incluir precios) -
CREATE POLICY bitacora_select ON public.bitacora_actividad FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY bitacora_insert ON public.bitacora_actividad FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
              AND usuario_id = (SELECT auth.uid()));

-- solicitudes_cambio (tienda solicita; taller resuelve) -----------------------
CREATE POLICY solicitudes_select ON public.solicitudes_cambio FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller'));
CREATE POLICY solicitudes_insert ON public.solicitudes_cambio FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda')
              AND solicitado_por = (SELECT auth.uid())
              AND estado = 'pendiente_revisar'
              AND revisado_por IS NULL AND revisado_en IS NULL
              AND pedido_activo(pedido_id));
CREATE POLICY solicitudes_update ON public.solicitudes_cambio FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('admin', 'encargado_taller'))
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'encargado_taller'));

-- =============================================================================
-- 6. Storage: bucket privado taller-archivos
-- =============================================================================
-- Storage filtra por tipo MIME; la extensión se valida en las políticas.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'taller-archivos', 'taller-archivos', false, 52428800,  -- 50 MB
  ARRAY[
    'application/octet-stream',                              -- .emb, .dst y binarios
    'image/svg+xml',                                         -- .svg
    'application/postscript', 'application/illustrator',     -- .ai
    'application/dxf', 'application/x-dxf', 'image/vnd.dxf', 'image/x-dxf',
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ¿El rol actual puede escribir en esta ruta? Valida carpeta (Sección 3.14),
-- extensión y rol:
--   admin / encargado_taller: todas las extensiones y carpetas.
--   tienda: solo imágenes y PDF, en ref/ de un diseño o en una partida.
CREATE FUNCTION public.puede_subir_archivo(p_ruta TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE rol_actual()
    WHEN 'admin' THEN r.ruta_valida AND r.ext IN ('emb','dst','svg','ai','dxf','pdf','png','jpg','jpeg','webp')
    WHEN 'encargado_taller' THEN r.ruta_valida AND r.ext IN ('emb','dst','svg','ai','dxf','pdf','png','jpg','jpeg','webp')
    WHEN 'tienda' THEN r.ruta_valida AND NOT r.es_version AND r.ext IN ('pdf','png','jpg','jpeg','webp')
    ELSE false
  END
  FROM (SELECT
    lower(substring(p_ruta FROM '\.([^./]+)$')) AS ext,
    p_ruta ~ '^clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/v[0-9]+/' AS es_version,
    p_ruta ~ '^(clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/(ref|v[0-9]+)|pedidos/[0-9a-f-]{36}/partidas/[0-9a-f-]{36})/[^/]' AS ruta_valida
  ) r;
$$;

REVOKE EXECUTE ON FUNCTION public.puede_subir_archivo(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.puede_subir_archivo(TEXT) TO authenticated, service_role;

-- storage.objects ya trae RLS activado en Supabase.
CREATE POLICY taller_archivos_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'taller-archivos'
         AND ((SELECT public.rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
              OR ((SELECT public.rol_actual()) = 'operario'
                  AND public.archivo_visible_para_operario(name))));
CREATE POLICY taller_archivos_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'taller-archivos' AND public.puede_subir_archivo(name));
-- Sobrescribir: solo admin y encargado. tienda sube un archivo nuevo.
CREATE POLICY taller_archivos_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'taller-archivos'
         AND (SELECT public.rol_actual()) IN ('admin', 'encargado_taller'))
  WITH CHECK (bucket_id = 'taller-archivos'
              AND (SELECT public.rol_actual()) IN ('admin', 'encargado_taller')
              AND public.puede_subir_archivo(name));
CREATE POLICY taller_archivos_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'taller-archivos' AND (SELECT public.rol_actual()) = 'admin');

COMMIT;
