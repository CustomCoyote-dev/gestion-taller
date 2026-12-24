-- =============================================================================
-- 001_schema_base.sql — Hito 1A
-- Esquema base según la Sección 3 de REGLAS_DEL_SISTEMA.md
--
-- IMPORTANTE: ejecutar 002_rls_y_storage.sql inmediatamente después. Hasta
-- entonces las tablas no tienen Row Level Security.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 3.1 sucursales
-- -----------------------------------------------------------------------------
CREATE TABLE public.sucursales (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     TEXT NOT NULL,
  tipo       TEXT NOT NULL CHECK (tipo IN ('tienda', 'taller', 'mixta')),
  direccion  TEXT,
  telefono   TEXT,
  activa     BOOLEAN NOT NULL DEFAULT true,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3.2 perfiles_usuarios (1:1 con auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE public.perfiles_usuarios (
  id                  UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  nombre_completo     TEXT NOT NULL,
  rol                 TEXT NOT NULL
                      CHECK (rol IN ('admin', 'tienda', 'encargado_taller', 'operario')),
  estacion_principal  TEXT NOT NULL DEFAULT 'ninguna'
                      CHECK (estacion_principal IN ('bordado', 'laser', 'ambas', 'ninguna')),
  sucursal_id         UUID REFERENCES public.sucursales (id),
  activo              BOOLEAN NOT NULL DEFAULT true,
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3.3 clientes (datos comerciales, SIN datos fiscales)
-- -----------------------------------------------------------------------------
CREATE TABLE public.clientes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre_contacto     TEXT NOT NULL,
  nombre_empresa      TEXT,
  telefono            TEXT,
  correo              TEXT,
  direccion_entrega   TEXT,
  notas_generales     TEXT,
  requiere_factura    BOOLEAN NOT NULL DEFAULT false,
  credito_autorizado  BOOLEAN NOT NULL DEFAULT false,
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
  eliminado_en        TIMESTAMPTZ NULL
);

-- -----------------------------------------------------------------------------
-- 3.4 clientes_fiscales (SENSIBLE — CFDI 4.0, 1:1 con clientes)
-- -----------------------------------------------------------------------------
CREATE TABLE public.clientes_fiscales (
  cliente_id             UUID PRIMARY KEY REFERENCES public.clientes (id) ON DELETE CASCADE,
  rfc                    TEXT CHECK (rfc ~ '^[A-ZÑ&0-9]{12,13}$'),
  razon_social           TEXT,
  cp_fiscal              TEXT CHECK (cp_fiscal ~ '^[0-9]{5}$'),
  regimen_fiscal         TEXT,
  uso_cfdi               TEXT,
  metodo_pago_preferido  TEXT CHECK (metodo_pago_preferido IN ('PUE', 'PPD')),
  forma_pago_preferida   TEXT,
  actualizado_en         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3.5 disenos_boveda
-- -----------------------------------------------------------------------------
CREATE TABLE public.disenos_boveda (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id              UUID NOT NULL REFERENCES public.clientes (id),
  nombre_diseno           TEXT NOT NULL,
  tipo_servicio           TEXT NOT NULL CHECK (tipo_servicio IN ('bordado', 'laser')),
  imagen_referencia_path  TEXT,
  creado_en               TIMESTAMPTZ NOT NULL DEFAULT now(),
  eliminado_en            TIMESTAMPTZ NULL
);

-- -----------------------------------------------------------------------------
-- 3.6 versiones_diseno
-- -----------------------------------------------------------------------------
CREATE TABLE public.versiones_diseno (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  diseno_id                   UUID NOT NULL REFERENCES public.disenos_boveda (id),
  numero_version              INT NOT NULL CHECK (numero_version > 0),
  es_vigente                  BOOLEAN NOT NULL DEFAULT false,
  archivo_produccion_path     TEXT,
  archivo_produccion_nombre   TEXT,
  vista_previa_path           TEXT,
  -- Bordado
  conteo_puntadas             INT,
  ancho_valor                 NUMERIC,
  alto_valor                  NUMERIC,
  unidad_medida               TEXT CHECK (unidad_medida IN ('cm', 'in')),
  secuencia_hilos             JSONB,
  estado_ponchador            TEXT NOT NULL DEFAULT 'no_aplica'
                              CHECK (estado_ponchador IN ('no_aplica', 'por_enviar', 'enviado',
                                                          'recibido_por_revisar', 'aprobado')),
  fecha_envio_ponchador       TIMESTAMPTZ,
  -- Láser
  vector_validado             BOOLEAN NOT NULL DEFAULT false,
  perfil_material_parametros  JSONB,
  -- Comunes
  notas_tecnicas              TEXT,
  subido_por                  UUID REFERENCES public.perfiles_usuarios (id),
  creado_en                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (diseno_id, numero_version)
);

-- Garantiza a nivel de motor que un diseño tenga como máximo una versión vigente.
CREATE UNIQUE INDEX idx_version_vigente_unica
  ON public.versiones_diseno (diseno_id) WHERE es_vigente = true;

-- -----------------------------------------------------------------------------
-- 3.7 pedidos (operativo — SIN precios ni datos fiscales)
-- -----------------------------------------------------------------------------
CREATE SEQUENCE public.pedidos_folio_seq START 1;

CREATE TABLE public.pedidos (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio                     TEXT NOT NULL UNIQUE,  -- lo asigna trg_pedidos_folio
  cliente_id                UUID NOT NULL REFERENCES public.clientes (id),
  sucursal_origen_id        UUID REFERENCES public.sucursales (id),
  sucursal_produccion_id    UUID REFERENCES public.sucursales (id),
  creado_por                UUID REFERENCES public.perfiles_usuarios (id),
  fecha_compromiso          TIMESTAMPTZ NOT NULL,
  prioridad                 TEXT NOT NULL DEFAULT 'normal'
                            CHECK (prioridad IN ('baja', 'normal', 'alta', 'urgente')),
  orden_cola                INT NOT NULL DEFAULT 0,
  estado_general            TEXT NOT NULL DEFAULT 'cotizacion'
                            CHECK (estado_general IN ('cotizacion', 'en_preparacion',
                                                      'listo_para_producir', 'en_produccion',
                                                      'control_calidad', 'listo_entrega',
                                                      'entregado', 'cancelado')),
  aprobacion_cliente        BOOLEAN NOT NULL DEFAULT false,
  aprobado_por_nombre       TEXT,
  fecha_aprobacion          TIMESTAMPTZ,
  version_orden             INT NOT NULL DEFAULT 1,
  tiene_cambios_pendientes  BOOLEAN NOT NULL DEFAULT false,
  ultima_modificacion_en    TIMESTAMPTZ NOT NULL DEFAULT now(),
  creado_en                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  eliminado_en              TIMESTAMPTZ NULL
);

ALTER SEQUENCE public.pedidos_folio_seq OWNED BY public.pedidos.folio;

-- -----------------------------------------------------------------------------
-- 3.8 pedidos_financiero (SENSIBLE — 1:1 con pedidos)
-- -----------------------------------------------------------------------------
CREATE TABLE public.pedidos_financiero (
  pedido_id           UUID PRIMARY KEY REFERENCES public.pedidos (id) ON DELETE CASCADE,
  subtotal            NUMERIC(12,2) NOT NULL DEFAULT 0,
  iva                 NUMERIC(12,2) NOT NULL DEFAULT 0,
  total               NUMERIC(12,2) NOT NULL DEFAULT 0,
  anticipo_requerido  NUMERIC(12,2) NOT NULL DEFAULT 0,
  anticipo_pagado     NUMERIC(12,2) NOT NULL DEFAULT 0,  -- siempre calculado desde pagos_pedido
  saldo_pendiente     NUMERIC(12,2) GENERATED ALWAYS AS (GREATEST(total - anticipo_pagado, 0)) STORED,
  actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3.9 pagos_pedido (SENSIBLE)
-- -----------------------------------------------------------------------------
CREATE TABLE public.pagos_pedido (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id     UUID NOT NULL REFERENCES public.pedidos (id),
  monto         NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  metodo_pago   TEXT NOT NULL
                CHECK (metodo_pago IN ('efectivo', 'transferencia', 'tarjeta', 'cheque', 'otro')),
  referencia    TEXT,
  notas         TEXT,
  recibido_por  UUID REFERENCES public.perfiles_usuarios (id),
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3.10 partidas_pedido (operativo — SIN precios)
-- -----------------------------------------------------------------------------
CREATE TABLE public.partidas_pedido (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id                  UUID NOT NULL REFERENCES public.pedidos (id),
  tipo_producto              TEXT NOT NULL,
  servicio                   TEXT NOT NULL CHECK (servicio IN ('bordado', 'laser')),
  estacion_asignada          TEXT NOT NULL CHECK (estacion_asignada IN ('bordado', 'laser')),
  descripcion_producto       TEXT,
  foto_producto_path         TEXT,
  matriz_tallas_colores      JSONB,
  cantidad_total_piezas      INT NOT NULL DEFAULT 0 CHECK (cantidad_total_piezas >= 0),
  lista_personalizacion      JSONB,
  -- Carril A: semáforo de arte
  estado_arte                TEXT NOT NULL DEFAULT 'pendiente'
                             CHECK (estado_arte IN ('pendiente', 'en_ponchador', 'por_revisar', 'listo')),
  -- Carril B: semáforo de piezas
  origen_mercancia           TEXT NOT NULL
                             CHECK (origen_mercancia IN ('inventario_propio', 'compra_proveedor', 'trae_cliente')),
  estado_piezas              TEXT NOT NULL DEFAULT 'por_pedir'
                             CHECK (estado_piezas IN ('por_pedir', 'pedido_en_camino', 'esperando_cliente',
                                                      'recibido_parcial', 'completo_en_taller')),
  cantidad_piezas_recibidas  INT NOT NULL DEFAULT 0 CHECK (cantidad_piezas_recibidas >= 0),
  notas_recepcion            TEXT,
  -- Ejecución en taller
  operario_asignado_id       UUID REFERENCES public.perfiles_usuarios (id),
  estado_produccion          TEXT NOT NULL DEFAULT 'en_espera'
                             CHECK (estado_produccion IN ('en_espera', 'en_proceso',
                                                          'pausado_con_problema', 'terminado')),
  primera_pieza_verificada   BOOLEAN NOT NULL DEFAULT false,
  merma_piezas               INT NOT NULL DEFAULT 0 CHECK (merma_piezas >= 0),
  notas_merma                TEXT,
  creado_en                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  eliminado_en               TIMESTAMPTZ NULL
);

-- -----------------------------------------------------------------------------
-- 3.11 partidas_precios (SENSIBLE — 1:1 con partidas_pedido)
-- -----------------------------------------------------------------------------
CREATE TABLE public.partidas_precios (
  partida_id        UUID PRIMARY KEY REFERENCES public.partidas_pedido (id) ON DELETE CASCADE,
  precio_unitario   NUMERIC(12,2) NOT NULL DEFAULT 0,
  subtotal_partida  NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- -----------------------------------------------------------------------------
-- 3.12 ubicaciones_partida
-- -----------------------------------------------------------------------------
CREATE TABLE public.ubicaciones_partida (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partida_id                 UUID NOT NULL REFERENCES public.partidas_pedido (id) ON DELETE CASCADE,
  ubicacion                  TEXT NOT NULL,
  version_diseno_id          UUID REFERENCES public.versiones_diseno (id),
  ancho_solicitado           NUMERIC,
  alto_solicitado            NUMERIC,
  unidad_medida              TEXT CHECK (unidad_medida IN ('cm', 'in')),
  instrucciones_especificas  TEXT
);

-- -----------------------------------------------------------------------------
-- 3.13 bitacora_actividad y solicitudes_cambio
-- -----------------------------------------------------------------------------
CREATE TABLE public.bitacora_actividad (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id         UUID REFERENCES public.pedidos (id),
  usuario_id        UUID REFERENCES public.perfiles_usuarios (id),
  tipo_evento       TEXT NOT NULL
                    CHECK (tipo_evento IN ('nota_turno', 'cambio_estado', 'archivo_subido',
                                           'aprobacion', 'alerta_problema', 'edicion_produccion')),
  mensaje           TEXT,
  datos_anteriores  JSONB,
  datos_nuevos      JSONB,
  creado_en         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.bitacora_actividad IS
  'La lee encargado_taller: nunca guardar datos fiscales en mensaje, datos_anteriores ni datos_nuevos.';

CREATE TABLE public.solicitudes_cambio (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id           UUID NOT NULL REFERENCES public.pedidos (id),
  solicitado_por      UUID REFERENCES public.perfiles_usuarios (id),
  descripcion_cambio  TEXT NOT NULL,
  estado              TEXT NOT NULL DEFAULT 'pendiente_revisar'
                      CHECK (estado IN ('pendiente_revisar', 'aceptado_por_taller', 'rechazado')),
  revisado_por        UUID REFERENCES public.perfiles_usuarios (id),
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
  revisado_en         TIMESTAMPTZ
);

-- -----------------------------------------------------------------------------
-- Índices de apoyo (llaves foráneas y consultas del Pizarrón)
-- -----------------------------------------------------------------------------
CREATE INDEX idx_disenos_cliente       ON public.disenos_boveda (cliente_id);
CREATE INDEX idx_pedidos_cliente       ON public.pedidos (cliente_id);
CREATE INDEX idx_pedidos_estado_fecha  ON public.pedidos (estado_general, fecha_compromiso)
  WHERE eliminado_en IS NULL;
CREATE INDEX idx_pagos_pedido          ON public.pagos_pedido (pedido_id);
CREATE INDEX idx_partidas_pedido       ON public.partidas_pedido (pedido_id);
CREATE INDEX idx_partidas_operario     ON public.partidas_pedido (operario_asignado_id);
CREATE INDEX idx_ubicaciones_partida   ON public.ubicaciones_partida (partida_id);
CREATE INDEX idx_ubicaciones_version   ON public.ubicaciones_partida (version_diseno_id);
CREATE INDEX idx_bitacora_pedido       ON public.bitacora_actividad (pedido_id, creado_en DESC);
CREATE INDEX idx_solicitudes_pedido    ON public.solicitudes_cambio (pedido_id);

-- =============================================================================
-- Funciones y triggers
-- Los que escriben en OTRA tabla son SECURITY DEFINER: deben funcionar aunque
-- el RLS del usuario que los dispara no le permita tocar esa tabla.
-- =============================================================================

-- Folio automático PED-0001. Siempre lo asigna la base; no se acepta del cliente.
CREATE FUNCTION public.asignar_folio_pedido()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_numero TEXT := nextval('public.pedidos_folio_seq')::TEXT;
BEGIN
  -- GREATEST evita que lpad recorte el número a partir del pedido 10000.
  NEW.folio := 'PED-' || lpad(v_numero, GREATEST(4, length(v_numero)), '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pedidos_folio
  BEFORE INSERT ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.asignar_folio_pedido();

-- actualizado_en en tablas 1:1
CREATE FUNCTION public.marcar_actualizado_en()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.actualizado_en := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_clientes_fiscales_actualizado
  BEFORE UPDATE ON public.clientes_fiscales
  FOR EACH ROW EXECUTE FUNCTION public.marcar_actualizado_en();

CREATE TRIGGER trg_pedidos_financiero_actualizado
  BEFORE UPDATE ON public.pedidos_financiero
  FOR EACH ROW EXECUTE FUNCTION public.marcar_actualizado_en();

-- a) pedidos.ultima_modificacion_en -------------------------------------------
CREATE FUNCTION public.pedido_antes_de_actualizar()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.folio IS DISTINCT FROM OLD.folio THEN
    RAISE EXCEPTION 'El folio de un pedido no se puede modificar' USING ERRCODE = '42501';
  END IF;
  NEW.ultima_modificacion_en := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pedidos_ultima_modificacion
  BEFORE UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.pedido_antes_de_actualizar();

CREATE FUNCTION public.tocar_pedido_desde_partida()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- En INSERT, OLD es NULL; en DELETE, NEW es NULL. Si la partida cambió de
  -- pedido se actualizan ambos.
  UPDATE pedidos SET ultima_modificacion_en = now()
   WHERE id IN (OLD.pedido_id, NEW.pedido_id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_partidas_tocar_pedido
  AFTER INSERT OR UPDATE OR DELETE ON public.partidas_pedido
  FOR EACH ROW EXECUTE FUNCTION public.tocar_pedido_desde_partida();

CREATE FUNCTION public.tocar_pedido_desde_ubicacion()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE pedidos SET ultima_modificacion_en = now()
   WHERE id IN (SELECT pedido_id FROM partidas_pedido
                 WHERE id IN (OLD.partida_id, NEW.partida_id));
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_ubicaciones_tocar_pedido
  AFTER INSERT OR UPDATE OR DELETE ON public.ubicaciones_partida
  FOR EACH ROW EXECUTE FUNCTION public.tocar_pedido_desde_ubicacion();

-- b) pedidos_financiero.anticipo_pagado ---------------------------------------
-- La suma se calcula en la propia fila financiera, de modo que nadie (ni
-- siquiera admin) puede capturar a mano un anticipo distinto a sus abonos.
CREATE FUNCTION public.calcular_anticipo_pagado()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT COALESCE(SUM(monto), 0) INTO NEW.anticipo_pagado
    FROM pagos_pedido WHERE pedido_id = NEW.pedido_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_financiero_calcular_anticipo
  BEFORE INSERT OR UPDATE ON public.pedidos_financiero
  FOR EACH ROW EXECUTE FUNCTION public.calcular_anticipo_pagado();

CREATE FUNCTION public.recalcular_anticipo_desde_pagos()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    UPDATE pedidos_financiero SET actualizado_en = now() WHERE pedido_id = OLD.pedido_id;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    -- Crea la fila financiera si el abono se registró antes que los totales.
    INSERT INTO pedidos_financiero (pedido_id) VALUES (NEW.pedido_id)
    ON CONFLICT (pedido_id) DO UPDATE SET actualizado_en = now();
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_pagos_recalcular_anticipo
  AFTER INSERT OR UPDATE OR DELETE ON public.pagos_pedido
  FOR EACH ROW EXECUTE FUNCTION public.recalcular_anticipo_desde_pagos();

-- c) Promoción automática por Semáforo Dual -----------------------------------
CREATE FUNCTION public.promover_pedido_por_semaforo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE pedidos SET estado_general = 'listo_para_producir'
   WHERE id = NEW.pedido_id
     AND estado_general = 'en_preparacion'
     AND eliminado_en IS NULL;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_partidas_promover_pedido
  AFTER INSERT OR UPDATE OF estado_arte, estado_piezas, eliminado_en ON public.partidas_pedido
  FOR EACH ROW
  WHEN (NEW.estado_arte = 'listo'
        AND NEW.estado_piezas = 'completo_en_taller'
        AND NEW.eliminado_en IS NULL)
  EXECUTE FUNCTION public.promover_pedido_por_semaforo();

-- Caso inverso (Regla 4.2): las partidas ya estaban en verde cuando la
-- cotización pasa a en_preparacion. Solo aplica al venir de cotizacion, para
-- que el encargado sí pueda regresar un pedido a preparación manualmente.
CREATE FUNCTION public.promover_pedido_al_preparar()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM partidas_pedido
              WHERE pedido_id = NEW.id
                AND estado_arte = 'listo'
                AND estado_piezas = 'completo_en_taller'
                AND eliminado_en IS NULL) THEN
    NEW.estado_general := 'listo_para_producir';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_pedidos_promover_al_preparar
  BEFORE UPDATE OF estado_general ON public.pedidos
  FOR EACH ROW
  WHEN (OLD.estado_general = 'cotizacion' AND NEW.estado_general = 'en_preparacion')
  EXECUTE FUNCTION public.promover_pedido_al_preparar();

-- RPC: marcar versión vigente -------------------------------------------------
-- SECURITY INVOKER a propósito: el RLS de versiones_diseno (admin y
-- encargado_taller) decide quién puede ejecutarla con efecto.
CREATE FUNCTION public.marcar_version_vigente(p_version_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_diseno_id UUID;
BEGIN
  SELECT diseno_id INTO v_diseno_id FROM versiones_diseno WHERE id = p_version_id;

  -- Bloquea el diseño para serializar dos cambios de vigencia simultáneos.
  PERFORM 1 FROM disenos_boveda WHERE id = v_diseno_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La versión de diseño no existe o no tienes permiso para modificarla'
      USING ERRCODE = '42501';
  END IF;

  UPDATE versiones_diseno SET es_vigente = false
   WHERE diseno_id = v_diseno_id AND es_vigente AND id <> p_version_id;

  UPDATE versiones_diseno SET es_vigente = true WHERE id = p_version_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La versión de diseño no existe o no tienes permiso para modificarla'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

-- =============================================================================
-- Semilla: sucursal principal (idempotente)
-- =============================================================================
INSERT INTO public.sucursales (nombre, tipo, activa)
SELECT 'Matriz', 'mixta', true
 WHERE NOT EXISTS (SELECT 1 FROM public.sucursales WHERE nombre = 'Matriz');

COMMIT;
