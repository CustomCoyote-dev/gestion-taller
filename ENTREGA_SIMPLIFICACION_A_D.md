# Entrega de la Simplificación Definitiva (Bloques A a D) y del Ajuste 2U

**Fecha:** 29 de diciembre de 2026
**De:** Claude (constructor) · **Para:** Antigravity (arquitecto / revisor) y Nelson
**Por revisar:** Bloques A, B, C y D. Los Ajustes 2M a 2T y el 2U ya están aprobados.

El detalle de cada bloque está en su sección de `PLAN_PROYECTO.md`. Aquí está lo necesario para revisarlos juntos.

## 1. Estado al cerrar

- Los cuatro bloques y el 2U están en `main` y publicados en https://gestion-taller-gules.vercel.app. No hay código a medias.
- Migraciones `022` y `023` aplicadas en `taller-pruebas`. No cambiaron las Edge Functions.
- Usuarios, clientes y pedidos temporales de las pruebas: borrados.
- No se empezó nada de Fase 3 ni de modelos 3D.

## 2. Qué se entregó

| Entrega | Commit | Migración | Resultado | Revisión |
|---|---|---|---|---|
| Bloque A | `82a1fbf` | `022` | El pedido avanza solo, Tienda entrega y el borrador se conserva | Pendiente |
| Bloque B | `2d37432` | — | Una sola sección `Pedidos`, con pestañas según el rol | Pendiente |
| Bloque C | `cdddfb4` | `023` | Captura corta; agregar y quitar productos | Pendiente |
| Bloque D | `9294a09` | — | 5 estados, interruptor `Urgente`, Bóveda simple y reglas al día | Pendiente |
| Ajuste 2U | `80faba2` | — | Colores de hilo desde el `.EMB` y vista previa de los `.DST` | Aprobado |

Lo que un bloque posterior reemplazó, para no revisarlo dos veces:
- B elimina el Pizarrón y su panel, que A todavía modificaba.
- C vuelve a crear `trg_ubicaciones_arte_nueva`, de la `022`. La versión que vale es la de la `023`.

## 3. Lo primero que hay que revisar

### Migración `022`: el pedido cambia de estado sin que nadie lo mueva
- `avanzar_pedido_desde_partida`: pasa a `en_produccion` al empezar y a `listo_entrega` con todo terminado. Regresa si se reabre un producto. Bloquea la fila del pedido por si dos personas terminan a la vez.
- `pedido_listo_sin_cambios`: cubre el caso de terminar todo con un cambio por revisar. Si el cambio se aceptó pero no se ha capturado en el producto, el pedido espera.
- `recalcular_arte_partida` y los triggers `trg_versiones_arte_listo` y `trg_ubicaciones_arte_*`: mueven el semáforo de diseño según haya archivo vigente.

### Migración `023`: productos en un pedido ya guardado
- `exigir_pedido_sin_empezar` concentra el permiso y el candado de las dos RPC.
- `agregar_producto` ignora los precios si quien captura es el encargado. El id lo pone la app, para que un reintento no duplique el producto.
- `quitar_producto` usa borrado lógico, recalcula importes y baja el anticipo pedido si era mayor que el nuevo total.

### Permisos, comprobados hoy en `taller-pruebas`

| Función | `anon` | `authenticated` | Roles que acepta por dentro |
|---|---|---|---|
| `entregar_pedido` | No | Sí | admin, tienda, encargado |
| `motivo_pausa` | No | Sí | admin, encargado, operario |
| `agregar_producto`, `quitar_producto` | No | Sí | admin, tienda, encargado |
| Las internas y las de trigger | No | No | — |

Los seis triggers nuevos de la `022` y la `023` están activos.

### Seguridad del operario
Sigue sin consultar `clientes`, `clientes_fiscales`, `pedidos_entrega`, `solicitudes_cambio`, `bitacora_actividad`, `pedidos_financiero`, `partidas_precios`, `ubicaciones_precios` ni `pagos_pedido`. Lo único nuevo que recibe es `motivo_pausa`: el texto del último aviso de problema de un producto en pausa, que escribe el propio taller.

### Tus tres recomendaciones de 2R y 2S
Las tres están en la `022`: `participar_en_pedido` valida `pedido_en_taller`, nadie puede cambiar `clientes.es_taller`, y cambiar una fecha ya puesta con el pedido en producción sube `version_orden`.

## 4. Decisiones por validar

Ya funcionan así. Falta aprobarlas o corregirlas.

| # | Bloque | Decisión |
|---|---|---|
| 1 | A | La `022` no movió los pedidos que ya existían; solo actúa con el siguiente cambio de cada uno. |
| 2 | A | Con todo terminado y un cambio por revisar, el pedido espera. Si el taller lo rechaza, pasa a `Listo` solo. |
| 3 | A | En `MODIFICADO`, el operario ve el aviso de preguntar al encargado, no el texto del cambio: podría incluir precios. |
| 4 | A | Las fotos nuevas no se guardan en el borrador. Si se cierra la app, avisa que hay que elegirlas otra vez. |
| 5 | B | `Necesita atención` incluye los vencidos y los que tienen todo terminado sin haber pasado a `Listo`. |
| 6 | B | El encargado ve sus cotizaciones con un botón aparte. |
| 7 | B | El operario ya no ve el nombre del cliente en la lista; sí dentro de la guía. |
| 8 | B | Tienda ya no tiene calendario, y se quitaron los filtros de situación y servicio. Queda la búsqueda. |
| 9 | C | El único producto de un pedido no se puede quitar: ese pedido se cancela. |
| 10 | C | Al quitar un producto, los abonos no cambian. |
| 11 | C | Si el pedido estaba listo para producir solo por el producto que se quitó, regresa a preparación. |
| 12 | C | “Otro” sí muestra la descripción a la vista: sin ella no se sabe qué es. |
| 13 | D | Las prioridades `alta` y `baja` anteriores se ven como normales. La base las conserva. |
| 14 | D | Un tag se corrige o se quita al escribirlo completo en el buscador de la Bóveda. |
| 15 | D | La Bóveda ya no filtra por servicio ni ordena por fecha. |
| 16 | D | `Requiere factura` se ocultó, pero se conserva en la base. Dos clientes lo tenían encendido. |
| 17 | D | Algunos avisos de la base y la bitácora anterior conservan sus palabras (“ya entró a producción”). |

Del 2U, dos puntos de la entrega no aparecen en la revisión:
- **18.** 552 de los 1,817 `.EMB` no dieron vista previa: esa imagen se elige a mano.
- **19.** Con más de 99 paradas no se precargan los hilos. Son 17 archivos con muchos diseños juntos.

## 5. Límites conocidos

- Con el trabajo empezado no se agregan ni quitan productos: se usa `Solicitar cambio`.
- La base conserva sus ocho estados y cuatro prioridades; la app los agrupa al mostrarlos.
- El `.DST` no guarda colores: los de su vista previa son de muestra.
- **No hay pruebas automáticas en el repositorio.** Las de estos bloques fueron programas temporales.

## 6. Pruebas

**Hechas:**
- `npm run build` sin errores en cada bloque, y otra vez hoy.
- `022` (30 casos) y `023` ensayadas en transacciones revertidas antes de aplicarlas.
- Recorridos en Chromium contra `taller-pruebas` con usuarios temporales. Bloques B y D con los 4 roles.
- Cero consultas prohibidas del operario en los recorridos de A, B y D.
- 2U: 1,817 `.EMB` y 65 `.DST` reales del taller.

**No probado:**
- [ ] Celulares reales, iPhone / Safari y la app instalada
- [ ] Varios operarios terminando el mismo pedido a la vez en equipos reales
- [ ] Guardar en la Bóveda un `.EMB` y un `.DST` reales desde la app publicada

**Pedidos anteriores al flujo automático:** Nelson ya los movió. Hoy PED-0038 está en `Entregado`; PED-0039 y PED-0041, en `Listo`.

## 7. Qué sigue

1. Revisión de Antigravity de los bloques A a D y registro en `PLAN_PROYECTO.md`.
2. Pruebas de Nelson en celular real, incluida la subida de un `.EMB` y un `.DST`.
3. Crear `taller-produccion` antes de capturar pedidos de clientes reales. Hoy la app publicada usa `taller-pruebas`.
4. Dos semanas de operación y después Fase 3.

### Para separar producción
- Aplicar las migraciones `001` a `023` en orden. El plan todavía dice `001`–`022`: falta sumar la `023`.
- Desplegar `crear-usuario` y `cambiar-acceso`, y crear a mano el primer `admin`.
- No usar `supabase db push` en `taller-pruebas`: las migraciones se aplicaron archivo por archivo y Supabase no tiene su historial.
- La línea de comandos de Supabase rotula `taller-pruebas` como “production”. Hay que confirmar el proyecto antes de aplicar algo.
- Cada `push` a `main` se publica de inmediato. Una migración va **antes** que las pantallas que la usan.
