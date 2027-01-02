# Plan Maestro y Bitácora de Revisión (`PLAN_PROYECTO.md`)

**Arquitecto / Revisor:** Antigravity  
**Constructor:** Claude  
**Documento de referencia:** `REGLAS_DEL_SISTEMA.md`

---

## Estado General del Proyecto

### Preparación (Cuentas e Infraestructura)
- [x] Cuenta y repositorio en **GitHub** creado y conectado localmente (`gestion-taller`, rama `main`)
- [x] Proyecto en **Supabase** creado (entorno `pruebas`: `taller-pruebas`) y credenciales `.env.local` listas
- [x] Usuario `admin` inicial activo y asignado a sucursal `Matriz`
- [x] Cuenta en **Vercel** conectada a GitHub (`https://gestion-taller-gules.vercel.app`, `VITE_APP_URL` configurada; actualmente apuntando a `taller-pruebas`)
- [ ] Separar entorno de **producción** (`taller-produccion` en Supabase + rama `pruebas` / despliegue comercial) — **agendado al cerrar Fase 2 (después de 2C)**

### Fase 1 — Núcleo Operativo
- [x] **Hito 1A:** Cimientos del proyecto (Vite + React + TS + Tailwind + shadcn/ui + PWA) + Migraciones SQL completas (tablas, secuencias, triggers, Storage privado y RLS) — **APROBADO**
- [x] **Hito 1B:** Autenticación, protección por roles, layout responsivo + Edge Function `crear-usuario` y panel de usuarios y sucursales — **APROBADO**
- [x] **Hito 1C:** Módulo de Clientes + Bóveda de Diseños (versionado único `.EMB`/vectores, compresión de imágenes y URLs firmadas) — **APROBADO**
- [x] **Hito 1D:** Asistente de Nuevo Pedido (Wizard 4 pasos) + Registro de pagos/anticipos + Bitácora de actividad — **APROBADO**
- [x] **Hito 1E:** Pizarrón Digital (Semáforo Dual + filtros + asignación) + Modo Taller Operario (móvil, sin precios) — **APROBADO**

### Fase 2 — Documentos, Candados y Control de Piso (CÓDIGO COMPLETO)
- [x] **Hito 2A:** Ajuste asignar diseño a ubicación existente + PDF Hoja de Cliente (Presupuesto) + PDF Hoja de Producción (con QR inteligente `/qr/pedido/:id` y control de vigencia) — **APROBADO**
- [x] **Ajuste 2A.1:** Compartir hoja del cliente por WhatsApp y correo (incluyendo apertura directa en celular) + ubicaciones sugeridas por tipo de producto (`be33410`, `65f2d56`) — **APROBADO**
- [x] **Hito 2B:** Release Gate estricto, congelamiento en producción y estados cerrados (`pedido/partida_editable_por_tienda`), Solicitudes de Cambio con alerta "MODIFICADO" + `version_orden`, y trigger en BD para Regla 4.3 (`fb5f5e5`, `005`) — **APROBADO**
- [x] **Ajuste 2B.1 (Editor de productos):** Edición atómica de tallas, cantidades y ubicaciones con recálculo de importes, `aplicado_en` y bitácora sin precios (`1b40fb0`, `006`) — **APROBADO**
- [x] **Ajuste 2B.2 (Aviso de versión nueva PWA):** Franja "Hay una versión nueva" con botón Actualizar, protección de capturas en curso (`694d932`) — **APROBADO**
- [x] **Hito 2C:** Ficha para ponchador externo, alertas de retraso, verificación obligatoria de primera pieza, listas de nombres + correos y cambio de acceso en panel de usuarios (`82bddd6`, `007`, Edge Function `cambiar-acceso`) — **APROBADO**
- [x] **Ajuste 2D (Bloque A — Datos y Operación):** Servicio `vinil` (Corte de vinil, sin espejo), Bóveda en solo lectura + descarga vigente para `operario`, Catálogo de fotos de productos + botón directo de cámara, Medidas proporcionales y Mayúsculas automáticas (excepto nombres personalizados) (`834e004`, `008`, `crear-usuario`) — **APROBADO**
- [x] **Ajuste 2E (Bloque B — Rediseño UX TDAH-friendly y Navegación):** Buscador + Filtros estilo Mercado Libre, Pizarrón con tarjetas limpias (máx. 1 nivel de profundidad) + Lista por fecha / Vista Calendario, quitar descripciones largas y badge "En línea" constante, botones claros con íconos, y barra inferior sin menú "Más" (agrupando Admin en `/ajustes`) (`094a93b`) — **APROBADO**
- [x] **Ajuste 2F (Pruebas en celular real):** Encabezado móvil sin barra fija, acciones del pedido agrupadas en una fila + menú `⋯`, `+ Cliente` y "Clientes recientes", medidas sin candado, "Fecha de entrega" en app y PDFs, y dirección del QR visible en `/diagnostico` y en la Hoja de Producción — **APROBADO**
- [x] **Ajuste 2G (Revisión de Nelson en cuaderno):** Entrega en tienda o por envío (`pedidos_entrega`), ubicación en lista con "Otra", "Diseño" en lugar de "Arte", IVA 16% u 8% y prendas con nombre al levantar el pedido (`009`) — **APROBADO**
- [x] **Ajuste 2H (Segunda revisión de Nelson en cuaderno):** Paleta de colores con muestra, pedidos en espera de anticipo sin fecha de entrega, aprobador elegido de la lista de usuarios, referencia de pago explicada y nombres solo dentro de la captura (`010`) — **APROBADO**
- [x] **Ajuste 2I (Observaciones de uso de Nelson):** Prendas por llegar marcadas en la lista de nombres, `Abortar pedido`, indicador de pasos nuevo, nombres solo para piezas capturadas y listas sin título seleccionable (`011`) — **APROBADO**
- [x] **Ajuste 2J (Gorras con color y marca):** Las gorras se capturan por color y llevan marca administrable (`/admin/marcas`) o escrita con `Otra…` (`012`) — **APROBADO**
- [x] **Ajuste 2K (Nombres con ubicación y precio por partes):** Los nombres son una ubicación más, la lista puede quedar pendiente (`trg_candado_nombres`) y el precio se suma por partes (`ubicaciones_precios`, `guardar_precios`, `013` y `014`) — **APROBADO**
- [x] **Ajuste 2L (Etiqueta cosida y diagramas técnicos SVG/PNG):** Tercer tipo `etiqueta` (`015`), diagrama interactivo/lectura y conversión PNG en ambos PDFs (`ff6dd8d`) — **APROBADO**
- [x] **Ajuste 2M (Bóveda Pro, `mm`, Madeira y Catálogo en Lote):** Migración `016` (`mm` predeterminado + borrado lógico en `versiones_diseno`), mini-galería en cuadrícula por cliente, fix `"Elegir archivo"`, lectura `.DST` (exacta) / `.EMB` (mejor esfuerzo), hilos Madeira (4 dígitos + paleta de 24 colores) y subida múltiple en `/catalogo-fotos` (`2974bfa`) — **APROBADO**
- [x] **Ajuste 2N (Calma Editorial: Presupuesto Limpio, Diagramas 2D y PDFs):** Cargos extra activables bajo demanda (`+ Cobrar ...`), diagramas 2D sin `"Cuello"` en prendas y con colores sincronizados por número de ubicación entre PC/móvil y texto, Hoja de Producción priorizando Cantidad + Marca (sin *"estabilizador"*) y ajuste de paginación en PDFs (`d55170e`) — **APROBADO**
- [x] **Ajuste 2O (Modo Taller Checklist de Gym, Calendario Heat-Map y Pendientes en Rojo):** Modo Taller guiado tipo checklist con barra de progreso, `encargado_taller` viendo todos los trabajos activos, `"Productos dañados"` en lugar de `"Merma"`, Calendario con celda completa coloreada (Urgente siempre predomina) y acento rojo estricto en todo lo pendiente (`afe2e80`) — **APROBADO**
- [x] **Ajuste 2P (Guía del operario por bordado):** contar piezas, un bordado a la vez con imagen, lugar y archivo juntos, nombres uno por uno (`d59e9ce`, `017`) — **APROBADO**
- [x] **Ajuste 2Q (Diseños solo en algunos colores):** elegir en qué piezas va cada diseño o etiqueta, cobrarlo solo en esas y verlo en pedido, taller y PDF (`a45d5e2`, `018`) — **APROBADO**
- [x] **Ajuste 2R (Taller compartido y bóveda por carpetas):** los pedidos llegan completos al taller y cada quien toma el suyo; pedidos sin fecha; bóveda por cliente y tags (`f958d2f`, `019`, `020`) — **APROBADO** *(con mejora menor no bloqueante en `022`: limitar `participar_en_pedido` a `pedido_en_taller`)*
- [x] **Ajuste 2S (Diseños del taller en cualquier pedido):** carpeta propia del taller y sus diseños disponibles para todos los clientes (`9d96dce`, `021`) — **APROBADO** *(con mejora menor no bloqueante en `022`: proteger `clientes.es_taller` en trigger)*
- [x] **Ajuste 2T (Elegir cliente):** lista completa en orden alfabético al tocar la búsqueda, sin clientes recientes (`7a6f445`) — **APROBADO**
- [x] **Simplificación Definitiva — Bloque A (Flujo automático + `022`):** Archivo vigente → Diseño `"Listo"`, operario inicia/cuenta → `en_produccion`, todo terminado → `listo_entrega` automático, Tienda entrega con aviso de saldo + botón WhatsApp `"Avisar listo"`, borrador en `localStorage`, + blindajes de 2R/2S (`82a1fbf`, `022`) — **APROBADO**
- [x] **Simplificación Definitiva — Bloque B (Una sola sección `Pedidos` por rol):** Fusionar `Pedidos` + `Pizarrón` (+ lista de `Taller`) en un solo apartado adaptado por rol (4 botones en móvil, 2 para operario), pestañas claras por rol, Historial separado y guía del operario (`2d37432`) — **APROBADO**
- [x] **Simplificación Definitiva — Bloque C (Captura corta + agregar/quitar productos):** Reducir a lo indispensable visible + `Más detalles`, y permitir agregar/quitar productos en pedidos no iniciados (`cdddfb4`, `023`) — **APROBADO**
- [x] **Simplificación Definitiva — Bloque D (Menos palabras / Calma editorial):** 5 estados humanos (`Cotización`, `Preparando`, `En trabajo`, `Listo`, `Entregado`), interruptor simple `Urgente`, quitar `Orden en la cola` y `¿Quién aprobó?` manual, ocultar `Requiere factura` hasta Fase 3, y Bóveda simplificada (`9294a09`) — **APROBADO**
- [x] **Ajuste 2U (Lectura `.EMB`/`.DST` con archivos reales):** Colores automáticos desde `.EMB` (`threads` + `sequence list`), vista previa PNG y respaldo real en `.DST` (`80faba2`) — **APROBADO**
- [x] **Diagramas estilo tech-pack** (`1e021b0`) — **APROBADO**
- [x] **Ajuste 2Y (3 roles, Modo Taller y campana):** Admin, Tienda y Taller; `Empezar` sin contar piezas; `Pendiente por…`; códigos Madeira desde el taller; campana de avisos (`4188f6b`, `024`, `crear-usuario` v3) — **APROBADO**
- [x] **Ajuste 2Z (comentarios de Nelson al probar la app):** foto automática por marca y modelo, pasos sin menús anidados, primera pieza o muestra a petición y mismas pestañas de taller (`d358703`, `025`) — **APROBADO**
- [x] **Ajuste 2Z.1 (estado del diseño automático):** sin elegirlo a mano, `Nuevo diseño` dentro de la bóveda y botón `El cliente aún no lo envía` (`d4dca88`, `026`) — **APROBADO**
- [x] **Bloque 2 (`2V`):** baja limpia de usuarios y clientes con Empresa primero y contacto opcional (`a20397b`, `027`) y candado del último administrador (`4827d5e`, `028`) — **APROBADO**
- [x] **Bloque 3 (`2X` + `2X.1`–`2X.3`):** asistente de 3 pasos (`Cliente → Productos → Presupuesto`) con diseño en cada ubicación, botones en 3 niveles, interruptor `Urgente` legible (`1d26ada`), solo pedidos completos al taller (`029`), lista `Falta ponchado` priorizada (`030`) y fix para que Taller deje listo el diseño al subir archivo (`031`, `52f45bb`) — **APROBADO**
- [x] **Bloque 4 (`2W`):** ponchado al crear el diseño (también Taller), filtro, orden y tags en MAYÚSCULAS con aviso al administrador (`f35f655`, `032`); chips en `Pendiente por…` y sonido opcional en avisos — **APROBADO**
- [x] **Pulido UX — Bloque A (`bec9118`) + Eliminar cancelados sin abonos (`ad9c897`, `033`):** captura fluida, aviso de $0, piezas explícitas, un solo vocabulario (`En curso`), rojo solo para lo grave y borrado lógico seguro por Tienda en pedidos cancelados sin pagos — **APROBADO**
- [x] **Pulido UX — Bloque B (`60dca42`, 100% frontend):** ficha en 3 pestañas, `Ya llegaron todas`, `Ver como Taller` directo, ubicaciones plegadas en guía, tablero 3 columnas en PC, `Duplicar` producto y franja/enlace del Laboratorio — **APROBADO**
- [x] **Ajuste: lista de nombres pendiente (`731a276`, 100% frontend):** sin pedir cantidad al marcar `El cliente manda la lista después` y mini ventana `Capturar nombres` en `Por completar` — **APROBADO**
- [x] **Catálogo visual por modelo y colores reales (`7b7084a` / `034` y `3750a58` / `035`):** 1 tarjeta por modelo, colores reales con foto en pedidos, foto que sigue al primer color al editar, miniaturas por lotes y 348 fotos de Basic Cap en `taller-pruebas` — **APROBADO**
- [x] **Fechas de entrega y pruebas de ponchado (`1728aee`, `036`):** `Calendario` con piezas para Tienda, carga del taller al elegir fecha, `Esperando fecha` en Taller y `Ponchados pendientes` con prueba y aprobación del cliente — **APROBADO**
- [x] **`Por preparar` en Taller (`539238d`, `037`):** ponchado, prueba y fecha desde la lista de Taller, fecha permitida si solo falta el archivo o su prueba, carga por día con pedidos `Por completar` y aviso de ponchado pendiente — **APROBADO**
- [x] **Avisos al día (`a840a91`, `038`):** los avisos resueltos se cierran solos para todos, y la campana solo enseña lo pendiente, con `Ver leídos recientes` — **APROBADO**
- [x] **PDF y WhatsApp personalizables (`039`; pendiente de revisión):** nombre del negocio, nota y mensajes editables en Ajustes, ventana para retocar el WhatsApp y los dos PDF más limpios
- [ ] **Validación manual en uso real (Nelson) + Separar Producción (`taller-produccion`, migraciones `001`–`039`):** completar pruebas en celular real y operar 2 semanas en producción antes de arrancar Fase 3

### Fase 3 — Facturación, Métricas y Multi-Sucursal (después de estabilizar producción)
- [ ] **Hito 3A:** Datos fiscales CFDI 4.0 con catálogos SAT
- [ ] **Hito 3B:** Panel de métricas de Administrador
- [ ] **Hito 3C:** Activación de selector Multi-Sucursal

---

## Registro de Revisiones (Antigravity)

### Revisión Hito 1A — APROBADO (sin correcciones bloqueantes)
* **Arquitectura y build:** Proyecto limpio (Vite + React 19 + TS + Tailwind v4 + shadcn/ui + TanStack Query + React Router + PWA). La detección de clave secreta en `src/lib/env.ts` y la exclusión de caché de Supabase en el Service Worker son aciertos importantes de seguridad.
* **Base de datos (`001_schema_base.sql`):** Las 14 tablas respetan estrictamente la separación de datos sensibles (`clientes_fiscales`, `pedidos_financiero`, `partidas_precios`, `pagos_pedido`). Folio correlativo protegido contra desbordamiento >9999, índice único parcial en `versiones_diseno`, RPC atómica `marcar_version_vigente` con bloqueo `FOR UPDATE`, recálculo automático de anticipos y promoción dual de semáforo (incluyendo caso inverso al pasar de `cotizacion` a `en_preparacion`).
* **Seguridad (`002_rls_y_storage.sql`):** Excelente diseño en 3 capas (GRANTs mínimos, 50 políticas RLS con `(SELECT rol_actual())`, y triggers de protección por columna). Muy bien resuelto el aislamiento del operario mediante `clientes_de_mis_partidas()` y `archivo_visible_para_operario()`.
* **Decisión arquitectónica cerrada para Hito 1E (reporte de problemas por operario):** Mantener `bitacora_actividad` bloqueada para `operario` y crear una RPC `SECURITY DEFINER` dedicada (`reportar_problema_partida(p_partida_id UUID, p_motivo TEXT)`) que valide pertenencia de la partida, marque `estado_produccion = 'pausado_con_problema'` e inserte un evento `'alerta_problema'` en `bitacora_actividad`.
* **Nota para módulos 1C–1E:** Como `admin` puede leer filas con `eliminado_en IS NOT NULL` por RLS, todas las consultas de listado estándar deben filtrar `.is('eliminado_en', null)` por defecto.

### Revisión Hito 1B — APROBADO (sin correcciones bloqueantes)
* **Autenticación y sesión (`auth-context.tsx`, `ruta-protegida.tsx`, `login.tsx`):** Excelente manejo de estados (`cargando`, `sin_sesion`, `sin_perfil_o_inactivo`, `error`, `autenticado`) sin bucles de redirección. Muy bien aplicado `queryClient.clear()` en `SIGNED_OUT` para equipos compartidos y `signOut({ scope: 'local' })`.
* **Rutas y layout (`secciones.ts`, `app-layout.tsx`):** Fuente única de permisos para menú y rutas, barra lateral colapsable en escritorio, barra inferior táctil (`min-h-14`) con safe-area en móvil, y `operario` aislado únicamente a `/taller`.
* **Edge Function `crear-usuario` (`supabase/functions/crear-usuario/index.ts`):** Doble validación (JWT en gateway + verificación de `rol = 'admin'` y `activo = true` en BD), validación de sucursal activa, reversión automática (`deleteUser`) si falla el perfil para evitar cuentas huérfanas, y errores legibles en español.
* **Panel Admin (`usuarios.tsx`, `formulario-usuario.tsx`, `sucursales.tsx`):** Salvaguardas completas (admin no puede desactivarse ni quitarse su rol; la única sucursal activa no se puede desactivar y oculta el selector automáticamente).
* **Decisión registrada:** Cambio/recuperación de contraseñas y visualización de correos en la lista de usuarios quedan agendados en **Hito 2C** para no frenar el núcleo operativo de Fase 1.

### Revisión Hito 1C — APROBADO (sin correcciones bloqueantes)
* **Archivos y Storage (`src/lib/archivos.ts`, `use-url-firmada.ts`):** Compresión cliente a WebP (con fondo blanco en respaldo JPEG para Safari), manejo correcto de `Blob.slice` para fijar MIME `application/octet-stream` en `.emb`/`.dst`, validación por rol con mensaje claro para `tienda`, y URLs firmadas de 15 min con caché de 10 min.
* **Clientes y Bóveda (`pages/clientes/`, `pages/boveda/`):** Filtros `.is('eliminado_en', null)` aplicados correctamente, búsqueda sin acentos y por dígitos de teléfono, `encargado_taller` en solo lectura en Clientes, `credito_autorizado` y borrado lógico exclusivos de `admin`, versionado atómico vía RPC `marcar_version_vigente` con manejo de colisión `23505`, y editor de secuencia de hilos / parámetros láser.
* **Las 7 decisiones planteadas por Claude fueron validadas y aprobadas** (MIME en Blob, no comprimir archivo de producción, archivo opcional cuando ponchador está `por_enviar`/`enviado`, fecha automática en `enviado`, bloqueo de cambio de cliente/servicio con historial, ocultamiento de diseños de cliente eliminado, y sin limpieza automática de referencias anteriores en Storage).
* **Pendiente de prueba manual al cierre de Fase 1:** recorrido como `encargado_taller`, subida de PDF de referencia al bucket real y prueba en celular real (se verificará en el checklist completo tras 1E).

### Revisión Hito 1D — APROBADO (sin correcciones bloqueantes)
* **Guardado idempotente y concurrencia (`guardar-pedido.ts`, `use-pedidos.ts`):** Excelente diseño de `PlanPedido` con UUIDs preasignados y `upsert(..., { ignoreDuplicates: true })` (reintentar tras corte de red no duplica pedido, partidas ni abonos), más concurrencia optimista en `cambiarEstado()`.
* **Migración `003_diseno_en_ubicacion.sql`:** Bien resuelto el enlace directo `ubicaciones_partida.diseno_id` para logos aún sin digitalizar, con trigger de consistencia y actualización de `mis_disenos_operario()`.
* **Seguridad y RLS (`bloque-financiero.tsx`, `detalle.tsx`):** `encargado_taller` no consulta `pagos_pedido` ni escribe precios/totales; abonos excluidos de `bitacora_actividad`; borrador en memoria sin persistir datos sensibles en equipos compartidos.
* **Las 7 decisiones planteadas por Claude fueron validadas y aprobadas.** (Si más adelante se decide ocultar precios a `encargado_taller`, bastará ajustar 2 políticas RLS).
* **Nota para Hito 1E:** Incluir controles claros para actualizar los semáforos (`estado_arte`, `estado_piezas`, `cantidad_piezas_recibidas`, `notas_recepcion`) y subir versión vigente directo desde el Pizarrón/detalle, además de la RPC `reportar_problema_partida` acordada en la revisión 1A.

### Revisión Hito 1E — APROBADO (cierre de código de Fase 1)
* **Base de datos (`004_operario_problemas.sql`):** Excelente RPC `SECURITY DEFINER` con bloqueo `FOR UPDATE OF pa`, validación de pertenencia y escritura atómica en `partidas_pedido` y `bitacora_actividad` sin abrir lectura de bitácora al operario.
* **Pizarrón Digital (`/pizarron`) y Modo Taller (`/taller`, `/taller/:id`):** Refresco automático (30 s / 60 s), filtros de un clic, semáforos actualizables con detección de promoción automática, botones grandes (`h-16`) y privacidad verificada (cero consultas a tablas comerciales/clientes en Modo Taller).
* **Decisiones validadas y aprobadas:**
  1. **Regla 4.3 en BD:** Se confirma agregar el trigger en PostgreSQL en el **Hito 2B**.
  2. **"En camino" en rojo** en toda la app: aprobado.
  3. **Filtro "Listos para producir"** incluye pedidos en producción con otra partida en verde sin iniciar: aprobado.
  4. **"Marcar terminado"** tras "Iniciar trabajo" y reapertura con "Reportar problema": aprobado.
  5. **En `/taller`, `admin` y `encargado_taller`** ven enlace al pedido en vez del nombre del cliente: aprobado.
  6. **Operario puede iniciar** con aviso si falta un semáforo en verde: aprobado.
* **Resolución del hueco "ubicación sin diseño":** Se integra como **Bloque 0 del Hito 2A** (antes de los PDFs) para poder asignar/cambiar diseño en pedidos ya levantados (`admin` y `encargado_taller` siempre, registrando en bitácora si está `en_produccion`; `tienda` solo si no está `en_produccion` por Regla 4.4; `operario` nunca).
* **Pendiente manual de Nelson (cierre de Fase 1):** probar Modo Taller en celular real, subir un PDF de referencia a la bóveda y conectar Vercel.

### Revisión Hito 2A — APROBADO (sin correcciones bloqueantes)
* **Bloque 0 (asignar/cambiar diseño):** Implementado en `/pedidos/:id` y `/pizarron` con relectura de estado antes de guardar y registro automático `edicion_produccion` en bitácora si está `en_produccion`.
* **Ruta QR y seguridad (`qr-pedido.tsx`, `ruta-siguiente.ts`, `vercel.json`):** Excelente protección contra redirecciones abiertas en `rutaSegura()`, redirección limpia tras login y `vercel.json` evitando 404 en enlaces directos de QR.
* **PDFs (`src/pages/documentos/`):** Carga diferida en chunk separado y blindaje de privacidad en tiempo de compilación (`SinDatosSensibles` en `datos.ts`) para la Hoja de Producción.
* **Las 6 decisiones planteadas por Claude fueron validadas y aprobadas:**
  1. Cerrar `pedido_editable_por_tienda()` / `partida_editable_por_tienda()` para bloquear también estados posteriores/cerrados (`control_calidad`, `listo_entrega`, `entregado`, `cancelado`) en el **Hito 2B**.
  2. Usar `version_orden` y `tiene_cambios_pendientes` ("MODIFICADO") como indicador real de vigencia de la hoja impresa en el **Hito 2B**.
  3. Cambiar diseño no altera `estado_arte` automáticamente (solo avisa si estaba "Listo" sin archivo): aprobado.
  4. Hoja de Producción en cotización/entregado/cancelado con aviso "NO PRODUCIR": aprobado.
  5. "Por cotizar" / "Presupuesto por definir" si no hay precios: aprobado.
  6. Caracteres fuera de Windows-1252 como `?`: aprobado.
* **Pendiente manual de Nelson:** capturar dirección y teléfono de `Matriz` en `/admin/sucursales`, imprimir Hoja de Producción y escanear QR en celular real, probar Modo Taller en celular real y subir un PDF de referencia a la bóveda.

### Revisión de Cierre de Fase 2 (Bloques 2A.1, 2B, Editor, Aviso PWA y 2C) — APROBADO
* **Migración `005_candados_y_solicitudes.sql` (Hito 2B):** Excelente blindaje en BD: Release Gate con `FOR UPDATE` en `pedidos_financiero` (cubre también reactivación de cancelados), bloqueo de avance a calidad/entrega mientras `tiene_cambios_pendientes = true`, Regla 4.3 con conteo de productos, `proteger_control_cambios` (`SECURITY INVOKER`) impidiendo manipular `version_orden` desde la API, y RPCs atómicas `solicitar_cambio` / `resolver_solicitud_cambio`.
* **Migración `006_editar_partida.sql` (Editor de productos):** Excelente solución al hueco operativo detectado en 2B. Usa `set_config('taller.version_subida', ..., true)` para subir `version_orden` una sola vez por transacción, detección de ediciones cruzadas (`p_antes`), recálculo atómico de importes, `solicitudes_cambio.aplicado_en` y diff sin precios en bitácora.
* **Aviso de versión nueva (`694d932`, `src/lib/actualizacion.ts`):** Manejo limpio de actualización de Service Worker multi-pestaña (`vite:preloadError`) respetando capturas en curso (`beforeunload`).
* **Migración `007_control_de_piso.sql` + Edge Function `cambiar-acceso` (Hito 2C):** Trigger de primera pieza obligatoria (Regla 4.7), RPC `enviar_a_ponchador` sin reiniciar fecha en reenvíos + cierre automático al subir archivo (`trg_versiones_cerrar_espera`), RPC `guardar_lista_nombres` con sanitización y concurrencia optimista, RPC `correos_usuarios` solo para `admin`, y Edge Function `cambiar-acceso` con `verify_jwt = true` + validación de `admin` activo.
* **Las 12 decisiones de `ENTREGA_FASE_2.md` fueron validadas y aprobadas.** Se documentaron en `REGLAS_DEL_SISTEMA.md` la excepción de 7 días para el enlace del ponchador (§3.14) y `solicitudes_cambio.aplicado_en` (§3.13).
* **Próximo orden recomendado:**
  1. **Pruebas reales de Nelson** (checklist de la sección 5 de `ENTREGA_FASE_2.md`) y corrección de lo que surja.
  2. **Separar producción** (`taller-produccion` en Supabase con migraciones `001`–`007` en orden, despliegue de `crear-usuario` y `cambiar-acceso`, primer `admin`, rama `pruebas` en GitHub y alojamiento comercial).
  3. **Fase 3** (Hitos 3A CFDI 4.0 → 3B Métricas → 3C Multi-Sucursal).
  * *(Candidato importante a valorar en Fase 3 o tras estabilizar: agregar una suite ligera de pruebas automatizadas permanentes en el repositorio).*

### Revisión de Ajustes 2D y 2E (`834e004`, `094a93b`, `ea86ab7`) — APROBADO (sin correcciones bloqueantes)

* **Migración `008_vinil_catalogo_boveda.sql` y Edge Function `crear-usuario`:** Seguridad verificada línea por línea. `clientes_de_boveda()` expone únicamente `(id, nombre_contacto, nombre_empresa)`, `disenos_para_operario()` mantiene acceso a trabajos asignados aun si se da de baja el cliente sin ensuciar `/boveda`, `versiones_select` limita al operario estrictamente a `es_vigente = true`, `catalogo_fotos` valida `CHECK (foto_path LIKE 'catalogo/%')` y `puede_subir_archivo()` restringe la carpeta `catalogo/` a imágenes raster. `texto_ubicaciones()` refleja correctamente medidas proporcionales en bitácora.
* **Rediseño UX (`barra-filtros.tsx`, `secciones.ts`, `tarjeta-pizarron.tsx`, `panel-pedido.tsx`, `calendario.tsx`):** Cumple a cabalidad el enfoque de baja carga mental (TDAH-friendly): barra inferior plana sin menú "Más" (5 botones máx., 2 para operario), buscador + botón `Filtros` estilo Mercado Libre, tarjetas del Pizarrón limpias con `›`, panel único sin modales encimados, botón `Guardar` en semáforos para evitar promociones accidentales, y Calendario con franja roja fija de vencidos.
* **Las 9 decisiones de 2D y las 11 decisiones de 2E quedan VALIDADAS Y APROBADAS.** *(Nota menor no bloqueante: cuando Nelson quiera personalizar el nombre comercial en `src/lib/taller-info.ts` para reflejar el nombre de su taller o incluir "Vinil", es un cambio de 1 línea antes o durante el pase a producción).*
* **Siguiente paso confirmado:**
  1. **Validación manual de Nelson en celular real** sobre https://gestion-taller-gules.vercel.app (cámara de "Tomar foto", nueva interfaz/Pizarrón/Calendario, escaneo de QR, PDFs y prueba de alta de usuario con `vinil`/`todas`).
  2. **Separar producción (`taller-produccion` en Supabase + rama `pruebas` + plan/alojamiento comercial)** antes de cargar clientes reales y operar ~2 semanas en producción.
  3. **Fase 3** (3A CFDI 4.0 → 3B Métricas → 3C Multi-Sucursal) después de estabilizar producción.

### Revisión de Ajustes 2F a 2K (`009`–`014`) — APROBADOS (cierre completo pre-producción)

* **Seguridad y privacidad verificada en las 6 migraciones (`009`–`014`):**
  * `009_entrega_e_iva.sql`: Gran acierto separar `pedidos_entrega` en tabla 1:1 para que `operario` nunca reciba domicilios ni teléfonos. `tasa_iva()` deduce 0%/8%/16% sin romper pedidos previos.
  * `010_espera_de_anticipo.sql`: `CHECK (fecha_compromiso IS NOT NULL OR estado_general IN ('cotizacion', 'cancelado'))` garantiza que nunca llegue un pedido sin fecha al taller.
  * `011_prendas_por_llegar.sql`: Flag `falta: true` limpio y retrocompatible.
  * `012_marcas_de_gorra.sql`: Catálogo `marcas` con índice único `lower(nombre)`, escritura exclusiva `admin` y `marca` integrada al trigger de `version_orden`.
  * `013_nombres_y_precios.sql`: `ubicaciones_precios` correctamente separada de `ubicaciones_partida` (operario sigue sin acceso a precios), índice único `idx_ubicaciones_una_de_nombres` y candado `trg_candado_nombres` impidiendo terminar con lista pendiente.
  * `014_correcciones_2k.sql` (`d1009bf`): **APROBADA.** `guardar_precios()` lee `estado_general` con `FOR UPDATE`, bloquea `entregado`/`cancelado` para todos los roles (incluido `admin`) y bloquea a `tienda` fuera de `pedido_editable_por_tienda()`; `texto_ubicaciones()` restaura el formato proporcional de `008` conservando ` (nombres)`. Decisión validada: `admin` sí puede ajustar precios en producción (coherente con `editar_partida`), nunca en pedidos cerrados.
* **Todas las 27 decisiones de 2F–2K y la decisión de `014` quedan VALIDADAS Y APROBADAS.**
* **Siguiente paso confirmado:** terminar validación en celular real sobre `taller-pruebas` y separar **`taller-produccion`** (migraciones `001` a `014` en orden, despliegue de `crear-usuario` y `cambiar-acceso`, primer `admin`, rama `pruebas` / `main` y alojamiento comercial) antes de arrancar Fase 3.

### Revisión del Ajuste 2L (`ff6dd8d`, `015_etiquetas.sql`) — APROBADO (sin correcciones bloqueantes)

* **Migración `015_etiquetas.sql`:** Seguridad y consistencia verificadas. Mantiene los candados de `014` en `guardar_precios()`, restringe `ubicaciones_nombres_sin_diseno` solo a `nombres`, conserva el formato proporcional en `texto_ubicaciones()` y maneja los 3 tipos (`diseno`, `nombres`, `etiqueta`) de forma atómica en `editar_partida()`.
* **Diagramas (`diagrama-producto.tsx`, `diagrama.tsx`):** Excelente arquitectura compartida (mismo SVG en pantalla y convertido a PNG en ambos PDFs, colores + formas diferenciadas para blanco y negro).
* **Las 5 decisiones de 2L quedan VALIDADAS Y APROBADAS.**
* **Observaciones de paginación PDF y feedback del equipo del taller (dic 26):** Se integran en la Auditoría UX y Plan de Refinamiento previo a `taller-produccion`.

### Entrega del Ajuste 2M (Claude, 2026-12-26) — PENDIENTE DE REVISIÓN

* **Migración `016_mm_y_boveda.sql`** (aplicada en `taller-pruebas`): `unidad_medida` acepta `mm`, `cm` e `in`; `versiones_diseno.eliminado_en` con candado que impide marcarlo en la vigente; `versiones_select` oculta las eliminadas a todos menos a `admin` (y el operario sigue viendo solo la vigente); `marcar_version_vigente` rechaza eliminadas. No cambió datos existentes.
* **Dos RPC nuevas:** `eliminar_version_diseno` (solo `admin` y `encargado_taller`) y `siguiente_version_diseno`, que cuenta también las eliminadas para no repetir un número.
* **`mm` predeterminado** en asistente, editor y versiones. Lo guardado en `cm` o `in` conserva su unidad.
* **Bóveda:** galería en cuadrícula (2 columnas en celular, 3 o 4 en escritorio) al filtrar por cliente, en el Paso 3 y en `Asignar diseño`. Campo de archivo nuevo con `Seleccionar archivo`, nombre, `Cambiar` y quitar (`×`).
* **Lectura de bordados (`src/lib/leer-bordado.ts`):** `.DST` llena puntadas, medidas y un renglón de hilo por color (`CO` + 1). `.EMB` lee además la vista previa que guarda Wilcom; si no se puede, avisa sin detener la subida.
* **Hilos:** Madeira con código de 4 dígitos exactos; `Otra marca` con texto libre; color de la paleta de 24 u `Otro color…`.
* **Catálogo:** `Subir varias fotos` con tipo, marca o prefijo, lista previa y avance `Subiendo 4 de 18…`. Si alguna falla, las demás se guardan.
* **Verificado:** `npm run build` sin errores; `016` ensayada en transacción revertida con los 4 roles (tienda y operario reciben `42501` en ambas RPC; el operario lee 0 filas de las tablas prohibidas). En Chromium a 360 y 1280 px contra `taller-pruebas`: subir, eliminar y volver a subir versiones, galerías, lote de 4 fotos y vista del operario. `.EMB` se probó con un archivo real del taller, sin guardarlo. Datos temporales borrados.
* **Decisiones por validar:**
  1. Al eliminar una versión que seguía con el ponchador y sin archivo, deja de contar como espera.
  2. Los números de versión no se reutilizan: si se elimina la v3, la siguiente es v4.
  3. Al filtrar la bóveda por cliente, `Editar` y `Eliminar diseño` están dentro del diseño, no en cada tarjeta.
* **Nota para separar producción:** aplicar las migraciones `001` a `016`.

### Entrega del Ajuste 2N (Claude, 2026-12-26) — PENDIENTE DE REVISIÓN

* **Sin migraciones.**
* **Presupuesto (Paso 4 y `Editar precios`):** solo se ve el precio de la prenda. Cada ubicación, `Nombres`, `Etiqueta` y `Ponchado` se agregan con `+ Cobrar …` y se quitan con `×`. Lo que ya tenía precio aparece desplegado.
* **Diagramas:** sin `Cuello` en dibujos ni listas; un pedido viejo que lo tenga lo muestra en “Fuera del dibujo” y se puede seguir editando. El color ahora indica el número (1 azul, 2 verde, 3 naranja, 4 morado, 5 rosa, 6 turquesa; `src/lib/colores-ubicacion.ts`) y la forma, si es Diseño, Nombres o Etiqueta.
* **Mismo número junto al título** en Paso 3, editor, pedido, Modo Taller y ambos PDFs.
* **Hoja de Producción:** arriba de cada producto, la cantidad en grande, la marca y la tabla de colores y tallas. La palabra “estabilizador” ya no aparece en la app.
* **Paginación:** el título de una tabla nunca se separa de sus primeros renglones; en la hoja del cliente, totales, aviso y firma van juntos. Si apretar un poco tablas e imágenes ahorra una hoja, se usa esa versión.
* **Verificado:** `npm run build` sin errores. En Chromium a 360 y 1280 px contra `taller-pruebas`: presupuesto nuevo y guardado, 7 ubicaciones en una gorra, camisa con `Cuello` antiguo y ambos PDFs de tres pedidos revisados hoja por hoja (26 nombres en dos productos, lista incompleta y pedido corto). Datos temporales borrados.
* **Decisiones por validar:**
  1. De la ubicación 7 en adelante el número va en gris, para no repetir un color.
  2. El aviso amarillo “Sin precio” pasó a una línea discreta, “Sin cobro aparte: …”: no cobrar una ubicación ahora es una elección normal.
  3. En la Hoja de Producción, una lista de hasta 10 nombres no se parte: si no cabe, pasa completa a la hoja siguiente.

### Entrega del Ajuste 2O (Claude, 2026-12-26) — PENDIENTE DE REVISIÓN

* **Sin migraciones.** Las columnas `merma_piezas` y `notas_merma` conservan su nombre; en pantalla dicen `Productos dañados`.
* **`/taller`:** admin y encargado ven todos los trabajos activos, también sin asignar, con filtros de operario (incluye `Sin asignar`) y estación. El operario ve solo los suyos, sin filtros.
* **`/taller/:id`:** folio, cantidad grande, marca, colores y diagrama; debajo, barra `2 de 4 pasos` y cuatro pasos que se abren de uno en uno (`src/pages/taller/pasos.tsx`). `Productos dañados` y `Reportar problema` quedan siempre a la mano.
* **Qué se guarda:** los pasos 3 y 4 usan `primera_pieza_verificada` y `estado_produccion`. Los pasos 1 y 2 se recuerdan solo en ese equipo (`localStorage`) y se piden otra vez si cambia la versión de la orden.
* **Calendario:** la celda completa toma el color de su pedido más urgente (rojo, ámbar, azul o verde), con `×2` si hay más de uno y leyenda debajo. Contraste medido entre 4.77 y 8.71 (AA pide 4.5).
* **Pendientes en rojo:** diseño, piezas, nombres, anticipo, vencido y problema en `/pedidos`, `/pedidos/:id`, Pizarrón y Modo Taller. El rojo ya no se usa para el estado `Cancelado`; `Etiqueta cosida` pasó de ámbar a gris oscuro.
* **Verificado:** `npm run build` sin errores. En Chromium a 360, 390 y 1280 px con los 4 roles contra `taller-pruebas`, sin desbordes; recorrido completo del checklist como operario (descarga, daños, problema, reanudar y terminar). Sus pantallas no consultaron ninguna de las 9 tablas privadas y, pidiéndolas directo a la API, recibió 0 renglones. Datos y usuarios temporales borrados.
* **No probado en pantalla:** el rojo del calendario por `MODIFICADO` o `con problema` (sí por urgente y vencido).
* **Decisiones por validar:**
  1. Un diseño con el ponchador o piezas en camino también van en rojo: siguen pendientes. El texto dice en qué van.
  2. Los pasos son una guía, no un candado: se puede abrir cualquiera. Solo `Marcar terminado` exige la primera pieza y los nombres completos.
  3. `Sin asignar` va en negritas y no en rojo, para no llenar la lista de rojo.
  4. El calendario no carga los entregados de forma normal; aparecen en verde con el filtro `Entregados`.

### Entrega del Ajuste 2P (Claude, 2026-12-26) — PENDIENTE DE REVISIÓN

* **Por qué:** en 2O el archivo quedaba dentro de un paso “Preparar diseños” separado de su ubicación. El operario no veía qué bordar en cada lugar. Sustituye los cuatro pasos de `/taller/:id`.
* **Migración `017_avance_por_bordado.sql`** (aplicada en `taller-pruebas`): columna `partidas_pedido.avance_taller` y RPC `contar_piezas_taller` y `guardar_avance_taller`. El operario solo puede usarlas en sus trabajos y sigue sin poder cambiar directamente el semáforo de piezas.
* **1. Contar:** `Están las 12` o `Falta alguna`, por color y talla. Lo que falta pone las piezas en “Recibido parcial”, se ve en rojo en Pedidos y Pizarrón y queda en la bitácora. El trabajo pasa solo a “En proceso”.
* **2. Un bordado a la vez:** cada tarjeta junta la imagen, el dibujo de esa vista, en cuáles piezas va, medidas, hilos y `Descargar diseño`. Primero lo que llevan todas las piezas y al final los nombres. La marcada con `Haz este` es la que sigue; se puede elegir otra.
* **3. Primera pieza:** se pide una vez, en el primer bordado.
* **4. Nombres uno por uno**, con el color y la talla de su prenda.
* **5. `Terminar trabajo`** aparece cuando ya está todo marcado. El avance vive en la base: se puede cambiar de equipo.
* **Si llegan piezas que faltaban,** los bordados ya marcados vuelven a quedar pendientes, porque no se hicieron en ellas.
* **Verificado:** `npm run build` sin errores. En Chromium, un pedido de 12 gorras (6 verdes con nombre y 6 amarillas) de principio a fin como operario a 360 y 1280 px; la pantalla con operario, encargado y admin a 360, 390 y 1280 px sin desbordes. Permisos de las RPC probados por la API. Datos temporales borrados.
* **Decisiones por validar:**
  1. Las tarjetas conservan el número del diagrama y la hoja impresa, aunque aquí salgan en otro orden (1, 3, 2).
  2. `Terminar trabajo` avisa si faltan piezas por llegar, pero lo permite.
* **Límite resuelto en 2Q:** un diseño ya puede ir solo en algunos colores.

### Entrega del Ajuste 2Q (Claude, 2026-12-27) — PENDIENTE DE REVISIÓN

* **Migración `018_colores_por_ubicacion.sql`** (aplicada en `taller-pruebas`): columna `ubicaciones_partida.colores`. `NULL` = va en todas las piezas, como hasta ahora. Los nombres no la usan: cada uno ya dice de qué color es su prenda.
* **Pedido:** con dos colores o más, cada diseño o etiqueta pregunta `¿En qué piezas va?`: `En todas` o los colores. Está en el paso 3 y en el editor del producto. Si se corrige el nombre de un color, el diseño lo sigue; si se quita, pide elegir otro antes de guardar.
* **Cobro:** lo que va en algunas piezas se cobra solo en esas. “Precio por pieza” suma nada más lo que llevan todas; lo demás sale en su propio renglón (`Trasera, solo VERDE: $35.00 × 6`), también en el PDF del cliente. Si se cambia en qué piezas va algo con precio, el editor avisa y el total se recalcula.
* **Taller:** la tarjeta dice `Solo en 6 piezas` con sus colores. Van primero los diseños que llevan todas, luego los de algunas, las etiquetas y al final los nombres. Si llegan piezas que faltaban, solo se reabren los bordados de ese color.
* **También** en la hoja de producción, la ficha del ponchador y la bitácora (“Trasera solo en VERDE”). El cambio sube la versión de la orden.
* **Verificado:** `npm run build` sin errores. Los 18 productos existentes conservan su importe al recalcularlos (ensayo revertido). En Chromium: asistente, editor, taller y ambos PDF, con el mismo importe en pantalla y en la base; sin desbordes a 360, 390 y 1280 px. Se repitieron las pruebas de 2N y 2P. El operario no consulta tablas de clientes ni precios. Datos temporales borrados.
* **Decisiones por validar:**
  1. El cliente ve en su PDF el precio de un bordado solo cuando va en algunas piezas; sin ese renglón la suma no cuadraría.
  2. Se elige por color, no por talla.

### Entrega del Ajuste 2R (Claude, 2026-12-27) — PENDIENTE DE REVISIÓN

* **Por qué:** se asignaba por producto. Un pedido podía quedar a medias sin que nadie lo notara, y el operario dependía de que alguien le repartiera trabajo.
* **Migración `019_taller_compartido.sql`** (aplicada en `taller-pruebas`): el operario ve y trabaja todos los pedidos del taller, con todos sus productos. Tabla `participantes_pedido` y RPC `participar_en_pedido` y `poner_fecha_entrega`. `operario_asignado_id` queda solo como historial.
* **Migración `020_tags_boveda.sql`** (aplicada): columna `disenos_boveda.tags` y RPC `cambiar_tag`.
* **Taller:** el operario entra al Pizarrón, con lista y calendario completos. Abre un pedido y toca `Trabajar en este pedido`, o `Ayudar en este pedido` si ya hay alguien. `Taller` reúne los que tomó. Quien marca un avance queda anotado solo. Admin y encargado pueden agregar o quitar personas. Todo queda en la bitácora.
* **Pedido completo:** la pantalla del taller muestra todos los productos y cuántos faltan. Dentro de uno se avisa qué más lleva el pedido y, al terminarlo, se ofrece seguir con el siguiente.
* **Sin fecha:** al guardar o aprobar sin fecha se avisa, pero se permite. El pedido dice `Falta la fecha de entrega`, tiene su apartado en Pizarrón y calendario, y se corrige con `Poner fecha`. Tienda puede anotar la que falta aunque ya esté en producción; para cambiar una ya puesta usa `Solicitar cambio`.
* **Nombres:** ya no hay un botón de ubicación en cada uno. Al final de la lista está `¿Uno va en otro lugar?`; no ofrece la ubicación general y la × lo regresa.
* **Bóveda:** abre en carpetas por cliente. También se ve por `Tags` o `Todos`, y se ordena por nombre, más recientes o más antiguos. Los tags se ponen al crear o editar un diseño; se pueden renombrar o quitar de todos a la vez. La búsqueda encuentra por cliente, diseño o tag.
* **Verificado:** `npm run build` sin errores. En Chromium, con operario, tienda, encargado y admin a 360 y 1280 px: tomar y dejar un pedido, pedido sin fecha de principio a fin, nombres, bóveda y tags. Se repitieron los recorridos del taller de 2P y 2Q. El operario sigue sin leer clientes, precios, pagos, entregas, solicitudes ni bitácora. Datos temporales borrados.
* **Decisiones por validar:**
  1. Un operario puede avanzar un pedido aunque no lo haya tomado; queda anotado como participante.
  2. Quien ya tenía avance en un pedido quedó como participante. Lo asignado sin empezar quedó libre.
  3. Cada diseño sigue necesitando un cliente. Los propios del taller: ver 2S.

### Entrega del Ajuste 2S (Claude, 2026-12-27) — PENDIENTE DE REVISIÓN

* **Migración `021_disenos_del_taller.sql`** (aplicada en `taller-pruebas`): columna `clientes.es_taller`, uno solo, y el cliente `Taller` ya creado. Se reconoce por la marca, así que se le puede cambiar el nombre; no se puede eliminar.
* **Bóveda:** la carpeta `Taller` va primero y se ve aunque esté vacía.
* **Pedidos:** al elegir diseño, en el asistente y en un pedido ya creado, se separa `Del cliente` y `Del taller`. Los de otros clientes siguen sin aparecer. Se puede buscar por nombre o tag.
* **Verificado:** `npm run build` sin errores. En Chromium: crear un diseño del taller, usarlo en un pedido nuevo y en uno existente, y verlo como operario. Datos temporales borrados.
* **Nota para separar producción:** aplicar las migraciones `001` a `021`.

### Entrega del Ajuste 2T (Claude, 2026-12-27) — PENDIENTE DE REVISIÓN

* **Por qué:** un cliente suele tardar en volver a pedir, así que los recientes no ayudaban. Sustituye a “Clientes recientes” de 2F.
* **Paso Cliente:** la lista está cerrada hasta tocar `Buscar cliente`; entonces muestra a todos de la A a la Z y se filtra al escribir. Al final de la barra, un botón cuadrado cambia el orden: A–Z, Z–A o registrados más recientes.
* **Verificado:** `npm run build` sin errores y Chromium a 360 y 1280 px. Sin migraciones. Datos temporales borrados.

### Revisión de Ajustes 2M a 2T (Antigravity, 2026-12-28) — APROBADOS (sin correcciones bloqueantes)

* **Verificación prioritaria de seguridad en 2R (`019_taller_compartido.sql`):** **CONFIRMADO.** Aunque el operario ahora ve y toma todos los pedidos activos del taller (`mis_partidas_operario()` ya no filtra por asignación), las políticas RLS siguen bloqueando por completo al `operario` en `clientes`, `clientes_fiscales`, `pedidos_entrega`, `solicitudes_cambio`, `bitacora_actividad`, `pedidos_financiero`, `partidas_precios`, `ubicaciones_precios` y `pagos_pedido`. `perfiles_select` solo expone nombres/rol de compañeros participantes (sin correos, teléfonos ni contraseñas).
* **Auditoría de migraciones `016`–`021`:**
  * **2M (`016`):** Aprobado. `versiones_vigente_sin_eliminar`, `eliminar_version_diseno()` y `siguiente_version_diseno()` impecables.
  * **2N (`d55170e`), 2O (`afe2e80`), 2T (`7a6f445`):** Aprobados.
  * **2P (`017`):** Aprobado. Muy limpio el mecanismo `set_config('taller.avance', ..., true)` para que el operario solo toque `avance_taller`/`estado_piezas`/`notas_recepcion` vía RPC validada.
  * **2Q (`018`):** Aprobado. `recalcular_importes()` y reapertura selectiva por color en `contar_piezas_taller()` muy sólidos.
  * **2R (`019`, `020`) y 2S (`021`):** Aprobados con **2 correcciones menores NO bloqueantes** (recomendadas en una migración corta `022_blindaje_2r_2s.sql` antes de crear `taller-produccion`):
    1. *(2R — `019`):* En `participar_en_pedido()`, validar `pedido_en_taller(p_pedido_id)` en lugar de `estado_general NOT IN ('cotizacion', 'cancelado')`, para impedir que alguien entre o salga de un pedido ya `entregado`.
    2. *(2S — `021`):* En `proteger_credito_cliente()`, impedir modificar `clientes.es_taller` (cualquier rol en `INSERT`/`UPDATE`) para que nadie pueda apagar accidentalmente la carpeta `Taller` por API.
    3. *(Opcional en `022`):* En `poner_fecha_entrega()`, si se cambia una fecha que ya existía estando el pedido `en_produccion`/`control_calidad`/`listo_entrega`, subir `version_orden` para invalidar hojas impresas con la fecha anterior.
* **Las 17 decisiones de la sección 4 de `ENTREGA_AJUSTES_2M_2T.md` quedan VALIDADAS Y APROBADAS.**
* **Pruebas automáticas:** No bloquear la salida a producción por esto; agendar una suite ligera permanente (Vitest para lógica de precios/colores/medidas + 1 script SQL de verificación RLS del operario) al arrancar Fase 3.
* **Orden para separar `taller-produccion`:** (1) aplicar `022` en `taller-pruebas` → (2) pruebas reales de Nelson en celular → (3) crear `taller-produccion` aplicando `001`–`022` en orden + desplegar `crear-usuario` y `cambiar-acceso` + crear primer `admin` y datos de `Matriz` + subir fotos de gorras en lote → (4) separar ramas (`pruebas` → `taller-pruebas`, `main` → `taller-produccion`) y alojamiento comercial.
* **Atención en 2R:** a petición de Nelson, reemplaza dos reglas ya aprobadas: el candado de fecha de la `010` y que el operario viera solo lo asignado.
* **`REGLAS_DEL_SISTEMA.md` puesto al día:** servicio `vinil`, tipo de ubicación, guía del operario y sin estabilizador.

### Entrega del Bloque A de la Simplificación Definitiva (Claude, 2026-12-29) — PENDIENTE DE REVISIÓN

* **Por qué:** el pedido se quedaba atorado si nadie movía los estados a mano. Ahora sigue al trabajo del taller.
* **Migración `022_flujo_automatico_y_blindaje.sql`** (aplicada en `taller-pruebas`):
  * **Diseño:** al subir o marcar vigente un archivo, los productos que ya tienen todos sus archivos pasan a `Listo`. Asignar un diseño sin archivo los regresa a `Pendiente`.
  * **Trabajo:** al empezar, contar piezas o marcar avance, el pedido pasa a `en_produccion` y Tienda ya no lo edita libremente. Con todo terminado pasa a `listo_entrega`; si un producto se reabre, regresa.
  * **Entrega:** RPC `entregar_pedido` para admin, Tienda y encargado.
  * **Blindajes:** nadie entra ni sale de un pedido entregado; nadie cambia `clientes.es_taller`; cambiar una fecha ya puesta con el pedido en producción sube la versión de la orden.
  * **Motivo de pausa:** RPC `motivo_pausa`, que da al operario solo el último aviso de problema.
* **Pantallas:** `Avisar por WhatsApp` y `Marcar entregado`, con aviso de saldo y atajo para cobrarlo. El borrador se queda en el equipo y se borra al guardar, abortar o cerrar sesión. La tarjeta de un solo producto ya dice `Terminado`.
* **Verificado:** `npm run build` sin errores; 30 casos de la `022` en transacción revertida; ciclo completo en Chromium con operario, Tienda y encargado. El operario hizo cero consultas prohibidas. Datos temporales borrados.
* **Decisiones por validar:**
  1. La `022` no movió los pedidos que ya existían. `PED-0038`, `PED-0039` y `PED-0041` tienen todo terminado con un estado anterior: se pasan a `Listo` con el botón del pedido.
  2. Si todo está terminado pero hay un cambio por revisar, el pedido espera. Si el taller lo rechaza, pasa a `Listo` solo.
  3. En `MODIFICADO`, el operario ve el aviso de preguntar al encargado, no el texto del cambio: Tienda lo escribe libremente y podría incluir precios.
  4. Las fotos nuevas no caben en el borrador del equipo. Si se cierra la app, avisa que hay que elegirlas otra vez.

### Entrega del Bloque B de la Simplificación Definitiva (Claude, 2026-12-29) — PENDIENTE DE REVISIÓN

* **Por qué:** el mismo pedido estaba en tres secciones y había que saber en cuál se hacía cada cosa.
* **Navegación:** solo queda `Pedidos`. Barra de 4 botones, y de 2 para el operario. `/pizarron` y `/taller` llevan a `/pedidos`; los QR impresos siguen sirviendo.
* **Tienda:** `Por cobrar / aprobar`, `En taller` y `Para entregar`. En el pedido ya no ve controles del taller.
* **Encargado:** `Necesita atención`, `En trabajo` y `Listos`, más `Calendario`. Cada pedido sale en una sola pestaña.
* **Admin:** cambia entre la vista de Tienda y la de Taller.
* **Operario:** `Míos` y `Disponibles`, con su propia consulta. Tocar un pedido abre la guía.
* **`Historial`** reúne entregados y cancelados. Al volver de un pedido se regresa a la misma pestaña.
* **El pedido lo reúne todo:** admin y encargado mueven ahí semáforos, participantes, `Urgente`, avance y entrega. Ya no existe el panel del Pizarrón.
* **Verificado:** `npm run build` sin errores. En Chromium con los 4 roles, a 360 px, y admin también a 1280 px. El operario hizo cero consultas prohibidas y no puede abrir `/pedidos/nuevo` ni `/pedidos/:id`. Sin migraciones. Datos temporales borrados.
* **Decisiones por validar:**
  1. `Necesita atención` incluye también los vencidos y los que tienen todo terminado sin haber pasado a `Listo`.
  2. El encargado ve sus cotizaciones con un botón aparte, porque también puede levantar pedidos.
  3. El operario ya no ve el nombre del cliente en la lista; sí dentro de la guía, como antes.
  4. Tienda ya no tiene calendario y se quitaron los filtros de situación y servicio. La búsqueda encuentra por folio, cliente, persona o servicio.

### Entrega del Bloque C de la Simplificación Definitiva (Claude, 2026-12-29) — PENDIENTE DE REVISIÓN

* **Por qué:** levantar una gorra con el cliente enfrente pedía ver demasiados campos, y a un pedido guardado no se le podía agregar ni quitar un producto.
* **Migración `023_agregar_y_quitar_productos.sql`** (aplicada en `taller-pruebas`): RPC `agregar_producto` y `quitar_producto` para admin, tienda y encargado. Solo en `cotizacion`, `en_preparacion` o `listo_para_producir`, y con todos los productos en espera. Recalculan importes y anotan en la bitácora sin precios. El trigger `trg_ubicaciones_arte_nueva` de la 022 se volvió a crear para que respete el semáforo que se captura.
* **Captura corta:** quedan a la vista tipo, quién pone la mercancía, marca, color y cantidad. Servicio, piezas, descripción y foto van en `Más detalles`. También se pliegan medidas e instrucciones, estado del diseño, IVA y nota de turno. Cada bloque cerrado dice qué lleva adentro.
* **En el pedido:** `Agregar producto` abre los mismos campos del asistente, y cada producto tiene `Quitar` con confirmación.
* **Verificado:** `npm run build` sin errores. La 023 se ensayó en una transacción revertida. En Chromium, captura de 1 gorra, agregar un termo y quitarlo, con los totales correctos, como tienda a 360 px y admin a 1280 px. El encargado agrega sin precios. Con el pedido empezado no se ofrece ninguna de las dos cosas, y el operario no entra. Datos temporales borrados.
* **Decisiones por validar:**
  1. El único producto de un pedido no se puede quitar: ese pedido se cancela.
  2. Al quitar, los abonos no cambian; si el anticipo pedido era mayor que el nuevo total, baja a ese total.
  3. Si el pedido estaba listo para producir solo por el producto que se quitó, regresa a preparación.
  4. “Otro” sí muestra la descripción a la vista, porque sin ella no se sabe qué es.

### Entrega del Bloque D de la Simplificación Definitiva (Claude, 2026-12-29) — PENDIENTE DE REVISIÓN

* **Por qué:** había ocho nombres de estado, cuatro prioridades y varios controles que casi nadie usa.
* **5 estados:** `Cotización`, `Preparando`, `En trabajo`, `Listo` y `Entregado`; `Cancelado` solo en el Historial. La base conserva sus estados. Sin migración.
* **`Urgente`** es un interruptor, en el pedido nuevo y en el pedido. La Hoja de Producción solo muestra el recuadro si es urgente.
* **Quitados de la pantalla:** orden en la cola, `¿Quién aprobó?` (se guarda el nombre de la sesión) y `Requiere factura`.
* **Bóveda:** buscador y carpetas por cliente, con el Taller primero. La búsqueda encuentra por cliente, diseño y tag.
* **`REGLAS_DEL_SISTEMA.md`:** 5 estados, flujo automático, sección `Pedidos`, permisos nuevos y Bóveda.
* **Verificado:** `npm run build` sin errores. En Chromium con los 4 roles, a 360 y 1280 px: ninguna palabra anterior en las pantallas revisadas, sin desbordes ni errores de consola, y cero consultas prohibidas del operario. También la Hoja de Producción. Datos temporales borrados.
* **Decisiones por validar:**
  1. Los pedidos que tenían prioridad `alta` o `baja` se ven como normales. Hoy son PED-0038 y PED-0041, los dos con `alta`.
  2. Un tag se corrige o se quita al escribirlo completo en el buscador de la Bóveda.
  3. La Bóveda ya no tiene filtro por servicio ni orden por fecha; descargar y editar están al abrir el diseño.
  4. Dos clientes ya tenían `Requiere factura` encendido: se conserva en la base, solo se ocultó.
  5. Los avisos de la base sobre cambios (“ya entró a producción”) y la bitácora anterior conservan sus palabras.

### Revisión de la Simplificación Definitiva — Bloques A a D (`82a1fbf`, `2d37432`, `cdddfb4`, `9294a09`, `022`, `023`) — APROBADO (sin correcciones bloqueantes)

* **Migración `022_flujo_automatico_y_blindaje.sql`:** Seguridad y concurrencia verificadas línea por línea. `avanzar_pedido_desde_partida()` bloquea el pedido con `FOR UPDATE` evitando condiciones de carrera si dos operarios terminan a la vez; `recalcular_arte_partida()` usa `ORDER BY 1` previniendo deadlocks; `pedido_listo_sin_cambios()` espera correctamente a que un cambio aceptado tenga `aplicado_en`; `entregar_pedido()` y `motivo_pausa()` mantienen blindaje estricto por rol (el operario solo lee el último `alerta_problema` de una partida en pausa activa, sin abrir `bitacora_actividad`); los 3 blindajes de 2R/2S (`participar_en_pedido`, `es_taller`, `poner_fecha_entrega`) quedaron bien aplicados.
* **Migración `023_agregar_y_quitar_productos.sql`:** `exigir_pedido_sin_empezar()` centraliza bloqueo `FOR UPDATE` y estado sin iniciar; `agregar_producto()` es idempotente por UUID, ignora precios para `encargado_taller` y usa `taller.captura` para respetar el semáforo elegido; `quitar_producto()` impide eliminar el único producto, recalcula totales, ajusta `anticipo_requerido` al nuevo total y revierte `listo_para_producir` si correspondía.
* **Bloques B y D (Unificación de `Pedidos` y 5 estados humanos):** Navegación plana (4 botones en móvil, 2 para operario), redirecciones compatibles para `/pizarron`, `/taller` y QR, y cero consultas prohibidas del operario.
* **Las 19 decisiones de la sección 4 de `ENTREGA_SIMPLIFICACION_A_D.md` (1–17 de A–D y 18–19 de 2U) quedan VALIDADAS Y APROBADAS.**
* **Listo para paso a producción (`taller-produccion`):** tras las pruebas finales de Nelson en celular real (incluida subida de `.EMB`/`.DST`), aplicar en orden **`001` a `023`**, desplegar `crear-usuario` y `cambiar-acceso`, crear el primer `admin`, separar ramas (`pruebas` → `taller-pruebas`, `main` → `taller-produccion`) y configurar alojamiento comercial. Operar 2 semanas reales antes de Fase 3.

### Revisión del Ajuste 2U (`80faba2`) — APROBADO (sin correcciones bloqueantes)

* **Código verificado (`colores.ts`, `leer-bordado.ts`, `editor-hilos.tsx`, `formulario-version.tsx`):** Probado contra 1,817 `.EMB` y 65 `.DST` reales del taller con cobertura sobresaliente (100% puntadas, 100% colores en `.EMB` incluyendo `sequence list` de Wilcom anterior, 65/65 vistas previas `.DST`). Muy buena separación `esNeutro` en `colorMasCercano` evitando falsos verdes en grises medios, y bandera `delArchivo` conservando ediciones manuales al cambiar de archivo.
* **Las 3 decisiones planteadas quedan VALIDADAS Y APROBADAS:**
  1. Permitir guardar hilo `Madeira` con color y sin código (rechazando códigos incompletos de 1–3 dígitos): aprobado (indispensable para los `.EMB` con carta `Default`).
  2. Comparar blancos/grises/negros solo entre neutros: aprobado.
  3. Colores de muestra en vista previa `.DST` con aviso al subirlo (sin nota en la miniatura guardada): aprobado.
* **Pendiente manual en `taller-pruebas`:** subir 1 `.EMB` y 1 `.DST` reales desde la pantalla de Bóveda en https://gestion-taller-gules.vercel.app (y probar en celular real).

### Entrega de los Diagramas tech-pack (Claude, 2026-12-29) — PENDIENTE DE REVISIÓN

* **Commit `1e021b0`, sin migración.** Es la edición de Antigravity en `diagrama-producto.tsx`. Único cambio encima: la línea de la espalda del chaleco salía de la silueta.
* **Verificado:** los 9 productos en Chromium a 360 y 1280 px, elegir y cambiar zona en un pedido real, y los dos PDF con gorra y playera, sin cortes ni desbordes.

### Entrega del Ajuste 2Y: 3 roles, Modo Taller y campana (Claude, 2026-12-29) — PENDIENTE DE REVISIÓN

* **Migración `024_modo_taller_y_campana.sql`,** aplicada directo en `taller-pruebas` (sin `supabase db push`).
* **3 roles:** `operario` se ve como `Taller` en toda la app. Usuarios ofrece Administrador, Tienda y Taller. La base rechaza asignar `encargado_taller`; las cuentas que lo tienen siguen funcionando.
* **Taller sube versiones** (`.emb .dst .svg .ai .dxf`) y marca la vigente. Solo en la carpeta del diseño, a su nombre y sin poder apuntar a archivos de otro diseño.
* **Modo Taller:** `Pendientes`, `En curso` y `Terminados`. `Empezar` sustituye el conteo de piezas. Orden: ubicación, diseño, código Madeira, piezas.
* **`Pendiente por…`** (`pendiente_por`) sustituye a `Reportar problema`.
* **`completar_codigo_madeira`:** exactamente 4 dígitos, versión vigente, diseño de un pedido en el taller y color igual al de la pantalla. La bitácora guarda quién lo capturó.
* **Campana:** tabla `notificaciones`, tres avisos y revisión cada 60 segundos.
* **Corregido de la 023:** pausar un producto que no se empezó ya no impide agregar o quitar productos.
* **Corregido de los diagramas:** en la guía, los letreros `DERECHA` e `IZQUIERDA` salían cortados.
* **Pedidos anteriores con faltantes anotados** (hoy PED-0040): la guía dice qué falta y ofrece `Ya llegaron todas`.
* **Verificado:**
  * `npm run build` sin errores de TypeScript.
  * 97 pruebas de permisos en transacción revertida, antes y después de aplicar. Tras subir versiones y capturar códigos, `operario` sigue leyendo 0 filas de las 9 tablas protegidas.
  * Chromium a 360 y 1280 px con Administrador, Tienda y Taller, más una sesión de encargado anterior. Incluye subir un `.DST` y un `.EMB` reales como Taller, 0 consultas prohibidas y sin errores de consola.
  * Datos, archivos, avisos y cuentas temporales borrados; la base quedó igual que antes de las pruebas.
* **Función `crear-usuario`:** publicada en `taller-pruebas` (versión 3), con autorización de Nelson. Ya no acepta `encargado_taller`. Falta crear una cuenta real con ella desde Usuarios.
* **Sin probar:** celulares reales y la app instalada.
* **Decisiones por validar:**
  1. `Pendiente por…` tiene dos botones: `Avisar y seguir` y `Avisar y pausar`.
  2. Taller puede subir la imagen de vista previa además del archivo de producción, pero no PDF ni referencias.
  3. Taller ve todo el historial de versiones, con fecha y sin autor, y no puede eliminar.
  4. Un encargado anterior se ve como `Taller (encargado)` y recibe avisos de pedido nuevo y de `Pendiente por…`.
  5. Sin encargados, solo Administrador cambia el semáforo de piezas y resuelve las solicitudes de cambio.
  6. Un código Madeira equivocado se corrige subiendo otra versión.
  7. Un `.DST` no trae colores: si nadie captura los hilos, no hay códigos que completar.
  8. El aviso de pedido nuevo sale una sola vez por pedido, cuando un producto tiene diseño y piezas listos.
  9. La campana no suena ni avisa con la app cerrada.

### Entrega del Ajuste 2Z: foto por marca y modelo, pasos sin menús y muestra a petición (Claude, 2026-12-30) — PENDIENTE DE REVISIÓN

* **Migración `025_modelo_y_revision.sql`,** aplicada directo en `taller-pruebas` (sin `supabase db push`).
* **Pestañas del taller:** Administrador en `Ver como Taller` ve las mismas que Taller (`Pendientes`, `En curso`, `Terminados`). `Necesitan atención` pasó de pestaña a botón.
* **Foto automática:** el catálogo guarda marca y modelo. Al elegirlos en un pedido, la foto se pone sola; si no hay, quedan `Tomar foto` y `Galería`. Una foto propia no se cambia.
* **Productos:** foto y tipo, marca y modelo, servicio y quién pone la mercancía, cantidades, estado de las piezas y descripción opcional. En `Otro`, la descripción es obligatoria y va arriba.
* **Sin menús anidados** en los pasos: medidas, instrucciones, estado del diseño, pegar nombres, IVA y nota de turno quedan a la vista.
* **Primera pieza o muestra:** solo Administrador la pide, al levantar el pedido o después. Avisa a Taller por la campana si el pedido ya está en el taller. Sin pedirla, Taller termina directo.
* **Verificado:**
  * `npm run build` sin errores de TypeScript.
  * 47 pruebas de base en transacción revertida, sobre lo aplicado y recreando la migración completa.
  * Chromium a 360 px con Administrador, Tienda y Taller, y a 1280 px con Administrador. 0 consultas prohibidas y sin errores de consola. Los dos PDF, con y sin muestra.
* **Sin probar:** celulares reales y la app instalada.
* **El catálogo está vacío:** la foto automática empieza a funcionar al subir fotos con marca y modelo.
* **Decisiones por validar:**
  1. Taller confirma que la muestra se aprobó; Tienda solo ve el estado.
  2. El servicio viene sugerido según el producto y se puede cambiar.
  3. El modelo es opcional.

### Entrega del Ajuste 2Z.1: estado del diseño automático (Claude, 2026-12-30) — PENDIENTE DE REVISIÓN

* **Migración `026_estado_del_diseno_automatico.sql`,** aplicada directo en `taller-pruebas` (sin `supabase db push`). No cambió ningún pedido abierto.
* **Estado del diseño:** ya no se elige al levantar el pedido. `Falta diseño`, `Pendiente de revisión` o `Listo`, según lo elegido en cada ubicación. Con varias ubicaciones manda la más atrasada. Después de guardar, la base lo mantiene al día.
* **Botones:** `Elegir de la bóveda` (con `Nuevo diseño` dentro) y `El cliente aún no lo envía`. La marca se ve en el pedido, en la guía del taller y en la hoja de producción, y se quita sola al asignar el diseño.
* **Verificado:** `npm run build` sin errores; 19 pruebas de base en transacción revertida, antes y después de aplicar; Chromium a 360 px como Administrador y a 1280 px como Tienda, más la guía como Taller, sin consultas prohibidas ni errores de consola.
* **Sin probar:** celulares reales y la app instalada.
* **Decisiones por validar:**
  1. Marcar `El cliente aún no lo envía` es opcional: sin diseño y sin marcarlo también se puede seguir.
  2. Un diseño con versión vigente pero sin archivo de producción cuenta como `Pendiente de revisión`.
  3. En el detalle del pedido, Administrador conserva la lista para corregir el estado a mano.

### Revisión de Diagramas tech-pack y Ajustes 2Y, 2Z y 2Z.1 (`1e021b0`, `4188f6b`, `d358703`, `d4dca88`, `024`–`026`) — APROBADOS (sin correcciones bloqueantes)

* **Diagramas tech-pack (`1e021b0`):** Aprobado. Buen ajuste en la espalda del chaleco y verificación de los 9 productos y ambos PDFs.
* **Ajuste 2Y (`024_modo_taller_y_campana.sql` + `crear-usuario` v3):** Seguridad verificada línea por línea. `ruta_de_version()` impide path-injection al subir versiones como `operario` ("Taller"); `versiones_insert_operario` y `marcar_version_vigente()` mantienen aislado el historial a `disenos_para_operario()` sin dar `UPDATE` directo; `notificaciones` restringe escritura a `SECURITY DEFINER`, valida `enlace ~ '^/[^/]'` contra open-redirects y nunca copia bitácora ni expone clientes/precios; `completar_codigo_madeira()` bloquea la versión con `FOR UPDATE`, valida 4 dígitos exactos, color/orden vigentes y deja rastro en bitácora; `exigir_pedido_sin_empezar()` corrige el bloqueo de `023` en partidas pausadas sin avance.
* **Ajuste 2Z (`025_modelo_y_revision.sql`):** Aprobado. `seguir_foto_catalogo()` respeta fotos propias; `guardar_modelo()` conserva concurrencia optimista y candados; `proteger_revision()` y `pedir_revision()` restringen la solicitud de primera pieza o muestra únicamente a `admin` (notificando al taller solo si el pedido ya está en piso).
* **Ajuste 2Z.1 (`026_estado_del_diseno_automatico.sql`):** Aprobado. `diseno_por_enviar` se limpia automáticamente por trigger al asignar diseño; `arte_de_partida()` y `recalcular_arte_partida()` mantienen el estado sincronizado respetando `en_ponchador`. *(Nota menor no bloqueante: agregar `NOTIFY pgrst, 'reload schema';` si se edita una migración futura; en `taller-pruebas` ya quedó activo).*
* **Todas las decisiones planteadas quedan VALIDADAS Y APROBADAS** (9 de 2Y, 3 de 2Z y 3 de 2Z.1).
* **Pendiente antes de producción (`taller-produccion`, migraciones `001`–`026`):** según el plan acordado, siguen **Bloque 2 (`2V`: baja limpia de usuarios + Empresa primero con contacto opcional)**, **Bloque 3 (`2X`: Asistente Diseños → Productos + jerarquía de botones)** y **Bloque 4 (`2W`: Bóveda con ponchado al crear, filtros y tags en MAYÚSCULAS con aviso al Admin)**, más pruebas en celular real y creación de una cuenta real con `crear-usuario` v3. *(Post-lanzamiento inmediato: Catálogo jerárquico de fotos + Portal de Digitalizadores).*

### Entrega del Bloque 2 (`2V`): baja limpia de usuarios y Empresa primero (Claude, 2026-12-30) — PENDIENTE DE REVISIÓN

* **Migración `027_empresa_primero.sql`,** aplicada directo en `taller-pruebas` (sin `supabase db push`). `nombre_contacto` ya acepta `NULL` y el `CHECK` `clientes_empresa_o_contacto` exige al menos un nombre con texto. No cambió ningún cliente existente.
* **Funciones de BD revisadas:** solo `clientes_de_boveda()` cambia, para ordenar por el nombre visible. `clientes_de_mis_partidas()` entrega las dos columnas por separado y no necesita ajuste. Ningún trigger ni texto de bitácora usa esos nombres.
* **Migración `028_ultimo_administrador.sql`,** aplicada igual. La base rechaza dar de baja, cambiar de rol o borrar al último administrador activo, también con un cambio directo o con dos a la vez. 11 pruebas en transacción revertida, antes y después de aplicar, más una de espera entre dos sesiones.
* **Usuarios:** `Dar de baja`, con confirmación, reemplaza a `Desactivar`. La persona sale de la lista y queda en `Mostrar dados de baja (n)`, al final, con `Reactivar`. No se borra nada de `auth.users` ni de `perfiles_usuarios`. Si se intenta crear una cuenta con el correo de alguien dado de baja, la app lo explica.
* **Clientes:** el formulario pide `Empresa` y luego `Nombre de contacto (opcional)`; basta con uno. También en el alta rápida de Nuevo Pedido.
* **Nombre visible:** `src/lib/clientes.ts` (nombre, contacto, orden y búsqueda) y el componente `NombreCliente`. Se usan en Clientes, buscador, resumen, Pedidos, detalle, Historial, Bóveda, Taller, entregas, WhatsApp y los dos PDF. El orden no distingue acentos.
* **Verificado:**
  * `npm run build` sin errores de TypeScript.
  * 24 pruebas de base en transacción revertida, antes y después de aplicar. Taller lee 0 filas de las 9 tablas privadas.
  * Chromium a 360 y 1280 px con Administrador, Tienda y Taller: alta solo con empresa, pedido completo, Bóveda, Historial, guía y los dos PDF, sin `null` ni guiones sueltos. 0 consultas prohibidas y sin errores de consola.
  * Baja de un usuario temporal: con la sesión que ya tenía abierta lee 0 filas en 12 tablas, no abre archivos, las funciones lo rechazan y no puede reactivarse solo. Al recargar o volver a entrar ve `Tu cuenta no está activa`.
  * Datos y usuarios temporales borrados; los conteos de la base quedaron iguales.
* **Sin probar:** celulares reales y la app instalada.
* **Decisiones por validar:**
  1. No se agregó `ban_duration` ni se tocó `cambiar-acceso`: `activo = false` ya corta datos, archivos y funciones. La cuenta todavía puede autenticarse, pero solo ve el aviso.
  2. Siempre queda un administrador activo: lo garantiza la base desde la `028` (autorizado por Nelson).
  3. El saludo de WhatsApp y `Quién recibe` usan el contacto si existe; si no, la empresa.
  4. En listas desplegables y otros textos de un renglón se lee `Empresa · Contacto`, para distinguir dos contactos de la misma empresa.

### Revisión del Bloque 2 (`2V`: `a20397b`, `4827d5e`, `027`, `028`) — APROBADO (sin correcciones bloqueantes)

* **Migración `027_empresa_primero.sql` y `src/lib/clientes.ts`:** Aprobado. `clientes_empresa_o_contacto` asegura al menos un nombre con texto, `clientes_de_boveda()` ordena por nombre visible y `lib/clientes.ts` centraliza formato, búsqueda y orden sin acentos evitando duplicados o `"null"` en pantallas, WhatsApp y ambos PDFs.
* **Migración `028_ultimo_administrador.sql`:** Excelente blindaje con `pg_advisory_xact_lock` en `AFTER UPDATE/DELETE` impidiendo que dos administradores concurrentes o un cambio directo dejen el sistema sin administrador activo.
* **Las 4 decisiones planteadas quedan VALIDADAS Y APROBADAS.**
* **Siguiente paso:** quedan **Bloque 3 (`2X`: Asistente Diseños → Productos + jerarquía de botones)** y **Bloque 4 (`2W`: Bóveda con ponchado al crear, filtros y tags en MAYÚSCULAS con aviso al Admin)** antes de la validación en celular real y separar `taller-produccion` (`001`–`028`+).

### Entrega del Bloque 3 (`2X`): Diseños antes que Productos y botones en 3 niveles (Claude, 2026-12-30) — PENDIENTE DE REVISIÓN

* **100% frontend:** sin migraciones ni cambios en funciones.
* **Paso 2, `Diseños` (`paso-disenos.tsx`):** elige uno o varios de `Del cliente` y `Del taller`, o crea uno con `Nuevo diseño` sin perder el avance. Sin diseño elegido, dos botones de un toque: `Sin diseño (solo nombres o etiqueta)` y `El cliente aún no envía el logo`. `Siguiente` nunca se bloquea.
* **Qué falta:** `Falta el logo del cliente` (rojo) y `Falta el ponchado` (ámbar) tienen texto, ícono y color propios. En láser y vinil dice `Falta el archivo de láser` o `de corte`.
* **Paso 3, `Productos` (`paso-productos.tsx` y `ubicaciones-producto.tsx`, antes `paso-arte.tsx`):** cada producto y sus ubicaciones van en la misma tarjeta.
  * Con un solo diseño, se coloca solo si coincide el servicio.
  * Con varios, son botones de un toque. Los de otro servicio van al final, sin poder usarse, y dicen por qué.
  * Un aviso, que no detiene, nombra los diseños elegidos que ningún producto lleva.
  * Con `Sin diseño`, la primera ubicación empieza en `Nombres` y la segunda en `Etiqueta`.
* **Borrador:** lleva `version: 2`. Uno anterior se convierte sin perder lo capturado: los diseños se toman de sus ubicaciones. Uno dañado se borra.
* **`Agregar producto`:** una sola pantalla, sin Cliente ni Diseños. Ofrece los diseños que ya lleva el pedido.
* **Botones (`ui/button.tsx`):** Principal con relleno sólido; Secundario con contorno; Peligro con borde grueso rojo y fondo claro. Las opciones y pestañas elegidas ya no parecen botón principal: se marcan con contorno, fondo suave y negrita. Los botones de solo ícono no llevan contorno.
* **Un principal por bloque:** pasaron a secundarios `Nuevo cliente` (en el asistente), `Registrar abono`, `Agregar nota`, `Solicitar cambio`, `Ayudar en este pedido`, `Descargar diseño` y `Guardar` de códigos Madeira. `Terminar trabajo` y `listo en todas` dejan el verde y usan el estilo principal.
* **Verificado:**
  * `npm run build` sin errores de TypeScript.
  * Chromium a 360 y 1280 px con Administrador y Tienda, 47 comprobaciones en cada una de las 4 combinaciones: los 5 casos pedidos, revisando lo guardado en la base; 7 borradores viejos, incompletos o dañados; y un solo botón principal por paso, sin desborde.
  * Taller, a los dos tamaños: empezar, marcar listo y llegar a `Terminar trabajo`. 0 consultas prohibidas y sin errores de consola.
  * Datos y usuarios temporales borrados; los conteos de la base quedaron iguales.
* **Sin probar:** celulares reales, la app instalada y los 2 PDF (no cambiaron).
* **Decisiones por validar:**
  1. Al elegir un segundo diseño, el primero se quita de las ubicaciones que todavía no tienen lugar; donde ya se dijo el lugar, se queda.
  2. En `Agregar producto`, si el pedido lleva un solo diseño, también se coloca solo. Se puede cambiar o quitar.
  3. Un diseño elegido en el paso 3 se suma a los del pedido y queda a un toque en los demás productos.
  4. En Clientes, en celular, `Eliminar` muestra solo el ícono para no ocupar otro renglón.

### Ajuste `2X.1`: el diseño se elige en cada ubicación (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Pedido por Nelson al usar `2X`:** elegir varios diseños juntos confunde; si al frente solo va uno, no se sabe qué hacer con el otro. **Sustituye el paso `Diseños` de `2X`** y sus decisiones por validar 1, 2 y 3.
* **Asistente de 3 pasos:** `Cliente → Productos → Presupuesto`. Se quitó `paso-disenos.tsx`. 100% frontend, sin migraciones.
* **`Qué lleva y dónde` (`ubicaciones-producto.tsx`):** cada ubicación es una tarjeta con este orden: `Diseño / Nombres / Etiqueta`, `¿Qué diseño va aquí?` (uno solo), `¿Dónde va?` (lista o su propio dibujo), medidas e instrucciones.
* **Nada se coloca solo.** En una ubicación vacía, los diseños ya usados en el pedido quedan a un toque. `Agregar producto` ofrece igual los del pedido guardado.
* **Sin diseño:** se elige `Nombres` o `Etiqueta`, o `El cliente aún no lo envía`, en cada ubicación.
* **Borrador `version: 3`:** los anteriores se convierten sin perder lo capturado; un diseño que no se había colocado queda a un toque.
* **Verificado:** build sin errores; Chromium a 360 y 1280 px con Administrador y Tienda, 56 comprobaciones en cada una de las 4 combinaciones, revisando lo guardado en la base; Taller sin consultas prohibidas; datos temporales borrados.
* **Interruptor `Urgente` (`casilla.tsx`):** pedido por Nelson; en pantallas con poco contraste no se sabía si estaba encendido. Apagado: fondo blanco, contorno y círculo oscuros, `Urgente: No`. Encendido: relleno azul, círculo blanco con palomita, recuadro marcado y `Urgente: Sí`. Las casillas normales no cambian. Probado el componente solo: toque, teclado, 360 y 1280 px, y simulando poco contraste.
* **Sin probar:** celulares reales y la app instalada.

### Ajuste `2X.2`: al taller solo llegan pedidos completos (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Pedido por Nelson:** un pedido aprobado sin fecha, piezas o diseño pasaba al taller al guardarlo. Aprobado no es completo. **Cambia lo acordado en `2R`** (entrar al taller sin fecha).
* **Decidido por Nelson:** sin ponchado no pasa; basta una parte de las piezas; la fecha se pone al final, ya con anticipo, diseño y piezas.
* **Migración `029_solo_completos_al_taller.sql`** (aplicada en `taller-pruebas` con `db query`, autorizada por Nelson; ensayada antes con reversa):
  * `faltas_pedido()` dice qué falta. `trg_pedidos_completo` decide el estado: `en_preparacion` (`Por completar`) o `listo_para_producir` (`Por empezar`). Sustituye la promoción anterior, que pasaba con un solo producto en verde.
  * Se revisa al cambiar diseño, piezas, nombres, productos, abonos, anticipo, crédito o fecha. Si vuelve a faltar algo y nadie ha empezado, regresa. Queda en la bitácora.
  * El operario no ve ni empieza lo incompleto (`pedido_en_taller`, `mis_partidas_operario`). Un administrador tampoco puede empezarlo ni saltarse el paso.
  * Regresaron a `Por completar`: `PED-0046`, que no tenía fecha. `PED-0043`, `0044`, `0045` y `0047` ya estaban en `en_preparacion`; ahora el taller deja de verlos.
* **Pantallas:** pestaña `Por completar` en la vista de Tienda, con lo que falta en cada pedido; aviso en el pedido; la fecha solo aparece cuando lo demás está completo; botones `Aprobar, por completar` y `Aprobar y pasar al taller`. Tienda puede marcar qué piezas llegaron mientras el pedido se completa. La Hoja de Producción de uno incompleto dice `NO PRODUCIR`.
* **Verificado:** build sin errores; Chromium a 360 y 1280 px con Administrador y Tienda, 26 o 27 comprobaciones nuevas y las 56 de `2X.1` en cada combinación, con Taller a la vez y sin consultas prohibidas; datos temporales borrados.
* **Sin probar:** celulares reales, la app instalada y los PDF.
* **Por validar:** 1. La lista de nombres pendiente también detiene el pase. 2. Un `Listo` puesto a mano en Diseño por un administrador cuenta como completo. 3. Un pedido que ya tenía fecha la conserva y entra con ella al completarse.

### Ajuste `2X.3`: lista “Falta ponchado” en la Bóveda (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Pedido por Nelson:** desde `2X.2` el taller no ve los pedidos sin ponchado, así que tampoco se enteraba de cuáles hay que hacer.
* **Entregado (primero solo pantalla):** en la Bóveda, un renglón `Falta ponchado: N diseños` abre la lista de los que no tienen archivo de producción vigente, del más antiguo al más nuevo. Lo ven todos los roles; Taller y Administrador suben ahí mismo la versión, y el diseño sale de la lista. Cada uno dice si es Bordado o Láser. Sin cliente, precios ni pedidos en la lista; al abrir un diseño sí se ve su cliente, como ya pasaba.
* **Migración `030_disenos_por_ponchar.sql`** (aplicada en `taller-pruebas` con `db query`, autorizada por Nelson; ensayada antes con reversa): `disenos_por_ponchar()` devuelve qué diseños sin archivo espera un pedido aprobado y si urge; ni pedido, ni cliente, ni precios. La lista los pone primero, en `Los espera un pedido`, con la insignia `Urgente`; los demás quedan en `Sin pedido aprobado`.
* **Migración `031_taller_sube_ponchado.sql`** (aplicada en `taller-pruebas` con `db query`, autorizada por Nelson; ensayada antes con reversa): corrige una falla anterior a la `029`. Al subir Taller el archivo de un diseño que ya estaba en un pedido, la versión no quedaba vigente (403) y el pedido seguía detenido, porque `proteger_columnas_partida` también frenaba el cambio automático del semáforo. Ahora solo pasa el que hace `recalcular_arte_partida`; a mano, Taller sigue sin poder cambiarlo.
* **No es `2W`:** siguen pendientes ahí el ponchado al crear, los demás filtros y los tags.
* **Verificado:** build sin errores; Chromium a 360 y 1280 px con Administrador, Tienda y Taller, de 15 a 19 comprobaciones en cada combinación, con subida real de archivo hasta que el pedido pasa al taller, y Taller sin consultas prohibidas; datos y archivos temporales borrados. Sin probar en celulares reales.

### Revisión del Bloque 3 (`2X` y `2X.1`–`2X.3`: `1d26ada`, `a1a7fa6`, `78aa7d2`, `847c463`, `52f45bb`, `029`–`031`) — APROBADOS (sin correcciones bloqueantes)

* **Asistente 3 pasos y botones (`2X`, `2X.1`, `1d26ada`):** Excelente corrección basada en uso real de Nelson: elegir el diseño en cada ubicación evita confusiones con varios diseños, reduce a 3 pasos limpios y conserva compatibilidad de borradores (`version: 3`). Buena jerarquía de botones en 3 niveles y alto contraste en `Urgente`.
* **Migración `029_solo_completos_al_taller.sql` (`2X.2`):** Regla de negocio y candados impecables. `faltas_pedido()` y `decidir_pedido_completo()` centralizan en BD el paso `en_preparacion` ↔ `listo_para_producir`, impiden fijar fecha antes de estar completo y bloquean el inicio (incluso para Admin) en pedidos incompletos. `trg_pedidos_notificar` actualizado correctamente para disparar también al poner la fecha.
* **Migración `030_disenos_por_ponchar.sql` y `031_taller_sube_ponchado.sql` (`2X.3`):** `disenos_por_ponchar()` prioriza diseños esperados por pedidos aprobados/urgentes sin exponer pedido, cliente ni precios a `operario`. Excelente fix en `031` con `taller.arte` dentro de `recalcular_arte_partida()` permitiendo que Taller active el paso al taller al subir un ponchado sin darle permiso manual sobre `estado_arte`.
* **Decisiones validadas y aprobadas:** decisión 4 de `2X` (las 1–3 quedaron sustituidas por `2X.1`) y las 3 decisiones de `2X.2` (lista de nombres detiene el pase, `Listo` manual de Admin cuenta, fecha previa se conserva).
* **Siguiente paso:** queda únicamente el **Bloque 4 (`2W`: Bóveda con ponchado al crear, filtros y tags en MAYÚSCULAS con aviso al Admin)** antes de la prueba final en celular real y separar `taller-produccion` (`001`–`031`+).

### Entrega del Bloque 4 (`2W`): ponchado al crear, tags en MAYÚSCULAS y mejoras de piso (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Migración `032_tags_mayusculas.sql`** (aplicada en `taller-pruebas` con `db query`; ensayada antes con reversa):
  * Tags recortados, en MAYÚSCULAS y sin repetir: los 3 que había se convirtieron y un trigger lo asegura siempre.
  * Aviso `tag_nuevo` a los administradores cuando otra persona estrena un tag. No detiene el guardado y no lleva cliente ni nombre del diseño.
  * `cambiar_tag` queda solo para `admin`. **No era así:** desde la `020` también podían Tienda y el encargado.
  * **Permiso nuevo para Taller:** antes no podía crear diseños. Ahora sí, para clientes activos, y sube la referencia solo de un diseño que está por crear. No edita ni elimina. Tienda no cambia.
* **Crear diseño:** `Dejar pendiente` (por defecto) o `Cargar ponchado ahora` (`archivo de láser` o `de corte` según el servicio), con lectura del archivo, vista previa y `Secuencia de bordado`; queda con su `v1` vigente. Si falla la subida, el diseño no se duplica: se reintenta solo el archivo o se deja pendiente. También funciona desde un pedido. `formulario-version.tsx` y el alta comparten `campos-version.tsx`.
* **Bóveda:** `Filtrar` muestra todos los tags y cuántos diseños tiene cada uno; `Ordenar por` `A–Z`, `Más recientes` o `Más antiguos`, con `Taller` siempre primero. `Falta ponchado` se filtra, pero conserva su propio orden.
* **Tags al capturar:** al tocar `Escribe un tag` se abren los existentes. Al abrir el aviso, el administrador elige `Dejar`, `Reemplazar por uno existente` o `Quitar`; también puede corregir cómo está escrito.
* **`Pendiente por…`:** los 4 motivos pedidos, en botones grandes sobre el campo. Sustituyen a los 5 anteriores (`Falta el archivo` ya no aplica desde `2X.2`).
* **`Sonido en avisos`:** apagado por defecto y guardado en el equipo. Encendido, la app también revisa cada 60 s con la ventana oculta. Al recargar, el navegador pide un toque antes de volver a sonar.
* **Verificado:** build sin errores; ensayo revertido de la `032` con 32 comprobaciones, con Taller leyendo 0 filas de las 9 tablas privadas; Chromium a 360 y 1280 px con Administrador, Tienda y Taller, de 40 a 61 comprobaciones en cada combinación, con un `.EMB` y un `.DST` reales (copias). Datos, archivos y avisos temporales borrados; los conteos quedaron iguales.
* **Sin probar:** celulares reales, la app instalada y el timbre de oído (se comprobó que se genera, una vez por revisión).
* **Por validar:** 1. Taller puede subir la referencia al crear; sin ella, un diseño pendiente no diría qué ponchar. 2. Mientras un tag solo esté en diseños eliminados, volver a usarlo avisa como nuevo.
* **Siguiente paso:** prueba en celular real y separar `taller-produccion` (`001`–`032`).
* **Notas para planear lo que sigue:** `ENTREGA_2Y_A_2W.md` reúne lo hecho de `2Y` a `2W`, el estado de `taller-pruebas`, lo no probado y las preguntas por decidir.

### Revisión del Bloque 4 (`2W`: `f35f655`, `032_tags_mayusculas.sql`) — APROBADO (sin correcciones bloqueantes)

* **Migración `032_tags_mayusculas.sql`:** Seguridad y consistencia verificadas línea por línea. `normalizar_tags()` recorta, pasa a MAYÚSCULAS y deduplica preservando orden; `notificar_tags_nuevos()` codifica el tag en UTF-8 hex seguro para URLs y solo notifica a `admin` sin incluir cliente ni nombre de diseño; `cambiar_tag()` queda correctamente restringido a `admin`; `disenos_insert_operario` y `puede_subir_archivo()` permiten a Taller crear diseños y subir referencia únicamente para diseños aún inexistentes y en su propia carpeta (cero path-injection, y Taller mantiene 0 filas en las 9 tablas privadas).
* **Mejoras de piso (`Pendiente por…` + `Sonido en avisos`):** Chips de 1 toque bien integrados y timbre por Web Audio API sin archivos externos.
* **Las 2 decisiones planteadas quedan VALIDADAS Y APROBADAS** (referencia al crear como Taller y aviso si se reutiliza un tag solo presente en diseños eliminados).
* **Cierre pre-producción completo:** los 4 bloques acordados (`2Y`, `2V`, `2X`, `2W`) + migraciones `001`–`032` están **APROBADOS**. Coincido 100% con Claude: **no agregar funciones nuevas antes de la prueba en celular real y separar `taller-produccion`**.

### Entrega de Pulido UX — Bloque A (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Alcance:** solo pantallas, a partir de `AUDITORIA_UX_2026-12-31.md`. Sin migraciones ni cambios de permisos o reglas.
* **Correcciones críticas:**
  * Confirmar o aprobar un pedido en $0 pregunta antes, al crearlo y desde su ficha (Tienda y Administrador).
  * `¿Ya están las piezas en el taller?` sale sin respuesta y es obligatoria: `Sí, todas`, `Una parte` o `Todavía no`; luego quién las pone. Sustituye los dos selectores y el `Completo en taller` supuesto. Un borrador anterior que nunca la contestó la vuelve a preguntar.
  * La ficha del pedido se actualiza sola cada 30 s; abonos y bitácora, cada 60 s.
* **Vocabulario:** `Por empezar`, `En curso`, `En pausa`, `Terminado` (producto), `Listo para entregar` (pedido), `Falta ponchado` / `archivo de láser` / `de corte`. Pestañas de Tienda: `Cotizaciones · Por completar · En taller · Para entregar`, en dos renglones a 360 px.
* **Color:** rojo solo para `Urgente`, vencido, `En pausa`, `MODIFICADO`, errores y acciones destructivas; lo pendiente va en ámbar. Las listas ya no repiten etiquetas verdes.
* **Captura:** lista de clientes abierta y avance solo si hay una sucursal; cliente a la vista con `Cambiar`; foto después del modelo; el lugar se toca en el dibujo, con `Otra ubicación…` para escribirlo; `Medidas`, `Instrucciones`, `Descripción` y `Nota de turno` se abren con un toque. Paso 3: presupuesto y abono, entrega y fecha, revisar. Barra fija con `Total`, `Solo cotización` y `Confirmar pedido`, que dice a dónde irá el pedido. Si falta un dato, la pantalla va al campo y lo marca. `Descartar` sustituye a `Abortar pedido`. `Agregar producto` usa lo mismo.
* **Otras pantallas:** en la guía del taller, `Pendiente por…` y `Productos dañados` quedan siempre a la vista; las solicitudes de cambio no ocupan lugar si no hay; `Eliminar cliente` pasó al menú `⋯`; los campos usan letra de 16 px también en PC.
* **Verificado:** build sin errores; Chromium a 360 y 1280 px con Administrador, Tienda y Taller, 556 comprobaciones en total, incluido lo que se envía a guardar; Taller sin consultas prohibidas y sin errores de consola. **Se hizo con datos simulados, no contra `taller-pruebas`**, porque la base no cambió: no hubo datos temporales que borrar.
* **Sin probar:** guardado contra la base real, celulares reales, la app instalada, el rol Encargado de taller y la lista de solicitudes de cambio con datos.
* **Por validar:** 1. Si falta anticipo hay un solo botón, `Guardar en espera de anticipo`: la base no deja confirmar y los dos harían lo mismo. 2. La bitácora ya escrita se muestra con los nombres nuevos, pero la base sigue escribiendo los anteriores; el mensaje de error de la `029` tampoco cambia. 3. `Reverso` y `Lateral` del termo no están en su dibujo: se escriben en `Otra ubicación…`.
* **Queda para el Bloque B:** ficha en 3 pestañas, tablero de 3 columnas en PC, plegar ubicaciones en la guía, `Ya llegaron`, vista directa en `Ver como Taller` y franja del Laboratorio.

### Ajuste: Tienda elimina pedidos cancelados sin abonos (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Pedido por Nelson:** al cancelar un cliente, el pedido no se podía eliminar. Solo podía el administrador; Tienda se quedaba con él en `Historial`, sin ninguna acción.
* **Decidido por Nelson:** Tienda elimina los cancelados sin abonos. Con abonos, solo el administrador, porque eliminarlo esconde el pago.
* **Migración `033_eliminar_pedido.sql`** (aplicada en `taller-pruebas` con `db query`, autorizada por Nelson; ensayada antes con reversa): `eliminar_pedido()` revisa rol, estado y abonos con el pedido bloqueado, hace el borrado lógico y lo anota en la bitácora con quién fue. Encargado y Taller no pueden. El administrador sigue pudiendo con cualquiera.
* **Pantalla:** `Eliminar pedido` en el menú `⋯` del pedido cancelado. Si tiene abonos, Tienda la ve apagada y con el motivo.
* **Verificado:** build sin errores; ensayo con 8 comprobaciones en la base y conteos iguales al terminar; Chromium a 360 y 1280 px con datos simulados, 590 comprobaciones junto con las del Bloque A. Sin probar el clic contra la base real ni en celular.

### Revisión de Pulido UX — Bloque A (`bec9118`) y Ajuste `033_eliminar_pedido.sql` (`ad9c897`) — APROBADOS (sin correcciones bloqueantes)

* **Pulido UX — Bloque A (`bec9118`):** Aprobado. Captura mucho más limpia y fluida (Paso 1 abierto + auto-avance, aviso de `$0`, `¿Ya están las piezas en el taller?` explícita, auto-refresco de `usePedido`, barra fija con `Total`, errores con scroll al campo, `Descartar` discreto, vocabulario unificado con `En curso` y rojo reservado a alertas graves). Las 3 decisiones planteadas quedan validadas y aprobadas.
* **Migración `033_eliminar_pedido.sql` (`ad9c897`):** Seguridad verificada línea por línea. `eliminar_pedido()` bloquea `pedidos` con `FOR UPDATE` (sin condición de carrera con abonos), restringe a `admin`/`tienda`, exige `cancelado` y cero pagos para `tienda`, registra en bitácora y hace borrado lógico limpio.
* **Siguiente paso:** ejecutar el **Pulido UX — Bloque B** (100% frontend, sin migraciones) y después prueba en celular real + separar `taller-produccion` (`001`–`033`) y Laboratorio (`taller-pruebas`).

### Entrega de Pulido UX — Bloque B (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Alcance:** solo pantallas. Sin migraciones ni cambios de reglas o permisos.
* **Ficha del pedido:** encabezado, cliente y teléfono arriba; debajo `Resumen`, `Productos` y `Pagos e historial`.
  * La pestaña va en la dirección (`?ver=productos`): se conserva al recargar y al volver de `Agregar producto`. Cambiar de pestaña no borra lo que se estaba escribiendo.
  * `Por completar` muestra un renglón por faltante: `Ya llegaron todas` guarda de un toque todos los productos sin piezas completas; `Ir al diseño` lleva a la ubicación exacta; también `Poner fecha`, `Ir a pagos` e `Ir al producto` (lista de nombres).
  * A la vista solo queda `Piezas`; el diseño se corrige en `Corregir el estado del diseño a mano`, plegado. El estado del diseño ya solo se envía si se cambió a mano: antes, guardar piezas podía pisar el que la base acababa de calcular.
* **`Ver como Taller`:** el administrador abre `/taller/pedido/:id` y pasa a la ficha con `Ver ficha y cobros`. Desde ahí, la flecha regresa a la lista.
* **Tarjeta de taller:** `24 × Gorra Richardson 112`; con más de dos productos, `y 1 producto más`. Taller también puede buscar por marca y modelo.
* **Guía de trabajo:** una ubicación desplegada y las demás en un renglón (`Hacer este ahora`, lo que les falta o `Listo` con `Deshacer`). Al marcar una se abre la que sigue y la pantalla va con ella. De unas 6 pantallas a 3.5 en celular, con los mismos 3 lugares.
  * `Terminar trabajo` ya no pregunta, salvo que falten piezas por llegar o por marcar como recibidas.
  * En PC, dos columnas a todo el ancho; el botón principal se ve al abrir en 1280 × 800.
  * Mientras se trabaja, los otros productos y los participantes van debajo del trabajo. A quien no se ha anotado le siguen saliendo arriba, con `Ayudar en este pedido`.
* **Tablero en PC (≥ 1280 px):** `Por empezar | En curso | Terminado` para Taller, encargado y administrador en vista Taller. En celular y tablet siguen las 3 pestañas.
* **`Duplicar` en el paso 2:** copia tipo, modelo, servicio, cantidades, ubicaciones, diseños y precios. No copia nombres, foto tomada ahí, si ya llegaron las piezas ni el precio del ponchado.
* **Laboratorio:** `VITE_ES_LABORATORIO=true` pone la franja morada en la app y en el inicio de sesión; `VITE_URL_LABORATORIO` agrega la tarjeta en Ajustes, solo para Administrador y solo con `http://` o `https://`. Ambas explicadas en `.env.example`.
* **Verificado:** build sin errores; Chromium a 360 y 1280 px con Administrador, Tienda y Taller (y encargado en ficha y lista), 543 comprobaciones nuevas y 585 de la suite del Bloque A, ajustada al tablero; Taller sin consultas prohibidas y sin errores de consola. **Con datos simulados, no contra `taller-pruebas`:** no hubo datos temporales que borrar.
* **Sin probar:** guardado contra la base real, celulares reales y la app instalada. En PC, la franja cubre el área de trabajo, no la barra lateral.
* **Por validar:** 1. `Ya llegaron todas` marca todos los productos del pedido; si llegó solo uno, se marca en `Productos`. Si era lo último que faltaba y ya hay fecha, el pedido pasa al taller en ese toque. 2. El precio se copia al duplicar: otro modelo puede costar distinto y hay que revisarlo en el paso 3. 3. El encargado sigue entrando primero a la ficha, porque el cambio se pidió para Administrador.
* **Siguiente paso:** prueba en celular real y separar `taller-produccion` (`001`–`033`) y Laboratorio.

### Revisión de Pulido UX — Bloque B (`60dca42`, 100% frontend) — APROBADO (sin correcciones bloqueantes)

* **Ficha en 3 pestañas y `faltantes.tsx`:** Aprobado. Buen manejo de pestaña en URL (`?ver=`), anclas directas a la ubicación/producto faltante, `Ya llegaron todas` en un toque, y excelente corrección en `semaforos.tsx` para no enviar `estado_arte` si no se tocó manualmente (evitando pisar cálculos automáticos de la base).
* **Vista Taller, tablero PC y `Duplicar`:** Aprobado. Excelente reducción de scroll en la guía (6 → 3.5 pantallas), 2 columnas en escritorio, tablero de 3 columnas en `≥ 1280 px`, `Ver como Taller` directo a la vista operativa para Admin, producto visible en `TarjetaTaller` y `duplicarPartida()` limpio (sin arrastrar ponchado, nombres ni estado de piezas).
* **Laboratorio (`env.ts`, `franja-laboratorio.tsx`):** Aprobado. Validación estricta de URL (`http:`/`https:`), franja morada clara sin competir con alertas rojas, y enlace en `/ajustes` visible únicamente para Administrador.
* **Las 4 decisiones planteadas quedan VALIDADAS Y APROBADAS.**
* **Hito alcanzado:** **Código 100% cerrado y aprobado para lanzamiento.** Sigue únicamente la prueba manual de Nelson en celular real y PC, y la separación oficial de **`taller-produccion`** (`001`–`033`) + **Laboratorio (`taller-pruebas`, rama `pruebas`)**.

### Ajuste corto: lista de nombres pendiente (Claude, 2026-12-31) — PENDIENTE DE REVISIÓN

* **Alcance:** solo pantallas. Sin migraciones ni cambios de reglas o permisos.
* **Captura y `Editar`:** con `El cliente manda la lista después` marcada, ya no se pide cuántas piezas llevan nombre ni se ve la lista; solo una nota. Se guarda `nombres_esperados` = total de piezas y lo escrito en ese borrador no se envía. Al desmarcarla regresa la lista.
* **`Por completar`:** `Capturar nombres` abre una mini ventana solo con la lista del producto. Guarda con `editar_producto`, que llama a `guardar_lista_nombres` y `guardar_nombres_esperados` en una sola transacción: no puede quedar la lista guardada y el faltante abierto. Enter no guarda, para no mandar al taller una lista a medias.
* **Aviso al pasar al taller:** sale al guardar desde la mini ventana y también desde `Editar`.
* **Dos protecciones en `Editar`:** 1. Los nombres que el pedido ya tenía no se borran por marcar la casilla; la pantalla lo dice. 2. Un pedido de antes que esperaba, por ejemplo, 10 nombres de 24 piezas conserva ese 10 al editar otra cosa: cambiarlo subiría lo que se cobra.
* **Textos:** sin ningún nombre capturado, las etiquetas, el taller y los PDF dicen `Falta la lista de nombres` en lugar de un número que no se conoce.
* **Pedidos de antes sin ubicación de nombres:** conservan `Ir al producto`, porque primero hay que decir dónde van.
* **Verificado:** build sin errores; Chromium a 360 y 1280 px con Administrador, Tienda y Encargado: 176 comprobaciones nuevas, más las suites de los Bloques A y B (1,128) sin fallas. **Con datos simulados, no contra `taller-pruebas`:** no hubo datos temporales que borrar.
* **Sin probar:** guardado contra la base real, celulares reales y los PDF con el texto nuevo.
* **Por validar:** con precio por nombre y lista pendiente, el presupuesto cobra un nombre por cada pieza. Al capturar la lista el total baja a los nombres reales, así que el cliente puede ver primero un total más alto y el anticipo ya pedido no se recalcula.

### Revisión de Ajuste corto: lista de nombres pendiente (`731a276`, 100% frontend) — APROBADO (sin correcciones bloqueantes)

* **Código (`capturar-nombres.tsx`, `seccion-nombres.tsx`, `nombres.ts`, `faltantes.tsx`):** Aprobado. Excelente guardado atómico vía `editar_producto` con concurrencia optimista, `onInteractOutside` bloqueado para no perder nombres capturados, `Enter` deshabilitado para no enviar listas a medias, y texto limpio `"Falta la lista de nombres"` cuando aún no hay ninguno.
* **Decisiones validadas y aprobadas:** (1) conservar el estimado por pieza con lista pendiente (al capturar la lista real el total se ajusta solo; sin bloqueo para producción) y (2) aprobar la excepción de conservar `nombres_esperados` en pedidos anteriores.
* **Listo para prueba en celular real y paso a `taller-produccion` (`001`–`033`) + Laboratorio (`taller-pruebas`).**

### Entrega de Catálogo visual por modelo y colores reales (Claude, 2027-01-01) — PENDIENTE DE REVISIÓN

* **Migración `034_color_en_catalogo.sql`** (aplicada directo en `taller-pruebas`, sin `supabase db push`): columna opcional `catalogo_fotos.color` y portada consistente en `foto_de_catalogo()`: sin color, si no negra, si no la primera por color. Sin cambios de permisos ni de RLS.
  * **También cambia `seguir_foto_catalogo()`:** antes solo reconocía la portada. Con fotos por color, al pasar un producto a un modelo sin fotos se habría quedado la foto del modelo anterior.
* **`/catalogo-fotos`:** una tarjeta por modelo con su número de colores, píldoras de tipo y marca con contador, y búsqueda por modelo, marca o color. Si lo que coincide es un color, la tarjeta enseña ese. Al abrir un modelo, la foto grande se queda a la vista mientras se recorren sus colores. `Editar` y `Eliminar` van en `⋯`.
* **`Color` opcional** en `Agregar foto` y `Subir varias`. En `Subir varias` se agregó también `Modelo`: si se escribe, el nombre de cada archivo se toma como color.
* **Pedidos (`Nuevo pedido`, `Agregar producto` y `Editar`):** `Ver modelos` / `Cambiar modelo` llena marca, modelo y foto. El campo `Modelo` queda siempre visible para escribirlo a mano y sustituye a la lista desplegable. Con fotos por color salen solo los colores reales y `Otro color…`; sin ellas, la paleta de 24. La foto sigue al primer color; la tomada a mano no se toca.
* **Pedidos de antes:** un color como `NEGRO` se conserva, con la nota de que no está en las fotos del modelo.
* **Miniaturas:** las que aparecen juntas piden su URL en una sola consulta, en toda la app. Abrir un modelo de 92 colores ya no hace 92 consultas.
* **348 fotos de Basic Cap en `taller-pruebas`:** 12 modelos, de 8 a 47 KB cada una (7.7 MB en total). Se reemplazaron las 12 anteriores y se borraron sus archivos: 348 archivos, 0 huérfanos, y las listas de colores son idénticas a las carpetas.
* **Verificado:** build sin errores; `034` con 37 comprobaciones en transacción revertida, antes y después de aplicarla, con Taller leyendo 0 filas de las 9 tablas privadas; Chromium a 360 y 1280 px con Administrador, Tienda y Taller, 336 comprobaciones nuevas y 176 de la suite de nombres, sin fallas.
* **Con datos simulados:** en Chromium se usaron las 348 filas y fotos reales, pero la sesión y los guardados fueron simulados. Falta probar en la app con una cuenta real y en celular.
* **Por validar:** en un pedido ya guardado, cambiar solo el color no cambia la foto, y cambiar el modelo pone la portada del nuevo, no la del color elegido. La foto puede quedar de un color distinto al pedido.

### Ajuste corto: la foto sigue al color al editar (Claude, 2027-01-01) — PENDIENTE DE REVISIÓN

* **Decidido por Nelson:** resuelve lo que quedó por validar en la entrega anterior.
* **Migración `035_foto_sigue_al_color.sql`** (aplicada directo en `taller-pruebas`, sin `supabase db push`): al editar el color o el modelo de un producto guardado, su foto es la de su primer color; si el modelo no la tiene, su portada. Cambiar cantidades u otros colores no la mueve.
* **No se tocan** las fotos propias ni, mientras no cambie el modelo, una del catálogo elegida a mano que sea de otro modelo. Los pedidos ya guardados no cambian hasta que se editen.
* **Verificado:** 48 comprobaciones en transacción revertida, antes y después de aplicarla, con un guardado completo por `editar_producto` sobre las fotos reales y Taller leyendo 0 filas de las 9 tablas privadas. Pedidos y productos quedaron idénticos. Build sin errores; sin cambios de pantallas.

### Revisión de Catálogo visual por modelo y colores reales (`7b7084a` / `034` y `3750a58` / `035`) — APROBADOS (sin correcciones bloqueantes)

* **Migración `034_color_en_catalogo.sql` (`7b7084a`):** Aprobado. Columna opcional `color` con `CHECK`, portada determinística en `foto_de_catalogo()` usando `COLLATE "C"` idéntico a `portadaDe()` en `src/lib/catalogo.ts`.
* **Migración `035_foto_sigue_al_color.sql` (`3750a58`):** Aprobado. `foto_de_producto()` correctamente revocada para `PUBLIC, anon, authenticated` (`REVOKE EXECUTE`); lógica de `seguir_foto_catalogo()` verificada en cambios simultáneos de marca, modelo y color, respetando siempre fotos propias y fotos elegidas a mano de otro modelo cuando no cambia el modelo. Paridad 100% confirmada con `fotoDeCatalogo()` en `src/lib/catalogo.ts`.
* **Pantallas y rendimiento (`archivos.ts`, `selector-color.tsx`, `catalogo.ts`):** `crearUrlMiniatura()` agrupa en lotes de 100 con deduplicación (1 consulta para 92 colores) y manejo individual de errores; `ColoresReales` conserva y avisa colores anteriores fuera de las fotos del modelo sin perder datos.
* **Los 4 agregados fuera del encargo quedan APROBADOS y se conservan** (campo `Modelo` escribible a mano, `Modelo` opcional en `Subir varias`, `crearUrlMiniatura` por lotes y conservación con aviso de colores previos).
* **Lanzamiento listo:** [GUIA_PASE_A_CLOUDFLARE.md](file:///home/nelso/grstionCML/GUIA_PASE_A_CLOUDFLARE.md) verificada y lista para ejecutarse con migraciones **`001`–`035`** y las **348 fotos `Frontal` WebP de Basic Cap**.

### Entrega de Fechas de entrega y pruebas de ponchado (Claude, 2027-01-01) — PENDIENTE DE REVISIÓN

* **Migración `036_fechas_y_pruebas_ponchado.sql`** (aplicada directo en `taller-pruebas`, sin `supabase db push`). `pedido_en_taller` y `exigir_pedido_en_taller` no cambian: sin fecha nadie puede empezar.
* **Calendario para Tienda:** cada día muestra sus piezas y, con más de un pedido, `×2`, `×3`. Al tocarlo: `2 pedidos · 60 piezas`.
* **Carga al elegir fecha:** en `Nuevo pedido`, `Aprobar`, la ficha y Taller, debajo de `Fecha de entrega` salen los próximos 8 días con sus piezas o `libre`. Tocar un día lo elige. Usa los pedidos ya cargados.
* **`Esperando fecha (N)`** arriba del tablero o la lista de Taller (y en `Ver como Taller`). `pedidos_esperando_fecha()` entrega solo `id`, folio, prioridad y productos; a Tienda le devuelve 0 filas. `fijar_fecha_taller()` rechaza fecha vacía o pasada, pedido incompleto o que ya tenga fecha; lo anota en la bitácora y avisa a Tienda y Administrador.
* **Aviso `esperando_fecha`:** una sola vez por pedido, a Taller y Administrador, sin cliente ni precios. Se decide al final de la transacción: aprobar con fecha en un solo paso no avisa.
* **Pruebas de ponchado:** al elegir el archivo, `Listo para bordar` (predeterminado) o `Falta probar bordado`. `Falta ponchado` pasó a `Ponchados pendientes`: `Falta archivo`, `Por probar` y `Esperando al cliente`. Nadie recibió `UPDATE` directo sobre `versiones_diseno`.
* **Nota para Tienda:** hasta 500 caracteres; va solo en el aviso, no queda guardada en el diseño.
* **Verificado:** build sin errores; 71 comprobaciones de `036` en transacción revertida, antes y después de aplicarla (permisos de las 4 RPC por rol, avisos, y Taller leyendo 0 filas de las 9 tablas privadas); pedidos, productos y versiones idénticos. Chromium a 360 y 1280 px con Administrador, Tienda, Taller y Encargado: 276 comprobaciones sin fallas, con copias de un `.DST` y un `.EMB` reales ya borradas.
* **Con datos simulados:** en Chromium la sesión y los guardados fueron simulados. Falta probarlo en la app con cuentas reales y en celular.
* **Por validar:**
  1. Taller elige el día y luego confirma (`Fijar: Lunes, 4 de enero`): son 2 toques, no 1, porque después ya no puede cambiar la fecha.
  2. Subir una v2 como `Falta probar bordado` no regresa un pedido cuyo diseño ya estaba listo; Taller solo ve la advertencia en la guía.
  3. La carga suma todas las piezas de los pedidos en taller, incluidos los terminados que aún no se entregan.
  4. El Encargado de taller puede fijar fechas, pero no recibe el aviso ni aprueba pruebas.
  5. En las listas la insignia sigue diciendo `Falta ponchado` durante la prueba; el motivo exacto está en la ficha.
* **Defecto anterior, sin tocar:** a 360 px, el texto de `Solo cotización` en `Nuevo pedido` se sale 2 px de su botón por cada lado.

### Revisión de Fechas de entrega y pruebas de ponchado (`1728aee`, `036`) — APROBADO (sin correcciones bloqueantes)

* **Migración `036_fechas_y_pruebas_ponchado.sql`:** Seguridad y concurrencia verificadas línea por línea. `pedidos_esperando_fecha()` expone únicamente folio, prioridad y productos; `fijar_fecha_taller()` bloquea con `FOR UPDATE` y valida zona horaria `America/Tijuana`; `CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED` en `avisar_esperando_fecha()` evita avisos falsos en guardados atómicos; `aprobar_prueba_ponchado()` y `pedir_aprobacion_prueba()` hacen cumplir el traspaso de rol (`operario`/`admin` en prueba → `tienda`/`admin` en `esperando_cliente`) sin `UPDATE` directo sobre `versiones_diseno`.
* **Las 5 decisiones planteadas quedan VALIDADAS Y APROBADAS.**
* **Siguiente paso aprobado:** ejecutar **`037` (`Por preparar` en Taller + fecha permitida si solo falta archivo/prueba + carga con `en_preparacion` con fecha + aviso de ponchado necesario)** antes de pasar a [GUIA_PASE_A_CLOUDFLARE.md](file:///home/nelso/grstionCML/GUIA_PASE_A_CLOUDFLARE.md) (`001`–`037`).

### Entrega de `Por preparar` en Taller (Claude, 2027-01-01) — PENDIENTE DE REVISIÓN

* **Migración `037_por_preparar.sql`** (aplicada directo en `taller-pruebas`, sin `supabase db push`). `pedido_en_taller`, `exigir_pedido_en_taller` y los permisos de `versiones_diseno` no cambian.
  * **Fecha:** `decidir_pedido_completo()` y `fijar_fecha_taller()` usan `faltas_para_fecha()`, que es `faltas_pedido()` sin el archivo del diseño. También bloquea un producto *En ponchador* que tenga otra ubicación sin diseño asignado: `faltas_pedido()` no lo distinguía.
  * **`pedidos_por_preparar()`** sustituye a `pedidos_esperando_fecha()`, que se eliminó. Devuelve los campos pedidos y nada más; a Tienda, 0 filas.
  * **`carga_por_preparar()`** (nueva): fecha y piezas de todos los pedidos en `en_preparacion` con fecha, sin folio. Va aparte porque también cuenta los que solo esperan a Tienda, que no deben salir en `Por preparar`.
  * **Aviso `ponchado_pendiente`:** una vez por pedido, a Taller y Administrador, al final de la transacción. Lleva a `/pedidos?preparar=<id>`, que señala la tarjeta. Quien provoca el aviso no lo recibe, como en los demás.
* **Pantallas:** `Por preparar (N)` en Taller y en `Ver como Taller`, con `Subir ponchado`, `Prueba aprobada`, `Esperar aprobación del cliente` y `Fijar fecha`. En la ficha, `Aprobar` y `Nuevo pedido`, Tienda y Administrador también pueden poner la fecha si solo falta el archivo.
* **Calendario y carga:** suman los pedidos `Por completar` con fecha. Si se les pasa la fecha, ahora salen como vencidos.
* **`Solo cotización` a 360 px:** el texto cabe, con 9 px libres por lado.
* **Agregado fuera del encargo:** `Subir corrección` en los diseños en prueba, y tocar un diseño lo abre en la Bóveda, donde se descarga el archivo para probarlo.
* **Verificado:** build sin errores; 98 comprobaciones de `037` en transacción revertida, antes y después de aplicarla, incluido el `PED-0014` real de principio a fin y Taller leyendo 0 filas de las 9 tablas privadas; datos idénticos. Chromium a 360 y 1280 px con Administrador, Tienda, Taller y Encargado: 224 comprobaciones sin fallas.
* **Con datos simulados:** en Chromium la sesión y los guardados fueron simulados. Falta probarlo en la app con cuentas reales y en celular.
* **Por saber:** los ensayos revertidos sí consumen folios, así que el siguiente pedido de `taller-pruebas` se salta varios números. `PED-0014` ya existía y sale en `Por preparar`, pero no genera aviso mientras no cambie.
* **Por validar:**
  1. En celular se ven 3 tarjetas de `Por preparar` antes de las pestañas y del botón `Ver los N`; con diseños ocupan más de una pantalla.
  2. Con productos de varios servicios en un pedido, el texto dice `Falta archivo de producción` en vez de `Falta ponchado`, porque la RPC no entrega el servicio de cada diseño.
  3. Una cotización guardada con fecha la conserva al aprobarse aunque después le falten piezas. Ya pasaba antes; ahora además cuenta en la carga de ese día.

### Revisión de `Por preparar` en Taller (`539238d`, `037_por_preparar.sql`) — APROBADO (sin correcciones bloqueantes)

* **Migración `037_por_preparar.sql`:** Seguridad y lógica verificadas línea por línea. Excelente caso borde cubierto en `faltas_para_fecha()` (producto en `en_ponchador` con otra ubicación sin diseño asignado); `pedidos_por_preparar()` mantiene intacto el aislamiento de Taller (filtra diseños por `disenos_para_operario()`, etiquetas simples en `faltas_tienda`, 0 filas a `tienda`); `carga_por_preparar()` expone únicamente `(fecha_compromiso, piezas)` sin folio ni datos sensibles; `REVOKE EXECUTE` correcto en funciones internas y triggers `DEFERRABLE INITIALLY DEFERRED` evitando avisos prematuros.
* **Agregados (`Subir corrección` y enlace al diseño en Bóveda):** Aprobados.
* **Las 5 decisiones quedan VALIDADAS Y APROBADAS:** (1) `carga_por_preparar()` aparte aprobada; (2) vencidos en `Por completar` aprobado; (3) 3 tarjetas en móvil se dejan así por ahora (ajustable tras uso real si se acumulan); (4) `Falta archivo de producción` en servicios mixtos aprobado; (5) conservar fecha previa de cotización y contarla en carga se queda igual.
* **Listo para lanzamiento:** [GUIA_PASE_A_CLOUDFLARE.md](file:///home/nelso/grstionCML/GUIA_PASE_A_CLOUDFLARE.md) confirmada con migraciones **`001`–`037`**.

### Entrega de Avisos al día (Claude, 2027-01-01) — PENDIENTE DE REVISIÓN

* **Migración `038_avisos_al_dia.sql`** (aplicada directo en `taller-pruebas`, sin `supabase db push`). Ninguna fila se borra: se marca `leida_en` y la columna nueva `resuelta_en`. Si alguien ya lo había leído, conserva su hora. Las políticas de `notificaciones` no cambian.
  * **Pedido, ponchado, fecha y prueba:** se revisan al final de la transacción, como los avisos. Editar un producto quita y vuelve a poner sus ubicaciones: a la mitad parecería resuelto, y cerrado por error ya no volvería a avisar.
  * **`pendiente_por` ahora enlaza a `/pedidos/<id>?producto=<partida>`.** Antes no decía de qué producto era, y reanudar uno habría cerrado lo pendiente de los demás. Abre la misma pantalla.
  * **No detiene el trabajo:** si alguien está marcando ese aviso como leído en ese instante, la base no espera (`SKIP LOCKED`).
  * **Limpieza:** se cerraron 5 avisos obsoletos de `taller-pruebas`: 4 de `pedido_nuevo` y el `esperando_fecha` de `PED-0014`.
* **Pantallas:** la campana pide solo lo pendiente. Un aviso desaparece al tocarlo, y regresa si no se pudo guardar. En `Ver leídos recientes`, los que cerró la app dicen `Ya se resolvió`. El interruptor de sonido quedó abajo de la lista.
* **Más allá del encargo:**
  1. `pedido_listo` también se cierra si se reabre un producto, porque ya no se puede entregar. Al terminarlo se avisa otra vez.
  2. `revision` también se cierra si el pedido se entrega, cancela o elimina, y al cambiar de primera pieza a muestra queda solo el aviso nuevo.
  3. `tag_nuevo` también se cierra si quitan el tag a mano o se elimina el diseño, cuando nadie más lo usa.
* **Verificado:** build sin errores. 86 comprobaciones de `038` en transacción revertida, antes y después de aplicarla, con dos personas de Taller, dos de Tienda y dos administradores: cierre para los demás, sin duplicados, y Taller con 0 filas en las 9 tablas privadas. Chromium a 360 y 1280 px: 44 comprobaciones sin fallas contra `taller-pruebas`, con sesión real de un usuario temporal de Tienda y avisos de ejemplo. El usuario se borró y los conteos quedaron iguales.
* **Falta:** probarlo en celular. En Chromium no se probó con las cuentas de Taller ni de Administrador.
* **Por validar:**
  1. Un pedido que ya avisó no vuelve a avisar, aunque le vuelva a faltar ponchado o fecha. Es la regla de un aviso por pedido; sigue saliendo en `Por preparar`.
  2. `pedido_nuevo` sigue abierto si el pedido regresa a `en_preparacion` sin empezarse, porque no se repetiría al volver.
  3. Si Taller pone `Pendiente por…` sin pausar y después empieza el producto, el aviso se cierra aunque siga faltando algo. Es lo que pide el encargo (`en_proceso`).

### Revisión de Avisos al día (`a840a91`, `038_avisos_al_dia.sql`) — APROBADO (sin correcciones bloqueantes)

* **Migración `038_avisos_al_dia.sql`:** Excelente implementación. `FOR UPDATE SKIP LOCKED` + índice parcial `WHERE leida_en IS NULL` evitan bloqueos concurrentes; `pendiente_por` con `?producto=<partida>` aísla cierres por producto; separación limpia entre triggers `DEFERRABLE INITIALLY DEFERRED` (pedido/diseño) e inmediatos (`revision`/`pendiente_por`); `REVOKE EXECUTE` completo en las 6 funciones internas y RLS de `notificaciones` intacta.
* **Los 3 agregados fuera del encargo quedan APROBADOS** (`pedido_listo` al reabrir, `revision` al cerrar/cambiar tipo y `tag_nuevo` sin usos activos).
* **Las 3 decisiones quedan VALIDADAS Y APROBADAS** (la #3 se deja así para v1; si llegara a presentarse en operación real, se restringe a `OLD.estado_produccion = 'pausado_con_problema'` en un ajuste futuro).
* **v1 100% CERRADA Y APROBADA:** lista para ejecutar [GUIA_PASE_A_CLOUDFLARE.md](file:///home/nelso/grstionCML/GUIA_PASE_A_CLOUDFLARE.md) con migraciones **`001`–`038`** y las **348 fotos `Frontal` WebP de Basic Cap**.

### Entrega de PDF y WhatsApp personalizables (Claude, 2027-01-01) — PENDIENTE DE REVISIÓN

* **Migración `039_configuracion_negocio.sql`** (aplicada directo en `taller-pruebas`, sin `supabase db push`). En el `UPDATE`, el rol se revisa en `WITH CHECK` y no en `USING`: con `USING`, el cambio de Tienda o Taller se ignoraría sin error, y se pidió `42501`.
* **`Ajustes → Negocio y mensajes`** (solo Administrador): nombre, nota del PDF y las dos plantillas, con botones para insertar datos, vista previa y `Restaurar texto sugerido`. No deja guardar un dato mal escrito, como `{fehca}`.
* **Ventana de WhatsApp:** en `Enviar / Cliente` y en `Avisar por WhatsApp`. El PDF se descarga una sola vez, al abrir WhatsApp o al copiar el mensaje; antes, al tocar `WhatsApp`. `Correo` y `Compartir PDF` usan la misma plantilla, sin ventana.
* **PDF Cliente y Hoja de Producción:** según el encargo.
* **Más allá del encargo:**
  1. En el PDF Cliente, hasta dos ubicaciones van junto al dibujo: `PED-0004` bajó de 2 hojas a 1.
  2. En la Hoja de Producción, impresión y última modificación quedan solo al pie de cada hoja: `PED-0002` ya no gasta otra hoja en las casillas.
  3. En láser tampoco sale `Parámetros de la máquina sin capturar`. En vinil se conserva `Tipo y color de vinil sin capturar`, porque sin eso no se sabe qué material usar.
  4. Los emojis del nombre y de la nota se quitan en los PDF: su tipografía no los tiene.
* **Verificado:** build sin errores. 35 comprobaciones de `039` en transacción revertida, antes y después de aplicarla, con Administrador, Tienda, Taller, un usuario inactivo y sin sesión; Taller con 0 filas en las 9 tablas privadas. Chromium a 360 y 1280 px contra `taller-pruebas`, con usuarios temporales de Administrador y Tienda: 68 comprobaciones sin fallas. Revisión de 9 PDF: los 5 de Cliente y los 4 de Producción, estos sin precios, teléfono ni dirección. La cotización sin anticipo, sin diseño y sin medidas se simuló sobre `PED-0001`. Usuarios borrados, configuración restaurada y conteos iguales.
* **Falta:** probar en celular real que se abra WhatsApp y se descargue el PDF. El Encargado no se probó: la base ya no permite crear ese rol.
* **Por validar:**
  1. `{saldo}` no sale en una cotización sin pagos, porque repetiría el total. `{anticipo}` deja de salir al cubrirse.
  2. Si un dato no aplica, se quita su frase completa. Conviene poner cada dato en su propio renglón.
  3. La nota sale igual en `Cotización` y en `Confirmación de pedido`. Una vigencia debe redactarse para que sirva en las dos.
  4. Con imagen, el PDF Cliente no dice el nombre del diseño; sin imagen, sí.
