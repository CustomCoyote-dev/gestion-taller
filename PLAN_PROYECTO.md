# Plan Maestro y Bitácora de Revisión (`PLAN_PROYECTO.md`)

**Arquitecto / Revisor:** Antigravity  
**Constructor:** Claude  
**Documento de referencia:** `REGLAS_DEL_SISTEMA.md`

---

## Estado General del Proyecto

### Preparación (Cuentas e Infraestructura)
- [ ] Cuenta y repositorio en **GitHub** creado y conectado localmente
- [ ] Proyecto en **Supabase** creado (entorno `pruebas`) y credenciales `.env.local` listas
- [ ] Cuenta en **Vercel** conectada a GitHub (para despliegues automáticos de prueba)

### Fase 1 — Núcleo Operativo
- [ ] **Hito 1A:** Cimientos del proyecto (Vite + React + TS + Tailwind + shadcn/ui + PWA) + Migraciones SQL completas (tablas, secuencias, triggers, Storage privado y RLS)
- [ ] **Hito 1B:** Autenticación, protección por roles, layout responsivo + Edge Function `crear-usuario` y gestión de usuarios
- [ ] **Hito 1C:** Módulo de Clientes + Bóveda de Diseños (versionado único `.EMB`/vectores, compresión de imágenes y URLs firmadas)
- [ ] **Hito 1D:** Asistente de Nuevo Pedido (Wizard 4 pasos) + Registro de pagos/anticipos + Bitácora de actividad
- [ ] **Hito 1E:** Pizarrón Digital (Semáforo Dual + filtros + asignación) + Modo Taller Operario (móvil, sin precios)

### Fase 2 — Documentos, Candados y Control de Piso
- [ ] **Hito 2A:** PDF Hoja de Cliente (Presupuesto) + PDF Hoja de Producción (con QR y control de vigencia)
- [ ] **Hito 2B:** Release Gate, congelamiento *En producción* y Solicitudes de Cambio con alerta "MODIFICADO"
- [ ] **Hito 2C:** Ficha para ponchador externo, alertas de retraso, verificación de primera pieza y listas de nombres

### Fase 3 — Facturación, Métricas y Multi-Sucursal
- [ ] **Hito 3A:** Datos fiscales CFDI 4.0 con catálogos SAT
- [ ] **Hito 3B:** Panel de métricas de Administrador
- [ ] **Hito 3C:** Activación de selector Multi-Sucursal

---

## Registro de Revisiones (Antigravity)
*(Se irá llenando conforme Claude entregue cada hito).*
