# Entrega de Fase 2 para planeación

**Fecha:** 25 de diciembre de 2026
**De:** Claude (constructor) · **Para:** Antigravity (arquitecto / revisor) y Nelson
**Última revisión registrada en `PLAN_PROYECTO.md`:** Hito 2A. Todo lo de este documento es posterior y **no está revisado**.

## 1. Resumen

- El código de la Fase 2 está completo y publicado en `main` (último commit de código: `82bddd6`) y en https://gestion-taller-gules.vercel.app.
- Las migraciones 005, 006 y 007 y la función `cambiar-acceso` están activas en `taller-pruebas`.
- **Falta la validación en uso real.** Todo se probó con datos simulados y una base local. Lo único confirmado por Nelson en su equipo es que WhatsApp abre directo en Android.
- La construcción está detenida por decisión de Nelson. No hay trabajo a medias.

**Se necesita de planeación:** revisar los seis bloques de la sección 2, resolver las decisiones de la sección 3 y ordenar lo que sigue (sección 6).

## 2. Qué se entregó

| Bloque | Commit | Base de datos | ¿Estaba en el plan? |
|---|---|---|---|
| Ajuste 2A.1: enviar la hoja y ubicaciones por producto | `be33410` | — | Pedido por Nelson |
| Abrir WhatsApp y correo directo en el celular | `65f2d56` | — | Pedido por Nelson |
| Hito 2B: candados y solicitudes de cambio | `fb5f5e5` | 005 | Sí |
| Editor de tallas, cantidades y ubicaciones | `1b40fb0` | 006 | No: hueco detectado en el 2B |
| Aviso "Hay una versión nueva" | `694d932` | — | No: problema visto en un teléfono |
| Hito 2C: control de piso y accesos | `82bddd6` | 007 + función `cambiar-acceso` | Sí |

### Ajuste 2A.1 y apertura directa
- La hoja del cliente se envía por WhatsApp o correo con un mensaje preparado.
- Las ubicaciones sugeridas dependen del tipo de producto. Siempre se puede escribir otra.

### Hito 2B — `005_candados_y_solicitudes.sql`
- **Regla 4.1:** la base exige aprobación y anticipo cubierto para salir de cotización, salvo clientes con crédito. Reactivar un cancelado pasa por lo mismo.
- **Regla 4.3:** la base no permite "Listo para entrega" ni "Entregado" con productos sin terminar.
- **Regla 4.4:** `tienda` solo edita en cotización, en preparación y listo para producir. Después usa **Solicitar cambio**.
- El taller acepta el cambio (sube `version_orden`) o lo rechaza con motivo. Con una solicitud pendiente, el pedido muestra **MODIFICADO** y no avanza a control de calidad ni a entrega.
- `version_orden` y `tiene_cambios_pendientes` solo los mueve la base.

### Editor de productos — `006_editar_partida.sql`
- **Por qué se agregó:** aceptar "agregar 2 gorras" no cambiaba las piezas del pedido.
- Guarda en una sola operación las cantidades, las ubicaciones, los importes, la versión y el antes y después en la bitácora, sin precios.
- Si dos personas editan a la vez, la segunda recibe un aviso y no borra lo de la primera.
- Los cambios aceptados que se marcan como capturados (`aplicado_en`) dejan de imprimirse como texto, para no contarlos dos veces.

### Aviso de versión nueva
- Franja con botón **Actualizar**. Busca versiones al abrir la app, al volver a ella y cada 30 minutos.
- No recarga si hay un pedido nuevo a medio capturar.
- Recargar la página ya no basta para actualizar: hay que tocar el botón o cerrar la app por completo.

### Hito 2C — `007_control_de_piso.sql`
- **Regla 4.6, ponchador:** la ficha copia folio, prenda, tela, ubicación, medida y enlace al logo, y marca el arte como enviado. No lleva cliente ni precios.
- **Retrasos:** días vencidos en Pedidos y Pizarrón, días con el ponchador y filtro **Retrasados**.
- **Regla 4.7, primera pieza:** la base impide terminar un producto sin verificarla.
- **Lista de nombres:** por producto, con talla y color opcionales. Se puede pegar desde Excel y sale en Modo Taller y en los dos PDF.
- **Usuarios:** `admin` ve los correos y cambia correo o contraseña.

## 3. Decisiones por validar

Ya funcionan así. Falta que planeación las apruebe o las corrija.

| # | Decisión tomada | Motivo |
|---|---|---|
| 1 | El enlace al logo para el ponchador dura **7 días**. **Se aparta de la sección 3.14**, que pone 15 min como ejemplo. | En 15 minutos el ponchador no alcanza a abrirlo. Quien tenga el enlace ve ese logo hasta que venza. |
| 2 | El ponchador cuenta como retrasado después de **3 días naturales**. | Las reglas no fijan un plazo. Es la constante `DIAS_PONCHADOR`. |
| 3 | Volver a copiar la ficha no reinicia los días de espera. | La regla 4.6 dice `now()`; reiniciarlo ocultaría el retraso. |
| 4 | Solo `admin` y `encargado_taller` envían la ficha. | Son los únicos que pueden crear versiones de diseño. |
| 5 | La ficha se puede enviar con el pedido en cotización; solo se avisa. | A veces se poncha antes de cerrar la venta. |
| 6 | Editar un producto terminado, o su lista de nombres, lo regresa a "En proceso". | Lo terminado ya no corresponde a lo pedido. |
| 7 | Esa edición **no** borra la marca de primera pieza verificada. | Un cambio de cantidad no la invalida; uno de ubicación quizá sí. |
| 8 | Si aumentan las piezas, el semáforo no cambia solo; la pantalla avisa. | Solo el taller sabe si ya las tiene. |
| 9 | El anticipo requerido no cambia al recalcular el total. | Es un acuerdo con el cliente; se ajusta en **Editar precios**. |
| 10 | Más o menos nombres que piezas se avisa, pero no se bloquea. | Puede haber piezas sin nombre. |
| 11 | Subir el archivo del ponchador quita la alerta, pero no mueve el semáforo de arte. | Alguien debe revisar el archivo. |
| 12 | En la bitácora, "Edición en producción" ahora dice "Cambio en el pedido". | También cubre ediciones anteriores a producción. |

## 4. Límites conocidos

- No se pueden agregar ni quitar productos de un pedido ya creado, ni cambiar su tipo o descripción.
- La lista de nombres no está en el asistente de nuevo pedido; se agrega después.
- No hay "olvidé mi contraseña" en la entrada: requiere un servicio de correo. La cambia un administrador.
- El aviso de versión nueva solo protege la captura de pedidos nuevos. Otros formularios a medias se pierden al actualizar.
- El PDF adjunto no puede ir ya cargado en el chat directo de WhatsApp. Se propuso, sin construirlo, un enlace temporal al PDF en el mensaje.

## 5. Pruebas

### Hechas
- **Base de datos (Postgres local, por rol):** 103 comprobaciones del 2B, 56 del editor y 74 del 2C, sin fallas.
- **Función `cambiar-acceso`:** 19 comprobaciones locales. Ya desplegada, rechaza a quien no tiene sesión.
- **Navegador (Chromium):** recorridos de escritorio y celular con datos simulados, incluidos los dos PDF y el cambio de versión.
- **Consultas:** las nuevas de Pedidos, Pizarrón, Taller y PDF las reconoce la API real.

Los programas de prueba eran temporales y **no están en el repositorio**: hoy no hay pruebas automáticas que protejan estas reglas a futuro.

### Pendientes, con sesiones reales
- [ ] Pedido completo de cotización a entregado, cambiando de rol: anticipo, congelamiento, solicitud, editor y primera pieza
- [ ] Cambiar la contraseña de una cuenta de prueba y entrar con ella
- [ ] Copiar la ficha y abrir el enlace del logo en un teléfono sin sesión
- [ ] Pegar nombres desde Excel y revisar la Hoja de Producción
- [ ] Ver el aviso de versión nueva en Android y iPhone
- [ ] Envío por correo desde el celular y comportamiento general en iPhone
- [ ] Del 2A: dirección y teléfono de `Matriz`, imprimir la hoja y escanear el QR, subir un PDF de referencia y Modo Taller en celular real

## 6. Qué sigue

**Orden recomendado**
1. **Pruebas reales** de la sección 5 y corrección de lo que aparezca.
2. **Revisión** de los bloques de la sección 2 y registro en `PLAN_PROYECTO.md`.
3. **Separar producción**, antes de capturar pedidos de clientes reales: hoy la app publicada usa `taller-pruebas`.
4. **Hito 3A.**

**Candidatos sin agendar:** pruebas automáticas en el repositorio, agregar o quitar productos, nombres en el asistente, enlace temporal al PDF, recuperación de contraseña por correo.

### Para separar producción
- Las migraciones se aplicaron archivo por archivo y **Supabase no tiene su historial**. En `taller-pruebas` no se debe usar `supabase db push`: intentaría repetir la 001.
- En un proyecto nuevo hay que aplicar de la 001 a la 007 en orden, desplegar `crear-usuario` y `cambiar-acceso`, y crear a mano el primer `admin`.
- Las variables de Vercel deben apuntar a cada proyecto según la rama.
- Hoy cada `push` a `main` se publica de inmediato para todos.
- Una migración debe aplicarse **antes** de publicar las pantallas que la usan.

## 7. Cambios propuestos a `PLAN_PROYECTO.md`

No modifiqué ese archivo. Después de revisar, propongo:
- Marcar 2B y 2C según el resultado.
- Agregar a la Fase 2: Ajuste 2A.1, editor de productos y aviso de versión nueva.
- Si se aprueba la decisión 1, anotar la excepción de 7 días en la sección 3.14 de `REGLAS_DEL_SISTEMA.md`, y agregar ahí `solicitudes_cambio.aplicado_en`.
