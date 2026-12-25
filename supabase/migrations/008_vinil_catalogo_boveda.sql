-- =============================================================================
-- 008_vinil_catalogo_boveda.sql — Ajuste 2D
--   A) Servicio "Corte de vinil".
--   B) Bóveda en solo lectura para el operario: diseños activos y su versión
--      vigente. Sigue sin acceso a la tabla clientes.
--   C) Catálogo de fotos de productos.
-- =============================================================================

BEGIN;

-- =============================================================================
-- A) Corte de vinil
-- =============================================================================
ALTER TABLE public.disenos_boveda
  DROP CONSTRAINT disenos_boveda_tipo_servicio_check,
  ADD CONSTRAINT disenos_boveda_tipo_servicio_check
    CHECK (tipo_servicio IN ('bordado', 'laser', 'vinil'));

ALTER TABLE public.partidas_pedido
  DROP CONSTRAINT partidas_pedido_servicio_check,
  ADD CONSTRAINT partidas_pedido_servicio_check
    CHECK (servicio IN ('bordado', 'laser', 'vinil')),
  DROP CONSTRAINT partidas_pedido_estacion_asignada_check,
  ADD CONSTRAINT partidas_pedido_estacion_asignada_check
    CHECK (estacion_asignada IN ('bordado', 'laser', 'vinil'));

ALTER TABLE public.perfiles_usuarios
  DROP CONSTRAINT perfiles_usuarios_estacion_principal_check,
  ADD CONSTRAINT perfiles_usuarios_estacion_principal_check
    CHECK (estacion_principal IN ('bordado', 'laser', 'vinil', 'ambas', 'todas', 'ninguna'));

-- =============================================================================
-- B) Bóveda para el operario
-- =============================================================================

-- Único acceso del operario a los nombres de clientes en la bóveda: sin
-- teléfono, correo, dirección ni crédito.
CREATE FUNCTION public.clientes_de_boveda()
RETURNS TABLE (id UUID, nombre_contacto TEXT, nombre_empresa TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.nombre_contacto, c.nombre_empresa
    FROM clientes c
   WHERE c.eliminado_en IS NULL AND usuario_activo()
   ORDER BY c.nombre_contacto, c.id;
$$;

-- Diseños que el operario puede abrir. Los de sus trabajos asignados se
-- conservan aunque el cliente se haya dado de baja: el pedido sigue en curso.
CREATE FUNCTION public.disenos_para_operario()
RETURNS TABLE (diseno_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.id
    FROM disenos_boveda d
    JOIN clientes c ON c.id = d.cliente_id
   WHERE d.eliminado_en IS NULL AND c.eliminado_en IS NULL AND rol_actual() = 'operario'
  UNION
  SELECT m.diseno_id FROM mis_disenos_operario() m;
$$;

REVOKE EXECUTE ON FUNCTION public.clientes_de_boveda(), public.disenos_para_operario() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clientes_de_boveda(), public.disenos_para_operario() TO authenticated, service_role;

ALTER POLICY disenos_select ON public.disenos_boveda
  USING ((SELECT rol_actual()) = 'admin'
         OR ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
         OR ((SELECT rol_actual()) = 'operario'
             AND id IN (SELECT o.diseno_id FROM disenos_para_operario() o)));

-- Solo la vigente: nunca se produce con un archivo obsoleto.
ALTER POLICY versiones_select ON public.versiones_diseno
  USING ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
         OR ((SELECT rol_actual()) = 'operario' AND es_vigente
             AND diseno_id IN (SELECT o.diseno_id FROM disenos_para_operario() o)));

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
             JOIN versiones_diseno v ON v.diseno_id = o.diseno_id AND v.es_vigente
            WHERE p_ruta IN (v.archivo_produccion_path, v.vista_previa_path));
$$;

-- =============================================================================
-- C) Catálogo de fotos de productos
-- =============================================================================
CREATE TABLE public.catalogo_fotos (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre         TEXT NOT NULL CHECK (trim(nombre) <> ''),
  tipo_producto  TEXT NOT NULL CHECK (trim(tipo_producto) <> ''),
  -- Solo su carpeta: una foto del catálogo no puede apuntar a archivos de clientes.
  foto_path      TEXT NOT NULL CHECK (foto_path LIKE 'catalogo/%'),
  subido_por     UUID REFERENCES public.perfiles_usuarios (id),
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  eliminado_en   TIMESTAMPTZ NULL
);

CREATE INDEX idx_catalogo_fotos_subido_por ON public.catalogo_fotos (subido_por);

ALTER TABLE public.catalogo_fotos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.catalogo_fotos FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.catalogo_fotos TO authenticated;
GRANT ALL ON public.catalogo_fotos TO service_role;

CREATE POLICY catalogo_select ON public.catalogo_fotos FOR SELECT TO authenticated
  USING ((SELECT rol_actual()) = 'admin' OR ((SELECT usuario_activo()) AND eliminado_en IS NULL));
CREATE POLICY catalogo_insert ON public.catalogo_fotos FOR INSERT TO authenticated
  WITH CHECK ((SELECT rol_actual()) IN ('admin', 'tienda', 'encargado_taller')
              AND eliminado_en IS NULL
              AND subido_por = (SELECT auth.uid()));
CREATE POLICY catalogo_update_admin ON public.catalogo_fotos FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) = 'admin') WITH CHECK ((SELECT rol_actual()) = 'admin');
CREATE POLICY catalogo_update_personal ON public.catalogo_fotos FOR UPDATE TO authenticated
  USING ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL)
  WITH CHECK ((SELECT rol_actual()) IN ('tienda', 'encargado_taller') AND eliminado_en IS NULL);

-- Igual que en 002, más catalogo/{uuid}/{uuid}.{ext}: ahí solo van imágenes.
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
    ELSE false
  END
  FROM (SELECT
    rol_actual() AS rol,
    lower(substring(p_ruta FROM '\.([^./]+)$')) AS ext,
    p_ruta ~ '^clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/v[0-9]+/' AS es_version,
    p_ruta ~ '^(clientes/[0-9a-f-]{36}/disenos/[0-9a-f-]{36}/(ref|v[0-9]+)|pedidos/[0-9a-f-]{36}/partidas/[0-9a-f-]{36})/[^/]' AS ruta_valida
  ) r;
$$;

-- =============================================================================
-- D) La bitácora describe las medidas de un solo lado igual que las pantallas
-- =============================================================================
CREATE OR REPLACE FUNCTION public.texto_ubicaciones(p_ubicaciones JSONB)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT COALESCE(string_agg(
           (u->>'ubicacion')
           || CASE
                WHEN u->>'ancho' IS NOT NULL AND u->>'alto' IS NOT NULL
                  THEN ' ' || (u->>'ancho') || ' × ' || (u->>'alto') || ' ' || COALESCE(u->>'unidad', '')
                WHEN u->>'ancho' IS NOT NULL
                  THEN ' ' || concat_ws(' ', u->>'ancho', u->>'unidad') || ' de ancho × proporcional'
                WHEN u->>'alto' IS NOT NULL
                  THEN ' ' || concat_ws(' ', u->>'alto', u->>'unidad') || ' de alto × proporcional'
                ELSE '' END
           || CASE WHEN u->>'instrucciones' IS NOT NULL THEN ' [' || (u->>'instrucciones') || ']' ELSE '' END,
           '; ' ORDER BY u->>'ubicacion', u->>'id'), 'ninguna')
    FROM jsonb_array_elements(p_ubicaciones) u;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
