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
- [ ] Cuenta en **Vercel** conectada a GitHub (para despliegues automáticos de prueba)

### Fase 1 — Núcleo Operativo
- [x] **Hito 1A:** Cimientos del proyecto (Vite + React + TS + Tailwind + shadcn/ui + PWA) + Migraciones SQL completas (tablas, secuencias, triggers, Storage privado y RLS) — **APROBADO**
- [x] **Hito 1B:** Autenticación, protección por roles, layout responsivo + Edge Function `crear-usuario` y panel de usuarios y sucursales — **APROBADO**
- [x] **Hito 1C:** Módulo de Clientes + Bóveda de Diseños (versionado único `.EMB`/vectores, compresión de imágenes y URLs firmadas) — **APROBADO**
- [x] **Hito 1D:** Asistente de Nuevo Pedido (Wizard 4 pasos) + Registro de pagos/anticipos + Bitácora de actividad — **APROBADO**
- [x] **Hito 1E:** Pizarrón Digital (Semáforo Dual + filtros + asignación) + Modo Taller Operario (móvil, sin precios) — **APROBADO** *(pendiente validación manual en celular real, subida de PDF y conexión de Vercel por Nelson)*

### Fase 2 — Documentos, Candados y Control de Piso
- [ ] **Hito 2A:** Ajuste asignar diseño a ubicación existente + PDF Hoja de Cliente (Presupuesto) + PDF Hoja de Producción (con QR inteligente `/qr/pedido/:id` y control de vigencia) — **CONSTRUIDO, pendiente de revisión**
- [ ] **Hito 2B:** Release Gate, congelamiento *En producción*, Solicitudes de Cambio con alerta "MODIFICADO" + trigger en BD para Regla 4.3 (no pasar a `listo_entrega`/`entregado` con partidas sin terminar)
- [ ] **Hito 2C:** Ficha para ponchador externo, alertas de retraso, verificación de primera pieza, listas de nombres + gestión de contraseñas y correos en panel de usuarios

### Fase 3 — Facturación, Métricas y Multi-Sucursal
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

### Entrega Hito 2A — PENDIENTE DE REVISIÓN (escrito por Claude)
* **Bloque 0:** "Asignar / Cambiar diseño" por ubicación en `/pedidos/:id` y `/pizarron`, con alta de diseño sin salir. El estado se vuelve a leer al guardar. En `en_produccion` registra `edicion_produccion` con datos anteriores y nuevos. Sin migraciones nuevas.
* **Bloque 1:** `src/lib/taller-info.ts` (nombre, logo y aviso), dirección y teléfono desde la sucursal de origen, y `VITE_APP_URL` opcional.
* **Bloque 2:** `/qr/pedido/:id` según el rol y login con `?siguiente=` (solo rutas internas). Con el botón "Cerrar sesión" no se conserva la pantalla, para que no la herede el siguiente usuario del equipo. Se agregó `vercel.json`: sin él, abrir directo la dirección del QR daría 404 en Vercel.
* **Bloque 3:** `src/pages/documentos/` con `@react-pdf/renderer` y `qrcode`, en un chunk aparte (1.3 MB, 474 KB comprimido) que solo se descarga al generar. La Hoja de Producción tiene su propia consulta sin tablas de dinero ni fiscales, y sus tipos rechazan esos campos al compilar.
* **Probado en `taller-pruebas`** con cuentas temporales de los 4 roles y un pedido mixto (todo ya borrado): permisos por rol y estado, ambos PDF revisados visualmente, QR leído desde el PDF, y `/qr` con 0, 1 y 2 partidas, con y sin sesión.
* **Decisiones por validar:**
  1. `tienda` no puede cambiar diseños en `entregado`/`cancelado` desde la app, pero `partida_editable_por_tienda()` solo bloquea `en_produccion`: una llamada directa a la API sí lo permite (comprobado). Se sugiere cerrarlo en el Hito 2B junto con la Regla 4.3.
  2. `ultima_modificacion_en` cambia con cualquier avance (iniciar, semáforos, asignación) y no cambia al subir una nueva versión vigente a la bóveda. Por sí sola no indica si la hoja impresa sigue vigente; se sugiere apoyarse en `version_orden` y "MODIFICADO" en el Hito 2B.
  3. Cambiar el diseño no mueve el semáforo de arte: solo avisa si dice "Listo" y el diseño nuevo no tiene archivo de producción.
  4. La Hoja de Producción de un pedido en cotización, entregado o cancelado se puede descargar, con el letrero "NO PRODUCIR".
  5. Si el pedido no tiene precios capturados, el PDF Cliente dice "Por cotizar" y "Presupuesto por definir" en lugar de $0.00.
  6. Los símbolos que la tipografía del PDF no tiene (por ejemplo, emojis) salen como "?".
* **Pendiente manual de Nelson:** capturar dirección y teléfono de `Matriz` en `/admin/sucursales` (hoy vacíos: el PDF los omite), configurar `VITE_APP_URL` al conectar Vercel, y probar impresión y escaneo con celular real.
