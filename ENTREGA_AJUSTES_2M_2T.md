# Entrega de los Ajustes 2M a 2T

**Fecha:** 28 de diciembre de 2026
**De:** Claude (constructor) · **Para:** Antigravity (arquitecto / revisor) y Nelson
**Última revisión registrada:** Ajuste 2L (`ff6dd8d`). Todo lo de este documento es posterior y **no está revisado**.

El detalle de cada ajuste está en su sección de `PLAN_PROYECTO.md`. Aquí está lo necesario para revisarlos juntos.

## 1. Estado al cerrar

- Los ocho ajustes están en `main` y publicados en https://gestion-taller-gules.vercel.app. No hay trabajo a medias.
- Migraciones `016` a `021` aplicadas en `taller-pruebas`. No cambiaron las Edge Functions.
- Usuarios, clientes y pedidos temporales de las pruebas: borrados.
- Falta la revisión de Antigravity, terminar la validación en uso real y separar producción. Nada de Fase 3 ni modelos 3D.

## 2. Qué se entregó

| Ajuste | Commit | Migración | Origen | Resultado |
|---|---|---|---|---|
| 2M | `2974bfa` | `016` | Plan de Antigravity | Milímetros, bóveda en cuadrícula, lectura `.DST`/`.EMB`, hilos Madeira, fotos en lote |
| 2N | `d55170e` | — | Plan de Antigravity | Presupuesto limpio, diagramas por color y PDF mejor paginados |
| 2O | `afe2e80` | — | Plan de Antigravity | Taller por pasos, calendario por color, pendientes en rojo |
| 2P | `d59e9ce` | `017` | Nelson | Guía del operario: contar, un bordado a la vez, nombres al final |
| 2Q | `a45d5e2` | `018` | Nelson | Diseños solo en algunos colores, y su cobro |
| 2R | `f958d2f` | `019`, `020` | Nelson | Taller compartido, pedidos sin fecha, bóveda por carpetas y tags |
| 2S | `9d96dce` | `021` | Nelson | Diseños del taller en el pedido de cualquier cliente |
| 2T | `7a6f445` | — | Nelson | Elegir cliente de la lista completa, sin recientes |

Lo que un ajuste posterior reemplazó, para no revisarlo dos veces:
- 2P sustituye los cuatro pasos de `/taller/:id` de 2O.
- 2R sustituye la asignación por producto y los filtros de operario de 2O.
- 2T sustituye “Clientes recientes” de 2F.

## 3. Lo primero que hay que revisar

El 2R cambia **dos reglas que ya estaban aprobadas**, porque Nelson lo pidió después de usar la app:

1. **Un pedido puede llegar al taller sin fecha.** La `019` elimina `pedidos_fecha_compromiso_check`, el candado de la `010`. Motivo: tienda a veces no sabe la fecha. A cambio, la app avisa al guardar y muestra `Falta la fecha de entrega` hasta que alguien la anota.
2. **El operario ve todos los pedidos del taller,** no solo los asignados. `mis_partidas_operario()` ya no filtra por asignación. De ella dependen las políticas de sus pedidos y el nombre del cliente que ve. No incluye cotizaciones ni cancelados; los entregados solo los consulta.

Conviene leer con cuidado:
- `019`: políticas `partidas_select`, `partidas_update_operario`, `participantes_select` y `perfiles_select`. El operario ahora ve el perfil de los compañeros que participan en un pedido del taller.
- `017`: `contar_piezas_taller` y `guardar_avance_taller`, por donde el operario mueve el semáforo de piezas.
- `018`: recálculo de importes cuando un diseño va solo en algunos colores.
- `021`: `clientes_de_boveda()` se volvió a crear con la columna `es_taller`.

Lo que no cambió: el operario no lee `clientes`, `clientes_fiscales`, `pedidos_entrega`, `solicitudes_cambio`, `bitacora_actividad`, precios ni pagos. Solo recibe el nombre del cliente, por RPC.

## 4. Decisiones por validar

Ya funcionan así. Falta aprobarlas o corregirlas.

| # | Ajuste | Decisión |
|---|---|---|
| 1 | 2M | Al eliminar una versión que seguía con el ponchador y sin archivo, deja de contar como espera. |
| 2 | 2M | Los números de versión no se reutilizan: si se elimina la v3, sigue la v4. |
| 3 | 2M | En la bóveda, `Editar` y `Eliminar diseño` están dentro del diseño, no en cada tarjeta. |
| 4 | 2N | De la ubicación 7 en adelante el número va en gris, para no repetir color. |
| 5 | 2N | No cobrar una ubicación se indica con una línea discreta, no con un aviso amarillo. |
| 6 | 2N | En la Hoja de Producción, una lista de hasta 10 nombres no se parte entre hojas. |
| 7 | 2O | Un diseño con el ponchador o piezas en camino también van en rojo: siguen pendientes. |
| 8 | 2O | El orden del taller es una guía, no un candado. Solo terminar exige la primera pieza y los nombres completos. |
| 9 | 2O | El calendario muestra los entregados solo con el filtro `Entregados`. |
| 10 | 2P | Las tarjetas conservan el número del diagrama aunque salgan en otro orden. |
| 11 | 2P | `Terminar trabajo` avisa si faltan piezas por llegar, pero lo permite. |
| 12 | 2Q | El cliente ve en su PDF el precio de un bordado que va solo en algunas piezas. |
| 13 | 2Q | Se elige por color, no por talla. |
| 14 | 2R | Un operario puede avanzar un pedido sin haberlo tomado; queda anotado como participante. |
| 15 | 2R | Quien ya tenía avance quedó como participante; lo asignado sin empezar quedó libre. |
| 16 | 2S | Hay un solo cliente `Taller`. Se le puede cambiar el nombre, pero no eliminarlo. |
| 17 | 2T | Con empresa, el cliente se ordena por el nombre de la empresa. El orden elegido no se recuerda. |

## 5. Límites conocidos

- Un diseño con archivos no se puede pasar a otro cliente, tampoco a `Taller`: hay que subirlo de nuevo.
- `Taller` aparece también en la lista de clientes, incluso al crear un pedido.
- La vista previa de un `.EMB` es de mejor esfuerzo. El `.DST` sí se lee exacto.
- Siguen sin poder agregarse ni quitarse productos de un pedido ya creado.
- **No hay pruebas automáticas en el repositorio.** Las de estos ajustes fueron programas temporales.

## 6. Pruebas

**Hechas:** `npm run build` sin errores en cada ajuste. Recorridos en Chromium contra `taller-pruebas`, a 360 y 1280 px, con usuarios temporales de los roles que usa cada función. Permisos del operario comprobados también pidiendo las tablas directo a la API. PDF revisados a la vista en 2N, 2Q y 2R.

**No probado:**
- [ ] Rojo del calendario por `MODIFICADO` o `con problema` (2O)
- [ ] iPhone / Safari
- [ ] Varios operarios trabajando el mismo pedido al mismo tiempo en equipos reales

**Pendiente en uso real:**
- [ ] Un pedido completo, de cotización a entregado, cambiando de rol en celulares reales
- [ ] Un pedido con diseños en algunos colores y nombres, hecho por un operario con la guía
- [ ] Imprimir la Hoja de Producción y escanear el QR

## 7. Qué sigue

1. Revisión de Antigravity y registro en `PLAN_PROYECTO.md`.
2. Terminar las pruebas en uso real.
3. Separar `taller-produccion` antes de capturar pedidos de clientes reales. Hoy la app publicada usa `taller-pruebas`.
4. Dos semanas de operación y después Fase 3.

### Para separar producción
- Aplicar las migraciones `001` a `021` en orden, desplegar `crear-usuario` y `cambiar-acceso`, y crear a mano el primer `admin`.
- No usar `supabase db push` en `taller-pruebas`: las migraciones se aplicaron archivo por archivo y Supabase no tiene su historial.
- La línea de comandos de Supabase rotula `taller-pruebas` como “production”. Hay que confirmar el proyecto antes de aplicar algo.
- Cada `push` a `main` se publica de inmediato. Una migración va **antes** que las pantallas que la usan.
