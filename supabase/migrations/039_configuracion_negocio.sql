-- =============================================================================
-- 039 · Configuración del negocio
--
-- Una sola fila con el nombre comercial, la nota del PDF Cliente y los textos de WhatsApp.
-- No guarda precios ni clientes: la lee cualquier usuario activo y solo la cambia un administrador.
-- =============================================================================
BEGIN;

CREATE TABLE public.configuracion_negocio (
  -- Solo admite `true`: no puede haber una segunda fila.
  id                         BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  nombre_negocio             TEXT NOT NULL DEFAULT 'Gestión Taller'
                             CHECK (nombre_negocio = trim(nombre_negocio) AND length(nombre_negocio) BETWEEN 1 AND 80),
  plantilla_whatsapp_cliente TEXT NOT NULL
                             CHECK (trim(plantilla_whatsapp_cliente) <> '' AND length(plantilla_whatsapp_cliente) <= 2000),
  plantilla_whatsapp_listo   TEXT NOT NULL
                             CHECK (trim(plantilla_whatsapp_listo) <> '' AND length(plantilla_whatsapp_listo) <= 2000),
  nota_pdf_cliente           TEXT NULL
                             CHECK (trim(nota_pdf_cliente) <> '' AND length(nota_pdf_cliente) <= 500),
  actualizado_en             TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_configuracion_negocio_actualizado
  BEFORE UPDATE ON public.configuracion_negocio
  FOR EACH ROW EXECUTE FUNCTION public.marcar_actualizado_en();

-- Los mismos textos que `Restaurar texto sugerido` (src/lib/plantillas.ts).
INSERT INTO public.configuracion_negocio (plantilla_whatsapp_cliente, plantilla_whatsapp_listo) VALUES (
'Hola, {cliente}:

Te compartimos el detalle de tu pedido {folio}:
{productos}

Total: {total}
Anticipo para empezar: {anticipo}
Saldo pendiente: {saldo}

Fecha de entrega: {fecha}
Entrega: {entrega}

En el PDF van todos los detalles. Cualquier duda, con gusto te ayudamos.
{negocio}',
'¡Hola, {cliente}! Tu pedido {folio} ya está listo.

Saldo pendiente: {saldo}
Entrega: {entrega}

¡Gracias!
{negocio}');

ALTER TABLE public.configuracion_negocio ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.configuracion_negocio FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.configuracion_negocio TO authenticated;
GRANT ALL ON public.configuracion_negocio TO service_role;

CREATE POLICY configuracion_negocio_select ON public.configuracion_negocio
  FOR SELECT TO authenticated USING ((SELECT usuario_activo()));
-- El rol va en WITH CHECK: así quien no es administrador recibe un error (42501). En USING, su cambio
-- se ignoraría sin avisar.
CREATE POLICY configuracion_negocio_update ON public.configuracion_negocio
  FOR UPDATE TO authenticated
  USING ((SELECT usuario_activo()))
  WITH CHECK ((SELECT rol_actual()) = 'admin');

COMMIT;

NOTIFY pgrst, 'reload schema';
