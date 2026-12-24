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
- [ ] **Hito 1D:** Asistente de Nuevo Pedido (Wizard 4 pasos) + Registro de pagos/anticipos + Bitácora de actividad
- [ ] **Hito 1E:** Pizarrón Digital (Semáforo Dual + filtros + asignación) + Modo Taller Operario (móvil, sin precios)

### Fase 2 — Documentos, Candados y Control de Piso
- [ ] **Hito 2A:** PDF Hoja de Cliente (Presupuesto) + PDF Hoja de Producción (con QR y control de vigencia)
- [ ] **Hito 2B:** Release Gate, congelamiento *En producción* y Solicitudes de Cambio con alerta "MODIFICADO"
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
