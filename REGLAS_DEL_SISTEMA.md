# Documento Maestro de Especificación (`REGLAS_DEL_SISTEMA.md`)
**Sistema de Gestión de Pedidos, Producción y Bóveda de Diseños (Bordado y Grabado Láser)**

> **Cómo usar este documento:** Este archivo es la fuente única de verdad del proyecto. Cada vez que un agente de desarrollo (Claude) construya o modifique un módulo, debe leer este documento y ceñirse **estrictamente al Hito / Fase solicitada** sin alterar reglas de negocio, esquema de seguridad ni módulos fuera de alcance.

---

## 1. Resumen Ejecutivo y Arquitectura Técnica

### Propósito del sistema
Eliminar la pérdida de información ("teléfono descompuesto") entre mostrador (turnos rotativos), encargado de taller, ponchador externo y operarios de máquina mediante un **registro único vivo** del cual nacen automáticamente la cotización del cliente, la hoja de producción y el control de versiones de archivos.

### Servicios que cubre el taller
* **Bordado personalizado:** Gorras, camisas, chamarras y prendas textiles.
* **Grabado láser:** Termos, llaveros, destapadores y promocionales rígidos.
* **Corte de vinil:** Vinil textil, vinil adhesivo y rotulación personalizada.

### Stack tecnológico fijo (Nube administrada, cero mantenimiento de servidor)
* **Frontend:** **Vite + React + TypeScript + Tailwind CSS + shadcn/ui + React Router + TanStack Query**.
* **PWA:** `vite-plugin-pwa` (instalable en iOS, Android, Windows y Mac, con indicador claro de pérdida de conexión).
* **Compresión de imágenes en cliente:** Compresión automática en el navegador antes de subir fotos de productos/referencias (máx. 1200 px de lado mayor, formato WebP/JPEG, ~300 KB máx.) para proteger la cuota de almacenamiento.
* **Backend, Base de Datos, Autenticación y Almacenamiento:** **Supabase** (PostgreSQL + Auth + Storage privado con URLs firmadas + Edge Functions para creación de usuarios).
* **Alojamiento Web:** **Vercel** con dos entornos obligatorios: `pruebas` (preview/staging) y `producción`.
* **Preparación multi-sucursal:** La base de datos incluye la tabla `sucursales` desde el día uno. Mientras opere un solo local, el selector de sucursal permanece oculto en la interfaz y asigna por defecto la sucursal principal (`Matriz`).

---

## 2. Roles de Usuario y Matriz de Seguridad (RBAC + RLS)

Todas las tablas y archivos en Supabase deben tener **Row Level Security (RLS)** activado. Ningún dato de cliente, presupuesto o archivo `.EMB` debe ser accesible públicamente sin sesión iniciada (salvo una vista acotada por token único para aprobación del cliente si se habilita en Fase 2).

> **Regla crítica de blindaje de columnas:** En PostgreSQL, RLS filtra filas, no columnas. Por ello, los datos fiscales (`clientes_fiscales`) y los datos económicos (`pedidos_financiero`, `partidas_precios`, `pagos_pedido`) viven en **tablas separadas** con políticas RLS propias que bloquean por completo al rol `operario`. Así es técnicamente imposible filtrar precios o RFC al navegador del operario.

> **Tres roles visibles:** *Administrador*, *Tienda* y *Taller*. *Taller* es el rol `operario` de la base, con todo su RLS. `encargado_taller` ya no se asigna (lo impiden la base y la app); las cuentas que lo tienen siguen funcionando y se ven como *Taller (encargado)*.

| Módulo / Acción | Administrador (`admin`) | Tienda / Mostrador (`tienda`) | Encargado, solo cuentas anteriores (`encargado_taller`) | Taller (`operario`) |
| :--- | :---: | :---: | :---: | :---: |
| Gestionar usuarios, sucursales y catálogo base | Sí | No | No | No |
| Ver/crear/editar clientes (datos comerciales) | Sí | Sí | Solo lectura | No (solo nombre/empresa en su orden) |
| Ver/crear/editar datos fiscales (`clientes_fiscales`) | Sí | Sí | **Nunca** | **Nunca** |
| Ver precios, totales, anticipos y abonos | Sí | Sí | Solo lectura (opcional) | **Nunca** |
| Crear cotizaciones y levantar pedidos nuevos | Sí | Sí | Sí | No |
| Agregar o quitar productos (nadie ha empezado el pedido) | Sí | Sí | Sí | No |
| Editar especificaciones cuando el pedido está *En curso* | Sí | **No** (solo Solicitud de Cambio) | Sí (registrado en bitácora con diff) | No |
| Subir/versionar `.EMB` y marcar versión vigente | Sí | Solo subir logo fuente | Sí | Sí: `.emb .dst .svg .ai .dxf` y vista previa. No elimina versiones |
| Crear un diseño en la Bóveda (con su ponchado o pendiente) | Sí | Sí, siempre pendiente de ponchado | Sí | Sí, con su referencia. No lo edita ni lo elimina |
| Renombrar, reemplazar o quitar un tag en todos los diseños (RPC `cambiar_tag`) | Sí | No | No | No |
| Completar un código Madeira que falte (RPC `completar_codigo_madeira`) | Sí | No | Sí | Sí, sin `UPDATE` directo |
| Recibir avisos en la campana (solo los propios) | Sí | Sí | Sí | Sí, sin cliente ni precios |
| Mover el pedido en el taller (semáforos, `Urgente`, participantes, avance) | Sí | No | Sí | `Empezar`, avance y `Pendiente por…` |
| Entregar un pedido que está *Listo para entregar* | Sí | Sí | Sí | No |
| Ver los pedidos del taller y reportar avance | Sí | No | Sí | Todos los del taller |
| Eliminar registros (borrado lógico `eliminado_en`) | Sí | No | No | No |
| Eliminar un pedido (RPC `eliminar_pedido`, borrado lógico) | Sí | Solo cancelado y sin abonos | No | No |

---

## 3. Modelo de Base de Datos (PostgreSQL / Supabase)

> **Convenciones globales:**
> * Todas las tablas usan `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
> * Las tablas principales (`clientes`, `disenos_boveda`, `pedidos`, `partidas_pedido`) incluyen `eliminado_en TIMESTAMPTZ NULL` para **borrado lógico** exclusivo de `admin` (excepción: Tienda elimina pedidos cancelados sin abonos con `eliminar_pedido`, migración `033`). Las consultas estándar filtran `eliminado_en IS NULL`.
> * Todas las fechas/horas usan `TIMESTAMPTZ DEFAULT now()`.

### 3.1 `sucursales`
* `id` (UUID, PK)
* `nombre` (TEXT NOT NULL — ej. *"Matriz"*, *"Taller Norte"*)
* `tipo` (TEXT CHECK: `tienda` | `taller` | `mixta`)
* `direccion` (TEXT), `telefono` (TEXT), `activa` (BOOLEAN DEFAULT true), `creado_en`

### 3.2 `perfiles_usuarios` (vinculada a `auth.users`)
* `id` (UUID, PK, FK → `auth.users.id` ON DELETE CASCADE)
* `nombre_completo` (TEXT NOT NULL)
* `rol` (TEXT NOT NULL CHECK: `admin` | `tienda` | `encargado_taller` | `operario`)
* `estacion_principal` (TEXT NOT NULL DEFAULT `'ninguna'` CHECK: `bordado` | `laser` | `vinil` | `ambas` | `todas` | `ninguna`)
* `sucursal_id` (UUID, FK → `sucursales.id`)
* `activo` (BOOLEAN DEFAULT true — permite desactivar personal rotativo sin perder su historial en bitácora)
* `creado_en`
* **Regla de creación:** La creación de nuevos usuarios desde el panel Admin se realiza mediante la **Supabase Edge Function** `crear-usuario` (usando `service_role` y validando que el solicitante tenga rol `admin`), para no cerrar la sesión del administrador.

### 3.3 `clientes` (Datos comerciales y entrega)
* `id`, `nombre_empresa` (TEXT), `nombre_contacto` (TEXT) — al menos uno con texto; se muestra primero la empresa, `telefono` (TEXT), `correo` (TEXT)
* `direccion_entrega` (TEXT), `notas_generales` (TEXT)
* `requiere_factura` (BOOLEAN DEFAULT false — oculto en la app hasta la Fase 3)
* `credito_autorizado` (BOOLEAN DEFAULT false — configurable solo por `admin` para exentar anticipo obligatorio en Release Gate)
* `es_taller` (BOOLEAN — el propio taller, uno solo; sus diseños sirven para el pedido de cualquier cliente)
* `creado_en`, `eliminado_en`

### 3.4 `clientes_fiscales` (Bloque Fiscal CFDI 4.0 — tabla separada 1:1 con `clientes`)
> **RLS estricto:** Solo `admin` y `tienda`. Prohibido para `encargado_taller` y `operario`.
* `cliente_id` (UUID, PK, FK → `clientes.id` ON DELETE CASCADE)
* `rfc` (TEXT — 12 o 13 caracteres en mayúsculas)
* `razon_social` (TEXT — exacto según Constancia de Situación Fiscal)
* `cp_fiscal` (TEXT — 5 dígitos, **siempre separado** de `direccion_entrega`)
* `regimen_fiscal` (TEXT — catálogo SAT)
* `uso_cfdi` (TEXT — catálogo SAT)
* `metodo_pago_preferido` (TEXT CHECK: `PUE` | `PPD`)
* `forma_pago_preferida` (TEXT)
* `actualizado_en`

### 3.5 `disenos_boveda` (Bóveda Central de Logos — hija de `clientes`)
* `id`, `cliente_id` (UUID, FK → `clientes.id`)
* `nombre_diseno` (TEXT NOT NULL — ej. *"Logo Principal Pecho 9cm - Camisa"*)
* `tipo_servicio` (TEXT NOT NULL CHECK: `bordado` | `laser` | `vinil`)
* `imagen_referencia_path` (TEXT — ruta en bucket privado `taller-archivos`)
* `tags` (TEXT[] — agrupan por tema; la base los guarda recortados, en MAYÚSCULAS y sin repetir; solo `admin` los cambia en todos los diseños con la RPC `cambiar_tag`)
* `creado_en`, `eliminado_en`

### 3.6 `versiones_diseno` (Control de versiones de `.EMB` y vectores — hija de `disenos_boveda`)
* `id`, `diseno_id` (UUID, FK → `disenos_boveda.id`)
* `numero_version` (INT NOT NULL — `1`, `2`, `3`...)
* `es_vigente` (BOOLEAN NOT NULL DEFAULT false)
* `archivo_produccion_path` (TEXT — ruta en Storage privado para `.EMB`, `.DST`, `.SVG`, `.AI`, `.DXF`)
* `archivo_produccion_nombre` (TEXT — nombre original legible del archivo)
* `vista_previa_path` (TEXT — imagen de muestra; en láser muestra vista monocromática)
* **Campos específicos de Bordado:**
  * `conteo_puntadas` (INT)
  * `ancho_valor` (NUMERIC), `alto_valor` (NUMERIC), `unidad_medida` (TEXT CHECK: `mm` | `cm` | `in`, `mm` por defecto en la app)
  * `secuencia_hilos` (JSONB: arreglo ordenado de `[{orden, marca, codigo_hilo, nombre_color}]`)
  * `estado_ponchador` (TEXT DEFAULT `'no_aplica'` CHECK: `no_aplica` | `por_enviar` | `enviado` | `recibido_por_revisar` = *Por probar* | `esperando_cliente` | `aprobado`)
  * `fecha_envio_ponchador` (TIMESTAMPTZ)
* **Campos específicos de Grabado Láser:**
  * `vector_validado` (BOOLEAN DEFAULT false)
  * `perfil_material_parametros` (JSONB — potencia, velocidad, frecuencia o nombre de perfil)
* `notas_tecnicas` (TEXT), `subido_por` (UUID, FK → `perfiles_usuarios.id`), `creado_en`
* **Integridad obligatoria en PostgreSQL:**
  * `UNIQUE (diseno_id, numero_version)`
  * Índice único parcial: `CREATE UNIQUE INDEX idx_version_vigente_unica ON versiones_diseno (diseno_id) WHERE es_vigente = true;`
  * `eliminado_en` (TIMESTAMPTZ, borrado lógico; nunca en la vigente. Se marca con la RPC `eliminar_version_diseno`)
  * Función SQL/RPC `marcar_version_vigente(p_version_id UUID)` que desmarca la anterior y marca la nueva en una sola transacción atómica.

### 3.7 `pedidos` (Datos operativos del pedido — sin columnas de precios)
* `id` (UUID, PK)
* `folio` (TEXT UNIQUE NOT NULL — generado automáticamente vía PostgreSQL `SEQUENCE`, formato `PED-0001`)
* `cliente_id` (UUID, FK → `clientes.id`)
* `sucursal_origen_id` (UUID, FK → `sucursales.id`)
* `sucursal_produccion_id` (UUID, FK → `sucursales.id`)
* `creado_por` (UUID, FK → `perfiles_usuarios.id`)
* `fecha_compromiso` (TIMESTAMPTZ — `NULL` = por definir, en cualquier estado; se anota con la RPC `poner_fecha_entrega`)
* `prioridad` (TEXT NOT NULL DEFAULT `'normal'` CHECK: `baja` | `normal` | `alta` | `urgente`; la app solo usa `normal` y `urgente`)
* `orden_cola` (INT DEFAULT 0 — sin uso en la app)
* `estado_general` (TEXT NOT NULL DEFAULT `'cotizacion'` CHECK: `cotizacion` | `en_preparacion` | `listo_para_producir` | `en_produccion` | `control_calidad` | `listo_entrega` | `entregado` | `cancelado`)
* **Candado de Aprobación:**
  * `aprobacion_cliente` (BOOLEAN DEFAULT false)
  * `aprobado_por_nombre` (TEXT — se guarda solo: quien tiene la sesión al aprobar)
  * `fecha_aprobacion` (TIMESTAMPTZ)
  * `version_orden` (INT NOT NULL DEFAULT 1 — incrementa en cada cambio aceptado en producción)
* `tiene_cambios_pendientes` (BOOLEAN DEFAULT false — enciende alerta visual **"MODIFICADO"** en taller)
* `ultima_modificacion_en` (TIMESTAMPTZ DEFAULT now() — actualizado por trigger)
* `creado_en`, `eliminado_en`

### 3.8 `pedidos_financiero` (Datos económicos 1:1 con `pedidos` — tabla separada)
> **RLS estricto:** `admin` y `tienda` (lectura/escritura); `encargado_taller` (solo lectura opcional); **`operario` bloqueado totalmente**.
* `pedido_id` (UUID, PK, FK → `pedidos.id` ON DELETE CASCADE)
* `subtotal` (NUMERIC(12,2) DEFAULT 0)
* `iva` (NUMERIC(12,2) DEFAULT 0)
* `total` (NUMERIC(12,2) DEFAULT 0)
* `anticipo_requerido` (NUMERIC(12,2) DEFAULT 0)
* `anticipo_pagado` (NUMERIC(12,2) DEFAULT 0 — recalculado automáticamente desde `pagos_pedido`)
* `saldo_pendiente` (NUMERIC(12,2) GENERATED ALWAYS AS (GREATEST(total - anticipo_pagado, 0)) STORED)
* `actualizado_en`

### 3.9 `pagos_pedido` (Historial de abonos y anticipos — hija de `pedidos`)
> **RLS estricto:** Solo `admin` y `tienda`.
* `id`, `pedido_id` (UUID, FK → `pedidos.id`)
* `monto` (NUMERIC(12,2) NOT NULL CHECK (monto > 0))
* `metodo_pago` (TEXT NOT NULL CHECK: `efectivo` | `transferencia` | `tarjeta` | `cheque` | `otro`)
* `referencia` (TEXT), `notas` (TEXT)
* `recibido_por` (UUID, FK → `perfiles_usuarios.id`)
* `creado_en`
* **Trigger:** Al insertar/actualizar/eliminar en `pagos_pedido`, recalcula `pedidos_financiero.anticipo_pagado`.

### 3.10 `partidas_pedido` (Productos dentro de un pedido — sin columnas de precios)
* `id`, `pedido_id` (UUID, FK → `pedidos.id`)
* `tipo_producto` (TEXT NOT NULL — *Gorra, Camisa, Chamarra, Termo, Llavero, Destapador, Otro*)
* `servicio` (TEXT NOT NULL CHECK: `bordado` | `laser` | `vinil`)
* `estacion_asignada` (TEXT NOT NULL CHECK: `bordado` | `laser` | `vinil`)
* `descripcion_producto` (TEXT — tela y notas, opcional)
* `modelo` (TEXT ≤ 60, opcional; en lo que no es gorra puede traer también la marca)
* `foto_producto_path` (TEXT — ruta en Storage privado). Al cambiar marca o modelo, la base pone la foto del catálogo con el mismo tipo, marca y modelo. Una foto propia no se toca. Si el modelo tiene una foto por color (`catalogo_fotos.color`), su portada es la que no tiene color; si no hay, la negra; si no, la primera por color. Al capturar o editar un pedido, la foto es la del primer color elegido.
* `matriz_tallas_colores` (JSONB — ej. `[{"color": "Azul Marino", "XS": 0, "S": 2, "M": 5, "L": 3, "XL": 0}]` o `{"cantidad_unica": 30}`)
* `cantidad_total_piezas` (INT NOT NULL DEFAULT 0)
* `lista_personalizacion` (JSONB — lista estructurada de nombres/textos individuales)
* **Carril A — Semáforo de Arte:**
  * `estado_arte` (TEXT NOT NULL DEFAULT `'pendiente'` CHECK: `pendiente` = *Falta diseño* | `en_ponchador` | `por_revisar` = *Falta ponchado*, *Falta archivo de láser* o *Falta archivo de corte*, según el servicio | `listo`). Sale solo de los diseños elegidos; al levantar el pedido nadie lo elige
* **Carril B — Semáforo de Piezas/Material:**
  * `origen_mercancia` (TEXT NOT NULL CHECK: `inventario_propio` | `compra_proveedor` | `trae_cliente`)
  * `estado_piezas` (TEXT NOT NULL DEFAULT `'por_pedir'` CHECK: `por_pedir` | `pedido_en_camino` | `esperando_cliente` | `recibido_parcial` | `completo_en_taller`)
  * `cantidad_piezas_recibidas` (INT DEFAULT 0)
  * `notas_recepcion` (TEXT — para anotar daños/manchas al recibir prendas del cliente)
* **Ejecución en taller:**
  * `operario_asignado_id` (UUID, FK → `perfiles_usuarios.id` — solo historial; quién trabaja está en `participantes_pedido`: `pedido_id`, `usuario_id`)
  * `estado_produccion` (TEXT NOT NULL DEFAULT `'en_espera'` CHECK: `en_espera` | `en_proceso` | `pausado_con_problema` | `terminado`)
  * `revision` (TEXT CHECK: `primera_pieza` | `muestra`; `NULL` = no se pidió). Solo la pide, cambia o quita un admin (RPC `pedir_revision`)
  * `primera_pieza_verificada` (BOOLEAN DEFAULT false): la revisión pedida ya quedó aprobada
  * `merma_piezas` (INT DEFAULT 0), `notas_merma` (TEXT)
  * `avance_taller` (JSONB): conteo de piezas, bordados y nombres hechos; solo se escribe con `contar_piezas_taller` y `guardar_avance_taller`
* `creado_en`, `eliminado_en`

### 3.11 `partidas_precios` (Precios por partida 1:1 con `partidas_pedido` — tabla separada)
> **RLS estricto:** `admin` y `tienda` (lectura/escritura); `encargado_taller` (solo lectura opcional); **`operario` bloqueado totalmente**.
* `partida_id` (UUID, PK, FK → `partidas_pedido.id` ON DELETE CASCADE)
* `precio_unitario` (NUMERIC(12,2) DEFAULT 0)
* `subtotal_partida` (NUMERIC(12,2) DEFAULT 0)

### 3.12 `ubicaciones_partida` (hija de `partidas_pedido`)
* `id`, `partida_id` (UUID, FK → `partidas_pedido.id` ON DELETE CASCADE)
* `ubicacion` (TEXT NOT NULL — *Pecho izquierdo, Espalda, Manga derecha, Frente gorra, Lateral termo*, etc.)
* `tipo` (TEXT CHECK: `diseno` | `nombres` | `etiqueta`)
* `diseno_id` (UUID, FK → `disenos_boveda.id` — diseño elegido, aunque aún no tenga versión de producción; del cliente del pedido o del taller)
* `version_diseno_id` (UUID, FK → `versiones_diseno.id` — versión vigente al levantar el pedido, si existía)
* `diseno_por_enviar` (BOOLEAN — el cliente aún no manda el diseño; se quita solo al asignar uno)
* `ancho_solicitado` (NUMERIC), `alto_solicitado` (NUMERIC), `unidad_medida` (TEXT CHECK: `mm` | `cm` | `in`)
* `instrucciones_especificas` (TEXT — rotación, distancia desde cuello)
* `colores` (TEXT[] — colores de la matriz donde va; `NULL` = todas las piezas; no aplica a nombres. Su precio se cobra solo en esas piezas)

### 3.13 `bitacora_actividad` y `solicitudes_cambio`
* **`configuracion_negocio`** (`039`): una sola fila. `nombre_negocio` (1–80), `plantilla_whatsapp_cliente` y `plantilla_whatsapp_listo` (hasta 2,000), `nota_pdf_cliente` (opcional, hasta 500), `actualizado_en`. RLS: la lee cualquier usuario activo; solo `admin` la edita (los demás reciben `42501`); nadie inserta ni borra.
* **`notificaciones`** (`024`): `id`, `usuario_id` (FK), `tipo` (`pendiente_por` | `pedido_listo` | `pedido_nuevo` | `revision` | `tag_nuevo` | `esperando_fecha` | `fecha_fijada` | `prueba_ponchado` | `ponchado_pendiente`), `titulo`, `mensaje`, `enlace`, `leida_en`, `resuelta_en` (`038`; con valor: la cerró la app), `creado_en`. RLS: cada quien lee solo las suyas y lo único que puede cambiar es `leida_en`; las crea y las cierra la base.
* **`bitacora_actividad`:** `id`, `pedido_id` (FK), `usuario_id` (FK), `tipo_evento` (`nota_turno` | `cambio_estado` | `archivo_subido` | `aprobacion` | `alerta_problema` | `edicion_produccion`), `mensaje` (TEXT), `datos_anteriores` (JSONB), `datos_nuevos` (JSONB), `creado_en`.
* **`solicitudes_cambio`:** `id`, `pedido_id` (FK), `solicitado_por` (FK), `descripcion_cambio` (TEXT), `estado` (`pendiente_revisar` | `aceptado_por_taller` | `rechazado`), `revisado_por` (FK), `creado_en`, `revisado_en`, `aplicado_en` (TIMESTAMPTZ — marca cuándo el cambio aceptado fue capturado en el producto para no duplicarlo en la Hoja de Producción).

### 3.14 Storage Privado (`taller-archivos`)
* Bucket privado (no público). Toda visualización o descarga interna usa **URLs firmadas** de corta duración (15 min).
  * **Excepción aprobada (ponchador externo):** el enlace firmado al archivo de referencia incluido en la ficha del ponchador dura **7 días** para darle tiempo razonable de descargarlo sin sesión.
* Extensiones permitidas: `.emb`, `.dst`, `.svg`, `.ai`, `.dxf`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp` (permitiendo `application/octet-stream` para archivos binarios de bordado `.emb`/`.dst`).
* Estructura de carpetas:
  * `clientes/{cliente_id}/disenos/{diseno_id}/ref/...`
  * `clientes/{cliente_id}/disenos/{diseno_id}/v{num}/...`
  * `pedidos/{pedido_id}/partidas/{partida_id}/...`

---

## 4. Reglas de Negocio y Candados Automáticos

### 4.0 Los 5 estados que ve la gente
| En la app | En la base (`estado_general`) | Cómo se llega |
| :--- | :--- | :--- |
| **Cotización** | `cotizacion` | Al guardar el pedido. |
| **Por completar** | `en_preparacion` | Al aprobar (regla 1), si le falta algo. Lo completa Tienda. El taller solo ve en `Por preparar` lo que puede adelantar. |
| **Por empezar** | `listo_para_producir` | Solo, al estar completo y con fecha de entrega (regla 2). Desde aquí es del taller. |
| **En curso** | `en_produccion`, `control_calidad` | Solo: cuando alguien del taller empieza o cuenta piezas. |
| **Listo para entregar** | `listo_entrega` | Solo: al terminar el último producto, si no hay cambios por revisar. |
| **Entregado** | `entregado` | Con `Marcar entregado` (RPC `entregar_pedido`), que avisa si hay saldo pendiente. |

`Cancelado` solo aparece en el Historial, desde donde se puede eliminar. `control_calidad` se conserva por pedidos anteriores; ya no se usa.

**Flujo automático (migración `022`):**
* El estado del diseño es automático: sin elegir alguno, `pendiente` (*Falta diseño*); elegidos pero sin archivo vigente, `por_revisar` (*Falta ponchado*, *Falta archivo de láser* o *Falta archivo de corte*, según el servicio); todos con archivo vigente, `listo`. *En ponchador* solo cambia a `listo`. Que falte el diseño no detiene el pedido.
* Administrador puede corregirlo a mano en el detalle. Un `listo` puesto a mano se conserva hasta que cambie el diseño.
* Si se reabre un producto terminado de un pedido *Listo para entregar*, el pedido regresa a *En curso*.
* Cambiar una fecha ya puesta, con el pedido *En curso* o *Listo para entregar*, sube `version_orden`.

**Productos (migración `023`):** se agregan o quitan con `agregar_producto` y `quitar_producto`, solo antes de que el taller empiece. Un producto en pausa que nunca se empezó no lo impide (`024`). Un pedido nunca se queda sin productos. La base recalcula los importes, y la bitácora lo anota **sin precios**.

1. **Compuerta de liberación (*Release Gate*):** Un pedido no puede pasar de `cotizacion` a `en_preparacion` sin registrar `aprobacion_cliente = true` (y anticipo pagado ≥ `anticipo_requerido`, salvo que `clientes.credito_autorizado = true`).
2. **Promoción automática por Semáforo Dual:**
   * Una partida está lista para taller **únicamente** cuando `estado_arte = 'listo'` **Y** `estado_piezas = 'completo_en_taller'`.
   * **Al taller solo pasan pedidos completos (`029`):** `en_preparacion` pasa solo a `listo_para_producir` cuando el anticipo está cubierto (o hay crédito), **todos** los productos tienen diseño con su archivo, al menos una parte de las piezas y su lista de nombres, y ya hay fecha de entrega. Si a un pedido sin empezar le vuelve a faltar algo, regresa a `en_preparacion`. Lo ya empezado no se mueve.
   * **Cuándo se puede poner la fecha (`037`):** con todo completo, o cuando lo único que falta es el archivo del diseño o su prueba. Aplica igual para Tienda, Taller y Administrador. Si falta anticipo, piezas, lista de nombres o asignar un diseño, la base la rechaza (`faltas_para_fecha`). Con fecha y sin archivo sigue en `en_preparacion`; al quedar listo el diseño pasa solo a `listo_para_producir`.
   * **`Por preparar` (`037`):** la RPC `pedidos_por_preparar` da a Administrador, Taller y Encargado los pedidos en `en_preparacion` con archivo, prueba o fecha por resolver: folio, prioridad, fecha, productos, diseños con su estado y qué falta de Tienda. Nunca cliente, montos ni bitácora. Lo que solo espera a Tienda no aparece. Ver un pedido ahí no permite empezarlo.
   * **Carga por día (`037`):** suma los pedidos del taller y los de `en_preparacion` que ya tienen fecha. Taller recibe estos últimos de `carga_por_preparar`, solo con fecha y piezas.
3. **Sub-órdenes por estación:** Si un pedido combina **chamarras bordadas** y **termos con láser**, el pedido se ve completo en el taller, con todos sus productos. El pedido general solo puede pasar a `listo_entrega` cuando **todas** sus partidas activas están en `terminado`.
4. **Congelamiento en producción:** Si `estado_general = 'en_produccion'`, el rol `tienda` no puede modificar tallas, logos ni ubicaciones (bloqueado tanto en UI como en RLS). Debe usar **"Solicitar cambio"**, lo que activa `tiene_cambios_pendientes = true`, resalta la tarjeta en taller y exige confirmación de un administrador (o de un `encargado_taller` anterior) (incrementando `version_orden`).
5. **Versionado único en Bóveda:** Al subir un nuevo `.EMB` o vector y marcarlo como `es_vigente = true`, la función SQL desmarca automáticamente la versión anterior, conservándola en historial sin borrarla.
6. **Atajo para ponchador externo:** En partidas de bordado con arte nuevo, el botón **"Generar ficha para ponchador"** copia texto estructurado (Folio, Prenda, Ubicación, Medida exacta, Tela y enlace firmado al logo) y marca `estado_ponchador = 'enviado'` + `fecha_envio_ponchador = now()`.
7. **Primera pieza o muestra, solo si un admin la pide:** nunca viene por defecto. Con `revision` puesta, la partida no puede pasar a `terminado` sin `primera_pieza_verificada = true`, que confirma Taller. Sin `revision`, se termina directo.
8. **Empezar (Taller):** no hay paso de contar piezas. `Empezar` pasa el producto a `en_proceso`, anota a la persona y congela el pedido para tienda, aunque falten piezas.
9. **Pendiente por… (`pendiente_por`):** el taller dice qué falta y decide si sigue o pausa. Avisa a tienda y administradores, y queda en la bitácora.
10. **Campana (`notificaciones`):** avisa de `Pendiente por…`, de pedido listo (tienda y administradores) de pedido nuevo por hacer (taller) de tag nuevo en la Bóveda (administradores, si lo estrenó otra persona), de ponchado pendiente y de pedido esperando fecha (taller y administradores, una vez por pedido), de fecha fijada por el taller y de prueba que debe aprobar el cliente (tienda y administradores). `Sonido en avisos` es opcional y se guarda en cada equipo. La app la revisa cada 60 segundos. Nunca lleva cliente ni precios al taller.
    * **Se cierran solos (`038`):** la base marca como leído un aviso, para todos, cuando ya no hace falta. No lo borra, para no repetir los que van una vez por pedido.

      | Aviso | Se cierra cuando |
      |---|---|
      | `ponchado_pendiente` | El pedido sale de `en_preparacion`, se elimina o ya no espera archivo ni prueba |
      | `esperando_fecha` | Ya tiene fecha, sale de `en_preparacion` o se elimina |
      | `pedido_nuevo` | Se empieza, queda listo, se entrega, se cancela o se elimina |
      | `pedido_listo` | Se entrega, se cancela, se elimina o se reabre un producto |
      | `prueba_ponchado` | La versión vigente ya no espera al cliente o se elimina el diseño |
      | `revision` | Se verifica, se cambia o se quita la revisión; el producto se termina o se elimina; el pedido se entrega, se cancela o se elimina |
      | `pendiente_por` | Ese producto pasa a `en_proceso` o `terminado`, o se elimina; el pedido se entrega, se cancela o se elimina |
      | `tag_nuevo` | Ningún diseño activo lleva ese tag |
      | `fecha_fijada` | Nunca: solo informa y cada quien lo lee |
    * **Pantalla:** solo enseña lo pendiente; sin nada, `Estás al día`. `Ver leídos recientes` muestra los últimos 15.

---

## 5. Especificación de los Dos Documentos (PDF / Impresión)

Ambos documentos nacen de la **misma fuente de datos** para evitar contradicciones.

### Documento A: Cotización / Confirmación de pedido (Para el Cliente)
* **Encabezado:** nombre del negocio en grande (`configuracion_negocio`), logo, dirección y teléfono de la sucursal. Debajo, `Cotización` o `Confirmación de pedido` (ya aprobado), fecha de emisión, fecha de entrega, cliente y entrega.
* Detalle de partidas: foto del producto, descripción, tabla de tallas/cantidades (o lista de nombres), servicio, dibujo e imagen del diseño con su lugar y medidas con unidad explícita (`mm`/`cm`/`in`). Lo que no existe no se imprime; sin diseño dice `Diseño por definir`.
* **Totales:** siempre `Total`. `Subtotal` e `IVA` solo si hay IVA; `Anticipo requerido` si se pidió; `Pagado` y `Saldo pendiente` si ya hay pagos.
* Aviso obligatorio de tono de hilo, láser monocromático o vinil: **solo el de los servicios del pedido**. Después, la nota del administrador (`nota_pdf_cliente`), si la hay.
* **Aprobación:** quién y cuándo aprobó, o una sola línea `Firma y nombre`.
* **Hasta el final:** folio y QR discreto a `/qr/pedido/:id`.

### Documento B: Hoja de Producción (Para el Taller)
* **Privacidad absoluta:** CERO precios, totales ni datos fiscales. Tampoco teléfono ni dirección del cliente.
* **Folio gigante**, cliente, **fecha de entrega** en recuadro de alto contraste, **URGENTE** si lo es, y nombre del negocio.
* **Código QR** arriba a la derecha, con `v{version_orden}`, que abre la orden viva en la app.
* **Control de vigencia:** al pie de cada hoja, fecha/hora de impresión + `ultima_modificacion_en` + versión.
* Desglose de tallas/colores. Participantes solo si ya hay. Origen de mercancía solo si faltan piezas o hay notas de recepción.
* Foto del producto + vista previa del logo + ubicación y medidas exactas. La medida del archivo solo si no es la que se pidió.
* *Bordado:* Nombre exacto del archivo vigente, y puntadas y secuencia si están capturadas.
* *Láser:* Nombre exacto del vector vigente y perfil/parámetros de máquina si están capturados.
* Casillas en un renglón: `[ ] Primera pieza` o `[ ] Muestra` (solo si se pidió), `[ ] Terminado y revisado`, `[ ] Contado y empacado`.

### Mensajes de WhatsApp
* Salen de las plantillas de `Ajustes → Negocio y mensajes`. Antes de enviar se abre una ventana para retocar el texto; el retoque no cambia la plantilla.
* Si un dato no aplica, se quita su frase. `{anticipo}` aplica mientras no se cubra. `{saldo}` aplica en la cotización cuando ya hay un pago, y en el pedido listo mientras se deba.

---

## 6. Diseño de Interfaz (UI/UX) y Pantallas Clave

* **Simplicidad extrema (TDAH-friendly / personas no tecnológicas):**
  * **Pocos toques y cero menús anidados:** máximo 1 nivel de profundidad desde una tarjeta hasta sus acciones; sin modales apilados sobre modales.
  * **Menos texto, más señalización visual:** eliminar descripciones largas bajo títulos de página; ocultar "En línea" cuando hay conexión y mostrar alerta solo si está **"Sin conexión"**.
  * **Botones vs. Tarjetas:** botones compactos con ícono visible + 1–2 palabras y fondo/borde definido; tarjetas limpias solo para datos con indicador `›`.
  * **Buscador + Filtros estilo Mercado Libre:** barra superior compacta con campo de búsqueda + botón `Filtros` (con contador) que abre panel desplegable, más chips removibles.
  * **Mayúsculas automáticas:** normalizar a MAYÚSCULAS campos de catálogo/repetitivos (`Color`, `Talla`, `Marca/Código/Color de hilo`, `Tipo de vinil`, `RFC`). **Excepción obligatoria:** los **nombres personalizados** (`lista_personalizacion.texto`) se respetan **tal cual los escribe el cliente** (mayúsculas/minúsculas exactas para bordado/grabado).
  * **Medidas proporcionales:** al capturar ancho/alto de un logo, ofrecer candado proporcional automático (usando relación de aspecto del diseño) y permitir definir solo un lado mostrando el otro como **"Proporcional"**.
* **Responsivo y PWA:** Barra lateral colapsable en escritorio; barra inferior táctil en móvil con **máximo 4 botones fijos (sin menú "Más")**: `Pedidos`, `Bóveda`, `Clientes` y `Ajustes`; Taller solo ve `Pedidos` y `Bóveda`, agrupando las herramientas administrativas (`Usuarios`, `Sucursales`, `Negocio y mensajes`, `Catálogo de fotos`, `Diagnóstico`) en `/ajustes`.
* **Accesibilidad:** Contraste mínimo WCAG AA (4.5:1), botones claros con ícono + verbo de acción.
* **Estados obligatorios en toda pantalla:** *Vacío* (con CTA claro), *Cargando* (skeletons), *Parcial* (rojo: sigue pendiente) y *Error* (mensaje claro en español).
* **Pantallas principales:**
  1. **`Pedidos` (única sección, según el rol):**
     * *Tienda:* `Por cobrar / aprobar`, `Por completar`, `En taller`, `Para entregar`.
     * *Encargado (cuentas anteriores):* las mismas pestañas que Taller, más Calendario y el botón `Necesitan atención`.
     * *Admin:* cambia entre la vista de Tienda y la de Taller, que usa las mismas pestañas que ve Taller, más el botón `Necesitan atención`.
     * *Taller:* arriba, `Por preparar` (subir ponchado, aprobar su prueba y fijar fecha sin salir de ahí); después `Por empezar` (urgentes primero), `En curso` (con quién trabaja) y `Terminados` (hasta que se entregan), con su propia consulta, sin precios ni cliente.
     * `Historial` reúne entregados y cancelados. Todas las acciones están dentro del pedido. `/pizarron` y `/taller` llevan aquí.
  2. **Asistente de Nuevo Pedido (Wizard 3 pasos):** `Cliente → Productos → Presupuesto`, sin menús desplegables anidados dentro de los pasos. En Productos el orden es: foto y tipo (con marca y modelo, que ponen solos la foto del catálogo), servicio y quién pone la mercancía, cantidades, estado de las piezas y, al final, descripción opcional; después, en la misma tarjeta, sus ubicaciones. **Cada ubicación pide lo suyo, en este orden:** qué lleva (diseño, nombres o etiqueta), qué diseño va ahí (uno solo), dónde va (lista o dibujo) y medidas proporcionales. Los diseños nunca se eligen todos juntos para el pedido. La foto se pone con **Tomar foto** o **Galería**. El modelo se elige viéndolo en **Ver modelos**, que llena marca, modelo y foto; si tiene fotos por color, se ofrecen solo sus colores reales y `Otro color…`. Sin ellas, la paleta de 24. Los ya usados en el pedido quedan a un toque en las ubicaciones vacías.
  3. **Guía de trabajo (Taller — Tablet/Celular):** Botones grandes (≥ 48 px) y `Empezar` por producto. Cada bordado va en este orden: ubicación con diagrama; diseño con descarga, medidas, puntadas y *Secuencia de bordado*; código Madeira si falta; y piezas por color y modelo. Después, la primera pieza o la muestra si un admin la pidió, nombres uno por uno, `Pendiente por…` y `Terminar trabajo`. Cero precios.
  4. **Bóveda de Logos por Cliente:** Buscador y carpetas por cliente, con el Taller primero. La búsqueda también encuentra por nombre de diseño y por tag. `Ponchados pendientes` reúne los diseños sin archivo de producción vigente o con su prueba sin aprobar, sin mostrar cliente ni pedido. Accesible para todos los roles (Taller consulta el historial, sube versiones y marca la vigente, sin datos comerciales/fiscales). Al abrir un diseño: descarga de la versión vigente e historial.

---

## 7. Plan de Construcción por Fases e Hitos

### Fase 1 — Núcleo Operativo (dividida en 5 hitos revisables)
* **Hito 1A — Cimientos, Base de Datos y Seguridad RLS:** Proyecto Vite + React + TS + Tailwind + shadcn/ui + PWA, cliente Supabase, migraciones SQL completas (tablas, secuencias, índices, triggers, RPC de versión vigente, Storage privado y políticas RLS estrictas).
* **Hito 1B — Autenticación, Roles, Layout y Usuarios:** Login, protección de rutas por rol, navegación responsiva, Edge Function `crear-usuario` y panel Admin de usuarios/sucursales.
* **Hito 1C — Clientes y Bóveda de Diseños:** CRUD de clientes, Bóveda de diseños por cliente, subida de `.EMB`/vectores/imágenes con compresión en cliente, versionado único vigente y URLs firmadas.
* **Hito 1D — Asistente de Nuevo Pedido (Wizard 4 pasos) + Bitácora:** Levantamiento completo de pedidos, matriz de tallas/colores, abonos iniciales, conexión a Bóveda y bitácora de turno.
* **Hito 1E — Pizarrón Digital (Semáforo Dual) + Modo Operario:** Tablero con filtros, semáforos Arte/Piezas, promoción automática a `listo_para_producir`, asignación de operarios y Modo Taller móvil sin precios.

### Fase 2 — Documentos, Candados y Control de Piso
* Generación de PDF Cliente y PDF Hoja de Producción (con QR y control de vigencia).
* Escaneo de QR directo a la orden viva.
* Candado *Release Gate*, congelamiento *En producción* y módulo de Solicitudes de Cambio con alerta **"MODIFICADO"**.
* Botón **"Generar ficha para ponchador externo"** y alerta de días de retraso.
* Casilla de primera pieza o muestra (cuando se pide) y listas de personalización (nombres).

### Fase 3 — Facturación, Métricas y Multi-Sucursal
* Activación del bloque completo CFDI 4.0 con catálogos SAT.
* Panel de métricas para Administrador (entregas a tiempo, tiempos de ponchador, carga por estación).
* Selector visible de Sucursal de origen / Sucursal de producción.

---

## 8. Protocolo de Pruebas (Checklist de 5 minutos por entrega)
1. **Seguridad:** En incógnito, intentar abrir un enlace de pedido o `.EMB` → debe bloquearse.
2. **Rol Operario:** Iniciar sesión como `operario` → cero precios, totales, abonos ni datos fiscales en pantalla o en la pestaña Network.
3. **Ciclo completo:** Crear pedido mixto (camisa bordada + termo láser), subir `.EMB` v1 y v2 (solo v2 vigente), poner ambos semáforos en verde y llevar hasta `entregado`.
4. **Celular real:** Probar botones grandes del operario, cámara con compresión y sin desbordes horizontales.
5. **Respaldo:** Commit en GitHub antes de pasar al siguiente hito.
