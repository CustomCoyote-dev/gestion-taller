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
- [x] **Ajuste 2F (Pruebas en celular real):** Encabezado móvil sin barra fija, acciones del pedido agrupadas en una fila + menú `⋯`, `+ Cliente` y "Clientes recientes", medidas sin candado, "Fecha de entrega" en app y PDFs, y dirección del QR visible en `/diagnostico` y en la Hoja de Producción — **PENDIENTE DE REVISIÓN**
- [x] **Ajuste 2G (Revisión de Nelson en cuaderno):** Entrega en tienda o por envío en cada pedido, ubicación en lista con "Otra", "Diseño" en lugar de "Arte", IVA 16% u 8% y prendas con nombre al levantar el pedido. Migración `009` aplicada en `taller-pruebas`. *(PENDIENTE DE REVISIÓN DE ANTIGRAVITY)*
- [x] **Ajuste 2H (Segunda revisión de Nelson en cuaderno):** Paleta de colores con muestra, pedidos en espera de anticipo sin fecha de entrega, aprobador elegido de la lista de usuarios, referencia de pago explicada y nombres solo dentro de la captura. Migración `010` aplicada en `taller-pruebas`. *(PENDIENTE DE REVISIÓN DE ANTIGRAVITY)*
- [x] **Ajuste 2I (Observaciones de uso de Nelson):** Prendas por llegar marcadas en la lista de nombres, `Abortar pedido`, indicador de pasos nuevo, nombres solo para piezas capturadas y listas sin título seleccionable. Migración `011` aplicada en `taller-pruebas`. *(PENDIENTE DE REVISIÓN DE ANTIGRAVITY)*
- [x] **Ajuste 2J (Gorras con color y marca):** Las gorras se capturan por color y llevan marca, elegida de una lista que administra el admin o escrita con `Otra…`. Migración `012` aplicada en `taller-pruebas`. *(PENDIENTE DE REVISIÓN DE ANTIGRAVITY)*
- [x] **Ajuste 2K (Nombres con ubicación y precio por partes):** Los nombres son una ubicación más, la lista puede quedar pendiente y el precio se suma al final: prenda, bordados, nombre y ponchado. Migración `013` aplicada en `taller-pruebas`. *(PENDIENTE DE REVISIÓN DE ANTIGRAVITY)*
- [ ] **Validación manual en uso real (Nelson) + Separar Producción (`taller-produccion`):** completar pruebas en celular real y operar 2 semanas en producción antes de arrancar Fase 3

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

---

## Entrega del Ajuste 2F — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

100% frontend: sin migraciones SQL ni cambios de Fase 3.

- **Encabezado móvil:** sin la barra "Gestión Taller". Franja roja solo sin conexión; el operario conserva su menú de usuario junto al título. `encabezado-detalle.tsx` da la cabecera de una fila a `/pedidos/:id` y `/taller/:id`.
- **`/pedidos/:id`:** `Aprobar`, `Enviar / Cliente` (WhatsApp, Correo, PDF Cliente; solo `admin` y `tienda`) y `Hoja PDF` en una fila. `Cancelar` y `Eliminar` en `⋯`.
- **Taller y Pizarrón:** `Iniciar`/`Terminar` junto a `Problema`; `Hoja PDF` y `Ver pedido` en una fila.
- **Clientes:** `+ Cliente` en `/pedidos` y "Clientes recientes" (8) en el Paso 1, por último pedido o fecha de alta.
- **Medidas:** tres campos sin candado; el lado vacío se guarda como `null`.
- **"Fecha de entrega"** en toda la app, ambos PDF y el mensaje al cliente. La columna SQL no cambió.
- **QR:** renglón "Dirección para QR" en `/diagnostico` y host impreso bajo el código.
- **Pruebas:** `npm run build` sin errores; Chromium a 360, 390 y 1280 px con los cuatro roles y datos simulados (sin tocar Supabase), sin desbordes horizontales.

### Decisiones por validar (2F)

1. "Clientes recientes" se ve desde que abre el Paso 1, no solo al tocar el buscador: ahorra un toque.
2. En una cotización, a menos de 640 px el botón dice solo `Enviar`, para que los tres quepan en una fila.
3. La medida sugerida (`Prop. (~6.7)`) se muestra desde 640 px; en celular no cabe y dice `Prop.`.
4. En Modo Taller, `Terminar` aparece hasta que el trabajo está en proceso; antes se veía deshabilitado.
5. La prioridad "Normal" ya no se muestra en el detalle del pedido ni del trabajo, igual que en las tarjetas.

---

## Entrega del Ajuste 2G — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

- **Entrega:** se quitó "Dirección de entrega" del cliente. En el Paso 4 se elige `En tienda` (con su sucursal) o `Envío` (quién recibe, teléfono, dirección e indicaciones; solo la dirección es obligatoria). Se corrige en `/pedidos/:id` hasta que el pedido se entrega o se cancela, y queda en la bitácora. También sale en el PDF y en el mensaje del cliente.
- **Ubicación:** lista desplegable según el producto, con `Otra…` para escribirla.
- **"Diseño" en lugar de "Arte"** en toda la app. La columna SQL `estado_arte` no cambió.
- **IVA:** `Sin IVA`, `16%` u `8%` en el asistente y en `Editar precios`. El PDF muestra la tasa.
- **Prendas con nombre:** casilla "Algunas prendas llevan nombre" bajo las tallas del Paso 2. Cada nombre elige su talla entre las capturadas, con conteo "2 con nombre · 3 sin nombre". El botón del pedido dice `Prendas con nombre` o `Con nombre: 2 de 5` y abre el mismo editor.
- **Productos nuevos:** Playera, Playera polo y Chaleco.
- **Migración `009_entrega_e_iva.sql`:** tabla `pedidos_entrega` (1:1, con RLS), `pedido_abierto()`, `tasa_iva()` y `editar_partida()` con la tasa del pedido. No cambia ni borra datos.
- **Pruebas:** ensayo en `taller-pruebas` dentro de una transacción revertida, con los cuatro roles y `anon`. Chromium a 360, 390 y 1280 px con datos simulados: 81 combinaciones de rol, ruta y ancho sin desbordes.

### Decisiones por validar (2G)

1. La entrega va en su propia tabla y no en `pedidos`: el operario puede leer sus pedidos, y así no recibe domicilios ni teléfonos.
2. `tienda` puede corregir la entrega aunque el pedido esté en producción: no cambia lo que se fabrica ni la versión de la orden.
3. La tasa de IVA se deduce de los importes guardados. Los pedidos anteriores no necesitan conversión.
4. Las direcciones ya guardadas en clientes se conservan: se proponen al elegir `Envío`, y el PDF de un pedido anterior la sigue usando.
5. Si hay más nombres que piezas, o falta una talla, se avisa pero se permite guardar.
6. Las sucursales de tipo "Taller" no aparecen para recoger, salvo que no haya otra.

---

## Entrega del Ajuste 2H — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

- **Color:** paleta de 24 colores comunes (`src/lib/colores.ts`) u `Otro color…` para escribirlo. El nombre y su muestra se ven en el pedido, Modo Taller y ambos PDF.
- **Espera de anticipo:** si falta anticipo, el Paso 4 ofrece `Guardar en espera de anticipo`, con fecha de entrega opcional. El pedido lleva la insignia "Espera anticipo", con filtro propio en `/pedidos`. El botón `Anticipo` registra el pago y, si lo cubre, abre la aprobación con la fecha.
- **¿Quién aprobó?:** lista de usuarios activos; propone al de la sesión.
- **Referencia del pago:** el campo cambia según el método (clave de rastreo, últimos 4 dígitos, número de cheque) y no aparece en efectivo.
- **Prendas con nombre:** sin botón propio en el pedido. Se capturan en el Paso 2 y se corrigen dentro de `Editar`.
- **Migración `010_espera_de_anticipo.sql`:** `fecha_compromiso` acepta `NULL` solo en cotización o cancelado (CHECK), y RPC `editar_producto` que une `editar_partida` y `guardar_lista_nombres` en una transacción. No cambia ni borra datos.
- **Pruebas:** ensayo en `taller-pruebas` dentro de una transacción revertida, como tienda, encargado y operario. Chromium a 360, 390 y 1280 px con datos simulados: 81 combinaciones de rol, ruta y ancho sin desbordes.

### Decisiones por validar (2H)

1. "Espera anticipo" no es un estado nuevo: es una cotización con anticipo sin cubrir. El candado 4.1 no cambió.
2. Un color escrito que no se conoce se muestra sin muestra, en lugar de aproximar el tono.
3. `aprobado_por_nombre` ahora guarda a alguien del equipo. En el PDF del cliente, un pedido aprobado dice "Aprobación", ya no "Aprobación del cliente".
4. La fecha de entrega es obligatoria al aprobar y no puede haber pasado.

---

## Entrega del Ajuste 2I — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

- **Recibido parcial:** ya no pide "Piezas recibidas", ni al capturar ni en el Pizarrón. Se anota qué falta (`notas_recepcion`) y cada prenda con nombre se puede marcar "Todavía no llega". Se ve con asterisco en el pedido, Modo Taller y la hoja de producción; no en el PDF del cliente.
- **Abortar pedido:** sustituye a "Empezar de nuevo". Pide confirmación, borra el borrador y regresa a `/pedidos`.
- **Indicador de pasos:** círculos numerados unidos por una línea, con palomita en los terminados. Se puede tocar un paso terminado para regresar.
- **Nombres:** la sección aparece al capturar cantidades. No se puede avanzar con nombres sin talla ni con más nombres que piezas, en total o por talla y color.
- **Listas desplegables:** el título ("Elige una sucursal") ya no aparece entre las opciones (`src/components/opcion-titulo.tsx`). Se conservan las opciones reales: "Todos", "Sin asignar", "Sin diseño todavía".
- **Migración `011_prendas_por_llegar.sql`:** `guardar_lista_nombres` conserva `falta: true`. No cambia tablas, permisos ni datos.
- **Pruebas:** ensayo en `taller-pruebas` dentro de una transacción revertida. Chromium a 360, 390 y 1280 px con datos simulados, incluidas las rutas por rol sin desbordes.

### Decisiones por validar (2I)

1. `cantidad_piezas_recibidas` se conserva en la base, pero en "Recibido parcial" ahora vale 0; solo se llena al recibir todo.
2. Al pasar las piezas a "Completo en taller", los asteriscos dejan de mostrarse sin tener que quitarlos uno por uno.
3. Un pedido anterior con nombres sin talla pedirá completarlos la próxima vez que se edite ese producto.

---

## Entrega del Ajuste 2J — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

- **Color en gorras:** al elegir `Gorra`, las cantidades se capturan por color, con el mismo selector de las prendas y sin tallas. En la matriz se guarda como `{"color": "NEGRO", "UNITALLA": 10}`. Los nombres se asignan por color.
- **Marca:** lista desplegable con las marcas activas, `Otra…` (abre un campo para escribirla) y `Sin marca`. Es obligatorio elegir una opción. Se ve en el pedido, el resumen, Modo Taller, la ficha para ponchador y ambos PDF.
- **`/admin/marcas`:** el administrador agrega, renombra, activa y desactiva marcas. Está en Ajustes.
- **Editar:** la marca se corrige junto con cantidades, nombres y ubicaciones; queda en la bitácora y sube la versión de la orden si ya está en producción.
- **Migración `012_marcas_de_gorra.sql`:** tabla `marcas` (lectura para usuarios activos, escritura solo admin) con Kamel y Yupoong; columna `partidas_pedido.marca`; RPC `guardar_marca`; `editar_producto` acepta la marca y sigue sirviendo a equipos con la versión anterior.
- **Pruebas:** ensayo en `taller-pruebas` dentro de una transacción revertida, como admin, tienda, encargado y operario. Chromium a 360, 390 y 1280 px con datos simulados: 84 combinaciones de rol, ruta y ancho sin desbordes.

### Decisiones por validar (2J)

1. Una marca por producto (decisión de Nelson): dos marcas en un pedido son dos productos, cada uno con su precio.
2. La marca se guarda como texto: renombrarla en la lista no cambia pedidos anteriores, y lo escrito en `Otra…` no se agrega a la lista.
3. Las gorras ya no ofrecen tallas ni cantidad única. Las capturadas antes conservan su forma y se pueden pasar a "Por color" desde `Editar`.
4. Cada producto nuevo del asistente empieza en `Gorra` (decisión de Nelson).

---

## Entrega del Ajuste 2K — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

- **Nombres (Paso 3):** cada ubicación es de `Diseño` o de `Nombres` (una de nombres por producto), con medida, letra e hilo y la lista adentro. En un caso especial, un nombre puede ir en otra ubicación.
- **Lista pendiente:** con "El cliente manda la lista después" se captura cuántas piezas llevarán nombre. El pedido avanza y avisa "Faltan N nombres" en pedido, Pizarrón, Modo Taller y ambos PDF, pero la base no deja terminar el producto.
- **Precio (Paso 4):** prenda + cada bordado = precio por pieza. Aparte, cargo por nombre (opcional) y ponchado (una vez por producto; vacío no aplica, 0 es cortesía). `Editar precios` usa la misma lista.
- **PDF del cliente:** precio por pieza, nombres y ponchado. El costo de cada bordado no se consulta ni se imprime.
- **Migración `013_nombres_y_precios.sql`:** `ubicaciones_partida.tipo`, `partidas_pedido.nombres_esperados`, tabla `ubicaciones_precios` (mismas políticas que `partidas_precios`), columnas nuevas en `partidas_precios`, RPC `guardar_precios` y cálculo único en `recalcular_importes`. No cambia pedidos existentes.
- **Pruebas:** ensayo en `taller-pruebas` dentro de una transacción revertida, como tienda, encargado y operario. Chromium a 360, 390 y 1280 px con datos simulados: 84 combinaciones de rol, ruta y ancho sin desbordes; el operario no solicita precios.

### Decisiones por validar (2K)

1. Con la lista pendiente se cobran los nombres que se esperan, no solo los recibidos.
2. Un bordado sin precio avisa, pero no impide guardar.
3. Los pedidos anteriores conservan su precio único: al abrir `Editar precios` aparece completo en la prenda. Si tienen nombres, se pide su ubicación al editar el producto.
4. El ponchado solo aparece en productos de bordado y se cobra por producto, no por pedido.
5. El precio de una gorra del taller incluye un bordado al frente (decisión de Nelson): `Frente` aparece como "Incluido en la gorra", no pide precio y admite un cargo extra. Si la gorra la trae el cliente, se cobra. No requirió migración.
6. Un solo botón, `Agregar otra ubicación`: ahí se elige `Diseño` o `Nombres` (decisión de Nelson).
