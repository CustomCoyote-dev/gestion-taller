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
- [x] **Ajuste 2D (Bloque A — Datos y Operación):** Servicio `vinil` (Corte de vinil, sin espejo), Bóveda en solo lectura + descarga vigente para `operario`, Catálogo de fotos de productos + botón directo de cámara, Medidas proporcionales y Mayúsculas automáticas (excepto nombres personalizados)
- [x] **Ajuste 2E (Bloque B — Rediseño UX TDAH-friendly y Navegación):** Buscador + Filtros estilo Mercado Libre, Pizarrón con tarjetas limpias (máx. 1 nivel de profundidad) + Lista por fecha / Vista Calendario, quitar descripciones largas y badge "En línea" constante, botones claros con íconos, y barra inferior sin menú "Más" (agrupando Admin en `/ajustes`)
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

---

## Entrega de los Ajustes 2D y 2E — PENDIENTE DE REVISIÓN DE ANTIGRAVITY

### Ajuste 2D (Bloque A)

- **Migración `008_vinil_catalogo_boveda.sql`** aplicada directo en `taller-pruebas`: servicio y estación `vinil`, estación `todas`, `clientes_de_boveda()`, bóveda de solo lectura para `operario`, tabla `catalogo_fotos` y permisos de Storage.
- **Vinil** en el asistente, editor, bóveda (tipo, colores, notas y vector; sin campo de espejo), pizarrón, Modo Taller y ambos PDF.
- **`/boveda` para operario:** consulta y descarga en un clic. En la red solo aparecen `perfiles_usuarios`, `disenos_boveda`, `partidas_pedido`, `clientes_de_boveda()` y `clientes_de_mis_partidas()`.
- **`/catalogo-fotos`** y tres botones en el Paso 2: `Tomar foto`, `Del catálogo`, `Galería`.
- **Medidas proporcionales** con candado, o un solo lado (`10 cm de ancho × proporcional`).
- **Mayúsculas automáticas** en color, talla, hilos y vinil. Los nombres personalizados se guardan exactos.
- **Pruebas:** ensayo de RLS en transacción revertida (64/64) y recorrido en Chromium con los cuatro roles. Datos temporales eliminados y huella comparada.

### Decisiones por validar (2D)

1. El operario conserva el acceso a los diseños de sus trabajos asignados aunque se elimine el cliente; esos diseños no aparecen en `/boveda`.
2. La proporción sale de las medidas de la versión vigente y, si no hay, de su imagen. Si la imagen tiene márgenes, influyen en el cálculo.
3. El candado inicia puesto solo cuando no contradice medidas ya capturadas.
4. En las versiones de la bóveda, las medidas se capturan solo para bordado.
5. `/boveda` obtiene los nombres de cliente por `clientes_de_boveda()` en todos los roles.
6. La Hoja del Cliente menciona el vinil solo si el pedido lo lleva.
7. Reemplazar o eliminar una foto del catálogo no cambia los pedidos que ya la usan.
8. Los SVG se descargan a través de la app para conservar su nombre original: Storage lo ignora en ese formato.
9. El nombre comercial sigue siendo "Bordado y Láser".

### Ajuste 2E (Bloque B)

- **Navegación:** barra inferior sin "Más" (5 botones; 2 para operario) y pantalla `/ajustes`. En escritorio, los mismos accesos con Ajustes hasta abajo.
- **Encabezados:** título y acción en un renglón, sin descripciones. El aviso de conexión solo aparece sin conexión; en `/diagnostico` se ve siempre.
- **`src/components/barra-filtros.tsx`:** búsqueda fija, botón `Filtros` con número, panel `Aplicar` / `Limpiar` y etiquetas que se quitan con `×`. Se usa en Pizarrón, Pedidos, Bóveda y Usuarios; Clientes y Catálogo usan solo la búsqueda.
- **Pizarrón:** Lista por secciones y Calendario mensual con franja de vencidos. Tarjetas sin botones.
- **Panel único del pedido:** semáforos por producto, operario, prioridad, siguiente estado, diseño, `Hoja PDF` y `Ver pedido completo`.
- **Botones:** ícono y verbo corto; tarjetas de Pedidos y Bóveda clicables con `›`; el botón de cerrar ventanas creció a 44 px.
- **Pruebas:** Chromium a 360, 390, 768 y 1280 px con los cuatro roles, sin desbordes horizontales. El operario sigue sin consultar tablas prohibidas. Datos temporales eliminados y huella comparada.

### Decisiones por validar (2E)

1. En el Pizarrón, Tienda abre directo `/pedidos/:id` al tocar una tarjeta. Los pedidos entregados también, para todos los roles.
2. Los semáforos se guardan con un botón `Guardar` que aparece al cambiar algo: dos verdes promueven el pedido y un toque accidental no debe hacerlo. Operario y prioridad se guardan al elegir.
3. Los semáforos de la tarjeta resumen todo el pedido: manda el producto más atrasado.
4. Las solicitudes de cambio, asignar diseño y la ficha del ponchador se resuelven en el pedido completo; el panel solo enlaza. Así no hay ventanas encimadas.
5. Al ver un diseño, su ventana reemplaza al panel; al cerrarla se regresa a él.
6. La entrega se confirma dentro del panel.
7. La semana va de domingo a sábado.
8. "Entregados" es una opción del filtro Situación y muestra solo esos pedidos.
9. Puntos del calendario: rojo = urgente, con problema, modificado o vencido; azul = en el taller; verde = listo para entregar o entregado.
10. La prioridad "Normal" ya no se muestra en las tarjetas de Pedidos y Taller.
11. El operario cierra sesión desde el ícono de usuario, porque no tiene Ajustes.

### Pendiente de autorización

- La función `crear-usuario` ya acepta las estaciones `vinil` y `todas` en el código, pero **falta desplegarla**. Hasta entonces, crear un usuario nuevo con esas estaciones responde "Elige una estación válida". Editar un usuario existente no pasa por esa función.
