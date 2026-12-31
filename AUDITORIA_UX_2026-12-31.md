# Auditoría de UX: `main` en `9e17082`

**Fecha:** 31 de diciembre de 2026
**De:** Claude · **Para:** Nelson y Antigravity
**Alcance:** solo lectura. No se modificó código ni se ejecutaron migraciones.

**La app se siente confusa por tres razones:**
1. Muestra todo a la vez en páginas muy largas.
2. Deja el botón o el error lejos de donde está la persona.
3. Usa varios nombres para el mismo estado.

No le faltan funciones; le falta poner primero lo que toca hacer.

**Cómo se revisó:** se leyó el código y se abrió una copia temporal con datos ficticios en 360×740 y 1280×800, sin usar Supabase. No se probó en celulares reales, y ahí algunos textos pueden partirse distinto por la tipografía.

| Pantalla (datos de ejemplo) | Largo en 360 px | Largo en 1280 px |
|---|---|---|
| Captura, paso Productos (1 gorra) | 3.5 pantallas | 2.8 |
| Ficha de pedido, Admin (2 productos) | **7.4 pantallas, 41 controles** | 5.0 |
| Guía de trabajo, Taller (3 ubicaciones) | **6.1 pantallas** | 4.2 |

## Lo más grave, por impacto

1. **Se puede aprobar un pedido en $0 sin ningún aviso.** Con el precio vacío, el botón principal sigue siendo `Aprobar y pasar al taller`. Ni `validarPaso` (`src/lib/pedidos.ts`) ni `faltas` (`src/lib/completo.ts`) revisan el precio.
2. **La app supone que las piezas ya están.** Todo producto nuevo empieza en `Inventario propio`, y eso sugiere `Completo en taller`. Si nadie lo corrige, el taller recibe un pedido sin mercancía.
3. **La ficha del pedido no se actualiza sola.** `usePedido` (`src/hooks/use-pedidos.ts`) no tiene refresco periódico; las listas y la guía sí (20 a 60 s). En una PC fija puede mostrar información vieja durante horas.
4. **En el taller, la acción queda enterrada.**
   - El botón `Frente: listo en todas` aparece a 2.4 pantallas en celular y tampoco se ve al abrir en PC (`src/pages/taller/tarjeta-tarea.tsx`).
   - `Pendiente por…` está al final de las 6 pantallas, aunque el código dice "Siempre a la mano" (`src/pages/taller/guia-trabajo.tsx:113`).
5. **La PC compartida no sabe quién trabaja.** `Empezar` anota a quien tiene la sesión. Con una sola cuenta abierta, todo queda a nombre de la misma persona.
6. **La fecha prometida al cliente se pierde si el pedido está incompleto.** El campo se oculta y la fecha se descarta (`src/pages/pedidos/nuevo.tsx:80`). Que el taller no lo vea aún es correcto; que Tienda no pueda anotarla, no.

## 1. Facilidad de uso y fluidez de pasos

### Tomar un pedido (`src/pages/pedidos/nuevo.tsx`, `paso-productos.tsx`, `paso-resumen.tsx`)
- **Error lejos del campo:** si falta la marca, el aviso sale abajo, junto a `Siguiente`. No lleva al campo ni lo marca, y solo muestra un error a la vez.
- **Orden poco natural:** se pide foto, servicio, origen, estado de piezas y descripción antes de llegar a qué lleva y dónde. En celular la foto opcional es lo primero.
- **Dato repetido:** `¿Quién pone la mercancía?` y `Estado de las piezas` deberían ser una sola pregunta: "¿Ya tenemos las piezas?".
- **El tercer paso engaña:** se llama `Presupuesto`, pero también lleva entrega, urgencia, abono y nota.
- **Falta duplicar producto:** otra gorra igual en otro modelo se captura desde cero.

### Completar un pedido (`src/pages/pedidos/detalle.tsx`, `semaforos.tsx`)
- El aviso dice "Falta: archivo del diseño, piezas", pero no se puede tocar. Hay que buscar cada cosa en la ficha.
- Marcar que llegaron las piezas requiere abrir el pedido, bajar, abrir la lista, elegir y guardar. Debería ser un botón: `Ya llegaron`.

### Taller (`src/pages/pedidos/tarjeta-taller.tsx`, `src/pages/taller/guia-trabajo.tsx`)
- La tarjeta dice "36 piezas", pero no **de qué**. Al operario tampoco le muestra el cliente, que sí ve al abrir el pedido.
- Las ubicaciones que aún no tocan se muestran completas. Deberían estar plegadas.
- Después del último bordado siguen `Terminar trabajo` y otra confirmación. Sobra una.

## 2. Lenguaje visual

- **El rojo perdió su valor** (`src/components/insignias-pedido.tsx`). `Piezas: En camino`, `Espera anticipo`, `Urgente`, vencido, pausa y `Eliminar` se ven rojos. Algo en camino es una espera normal.
  - Propuesta: rojo para vencido, detenido o destructivo; ámbar para lo que falta; gris para esperar.
- **Lo que está bien ocupa demasiado.** Las etiquetas verdes `Diseño ✓` y `Piezas ✓` salen en casi todas las tarjetas. Conviene mostrar solo lo que falta.
- **Demasiadas cajas dentro de cajas** en captura y ficha: tarjeta, ubicación, dibujo y campo, todas con borde.
- **Secciones vacías con mucho peso:** "No se han solicitado cambios" aparece antes que los productos (`src/pages/pedidos/solicitudes-cambio.tsx`).

## 3. Jerarquía de textos y vocabulario

| Lo que pasa | Cómo se llama hoy | Propuesta |
|---|---|---|
| Nadie lo empieza | `Por empezar`, `Pendientes`, `En espera` | **Por empezar** |
| Se está haciendo | `En trabajo`, `En curso`, `En proceso` | **En trabajo** |
| Detenido | `PENDIENTE`, `En pausa` | **En pausa** |
| Terminado | `Listo`, `Terminados`, `Para entregar` | **Terminado** (producto), **Listo para entregar** (pedido) |
| Falta el archivo | `Pendiente de revisión`, `Falta archivo del diseño`, `Falta el ponchado` | **Falta ponchado** (o archivo de láser/corte) |

Los nombres salen de `src/lib/etiquetas.ts` y `src/lib/cola.ts`.

- **La peor confusión es "pendiente".** La pestaña `Pendientes` significa "sin empezar" y la etiqueta `PENDIENTE` significa "detenido".
- **`Pendiente de revisión` es falso:** nadie tiene que revisar nada; falta un archivo.
- **El folio pesa más que el trabajo.** En taller debería leerse primero "24 × Gorra Richardson 112", luego fecha y cliente, y al final el folio.
- **En PC los campos se achican** de 16 a 14 px (`src/components/ui/input.tsx`), justo donde se ve desde más lejos.
- `Abortar pedido` suena alarmante. Mejor `Descartar`.

## 4. Jerarquía de botones

- **Lo que funciona:** los tres niveles están bien definidos y las opciones elegidas se distinguen (`src/components/ui/button.tsx`).
- **La acción principal no está fija.** `Siguiente` queda a unos 2,500 px en celular. Debe ir en una barra inferior, que en captura sustituya al menú.
- **`Abortar pedido` es lo más llamativo de la captura,** arriba y en rojo. Debe ir en el menú `⋯`.
- **`Pendiente por…` parece borrar algo.** Pedir ayuda no es destructivo: ámbar y siempre visible.
- **La ficha muchas veces no tiene acción principal.** En `Por completar` solo destacan `Enviar / Cliente` y `Hoja PDF`; debería destacar lo que falta.
- **`Eliminar` se repite en rojo en cada cliente** (`src/pages/clientes/index.tsx`). Debe ir dentro de un menú.

## 5. Diseño de interfaz en celular y PC

- **La PC usa el diseño del celular estirado.** La guía se limita a 768 px y deja los lados vacíos (`src/pages/taller/trabajo.tsx`). Propuesta: dibujo y diseño a la izquierda; hilos, piezas y botón fijo a la derecha.
- **La lista del taller en PC debería ser un tablero** de tres columnas: `Por empezar`, `En trabajo` y `Terminado`.
- **Agrupar por fecha desperdicia espacio:** con un pedido por grupo quedan dos tercios de la fila vacíos (vista Taller del Admin, `src/pages/pedidos/lista-gestion.tsx`).
- **La ficha mezcla consulta y edición.** Convienen tres partes: `Resumen`, `Productos` y `Pagos e historial`.
- **La navegación principal está bien:** pocas secciones y claras. No la cambiaría.

## 6. Laboratorio de pruebas solo para Admin

**Recomendación: un entorno separado, con `taller-pruebas` como laboratorio y `taller-produccion` para el trabajo real.** Ya está en el plan y la infraestructura lo permite.

| Opción | A favor | En contra |
|---|---|---|
| **Dos proyectos Supabase** (recomendada) | Un error no toca datos reales; permite probar migraciones | Cada migración se aplica dos veces; puede tener costo según el plan contratado |
| Marca `es_prueba` en la misma base | Un solo lugar | Un filtro olvidado mezcla datos en 20 tablas y 73 políticas; gasta folios y manda avisos reales; no sirve para probar migraciones |
| Datos simulados en el navegador | Muy barato | No prueba permisos, archivos ni base |

**Cómo quedaría:**
- La rama `pruebas` se conecta a `taller-pruebas`, y `main` a `taller-produccion`.
- El laboratorio lleva otra dirección, otro ícono y una franja fija: "LABORATORIO: nada de esto es real".
- Solo Nelson tiene cuentas ahí: una por rol, para probar cada vista.
- En `Ajustes`, solo el Admin ve `Abrir laboratorio`. Ocultar el enlace no protege; lo que protege es que nadie más tenga cuenta.
- Un botón o script recarga clientes ficticios. Nunca copiar clientes reales.

**Importante:** hoy cada `push` a `main` se publica de inmediato. Hay que hacer esta separación antes de capturar pedidos reales.

## Plan corto de mejoras

| Bloque | Qué incluye | ¿Toca la base? |
|---|---|---|
| **A. Quitar fricción** | Aviso de $0, preguntar por las piezas, ficha que se actualiza, botones fijos, errores que llevan al campo, `Pendiente por…` visible, un solo vocabulario, menos rojo | **No, 100% frontend** |
| **B. Ficha y PC** | "Falta" con botones directos, ficha en tres partes, tablero y guía a dos columnas, producto en la tarjeta, duplicar producto | **No, 100% frontend** |
| **C. Reglas** | Elegir "¿Quién eres?" en la PC compartida y guardar la fecha prometida sin mandar al taller | **Sí.** Lo primero, seguro: hoy un operario solo puede anotarse a sí mismo. Lo segundo, probablemente |
| **D. Laboratorio** | Separar entornos, franja y datos ficticios | Proyecto nuevo con `001`–`032`; sin tablas nuevas |

**Orden recomendado:** A → prueba en celular real → D → abrir producción → B y C con lo que diga el equipo.

Si la PC compartida se usará desde el primer día, conviene adelantar "¿Quién eres?" o crear una cuenta por persona.
