# Notas de traspaso para planeación: de los 3 roles (`2Y`) al Bloque 4 (`2W`)

**Fecha:** 31 de diciembre de 2026
**De:** Claude (constructor) · **Para:** Antigravity (arquitecto / revisor) y Nelson
**Por revisar:** solo el Bloque 4 (`2W`). Todo lo anterior ya está aprobado.

Reúne lo hecho desde la entrega anterior (`ENTREGA_SIMPLIFICACION_A_D.md`). El detalle de cada bloque está en su sección de `PLAN_PROYECTO.md`; las reglas vigentes, en `REGLAS_DEL_SISTEMA.md`.

## 1. En pocas palabras

- **Los 4 bloques acordados antes de producción están construidos.** No hay código a medias.
- Falta que Antigravity revise `2W`, que Nelson pruebe en celular real y separar `taller-produccion`.
- La app publicada (https://gestion-taller-gules.vercel.app) usa `taller-pruebas`, con las migraciones `001` a `032` aplicadas.
- No se empezó Catálogo unificado, Digitalizadores ni Fase 3.

## 2. Qué se hizo

| Entrega | Commits | Migración | Resultado | Revisión |
|---|---|---|---|---|
| Diagramas tech-pack | `1e021b0` | — | Dibujos nuevos de los 9 productos | Aprobado |
| `2Y` | `4188f6b` | `024` | 3 roles, Modo Taller sin contar piezas, `Pendiente por…` y campana | Aprobado |
| `2Z` | `d358703` | `025` | Foto automática por marca y modelo; muestra solo si la pide el administrador | Aprobado |
| `2Z.1` | `d4dca88` | `026` | El estado del diseño se calcula solo | Aprobado |
| Bloque 2 (`2V`) | `a20397b`, `4827d5e` | `027`, `028` | Baja limpia de usuarios, Empresa primero y siempre un administrador activo | Aprobado |
| Bloque 3 (`2X`, `2X.1`) | `bbcec22`, `cea2ac1`, `1d26ada` | — | Asistente de 3 pasos, diseño en cada ubicación, botones en 3 niveles y `Urgente` legible | Aprobado |
| `2X.2` | `a1a7fa6` | `029` | Al taller solo llegan pedidos completos | Aprobado |
| `2X.3` | `78aa7d2`, `847c463`, `52f45bb` | `030`, `031` | Lista `Falta ponchado`; Taller deja listo el diseño al subir el archivo | Aprobado |
| **Bloque 4 (`2W`)** | `f35f655` | `032` | Ponchado al crear, filtro, orden, tags en MAYÚSCULAS y mejoras de piso | **Pendiente** |

Lo que una entrega posterior reemplazó, para no planear sobre algo que ya no existe:
- El paso `Diseños` de `2X` se quitó en `2X.1`: el diseño se elige en cada ubicación.
- `2R` permitía entrar al taller sin fecha. Desde `2X.2` no: la fecha se pone al final.
- Los 5 motivos de `Pendiente por…` son ahora 4. `Falta el archivo` ya no aplica.
- `2Y` decía que la campana no suena. Ahora puede sonar, si se enciende en ese equipo.

## 3. Cómo funciona hoy un pedido

1. **Tienda o Administrador lo capturan:** `Cliente → Productos → Presupuesto`. En cada ubicación se elige diseño, nombres o etiqueta.
2. **Aprobado no es completo.** Se queda en `Por completar` mientras falte anticipo (salvo crédito), diseño con archivo, piezas, lista de nombres o fecha. Basta con que haya llegado una parte de las piezas.
3. **El ponchado que falta** aparece en la Bóveda, en `Falta ponchado`. Primero van los que espera un pedido aprobado.
4. **Al completarse, pasa solo al taller** y avisa por la campana.
5. **Taller lo trabaja en equipo:** `Empezar`, un bordado a la vez y los nombres al final.
6. **Con todo terminado pasa solo a `Listo`,** y Tienda lo entrega.

## 4. Qué puede hacer cada rol

| | Administrador | Tienda | Taller |
|---|---|---|---|
| Capturar pedidos y ver precios | Sí | Sí | No |
| Crear un diseño | Sí | Sí | **Sí, desde `032`** |
| Subir el ponchado | Sí | No, solo referencia | Sí |
| Editar un diseño | Sí | Sí | No |
| Eliminar un diseño | Sí | No | No |
| Usar un tag nuevo | Sí | Sí, y avisa al administrador | Sí, al crear, y avisa al administrador |
| Renombrar o quitar un tag en toda la Bóveda | Sí | **No, desde `032`** | No |
| Pedir muestra o primera pieza | Sí | No | No |

Taller sigue leyendo 0 filas de las 9 tablas privadas (clientes, datos fiscales, entregas, solicitudes de cambio, bitácora, precios y pagos).

## 5. Lo que hay que revisar de `2W`

### Migración `032_tags_mayusculas.sql`
- **`disenos_insert_operario`:** es el permiso nuevo. Taller solo crea diseños de clientes que ya ve en la Bóveda, y la referencia debe estar en la carpeta de ese mismo diseño.
- **`puede_subir_archivo`:** Taller sube una referencia solo si el diseño todavía no existe. Una vez creado, no puede cambiarla.
- **`cambiar_tag`:** la orden pedía mantenerlo exclusivo de `admin`, pero no lo era. Desde la `020` también podían Tienda y el encargado.
- **`notificar_tags_nuevos`:** no detiene el guardado, y el aviso no lleva cliente ni nombre del diseño.

### Pantallas
- `campos-version.tsx` contiene la captura del ponchado que antes estaba en `formulario-version.tsx`. La usan el alta de un diseño y la subida de una versión nueva.
- Si falla la subida del archivo, el diseño ya creado se conserva y se reintenta solo el archivo.

### Decisiones por validar
1. **Taller puede subir la imagen de referencia al crear.** No estaba en la orden. Sin ella, un diseño pendiente no diría qué ponchar.
2. **Un tag que solo existe en diseños eliminados avisa como nuevo** si se vuelve a usar.

## 6. Estado de `taller-pruebas` (consultado hoy)

- **Pedidos:** 5 en `Por completar`, 2 en producción, 3 listos y 1 entregado.
- **Qué les falta a los 5 por completar.** No es una falla: esperan estos datos para pasar al taller.
  - PED-0043 y PED-0044: solo el diseño.
  - PED-0045: el diseño y la fecha.
  - PED-0046: solo la fecha.
  - PED-0047: el diseño, las piezas y la fecha.
- **Bóveda:** 12 diseños; a 4 les falta el archivo de producción.
- **Catálogo de fotos:** vacío. La foto automática de `2Z` no hará nada hasta subir fotos con marca y modelo.
- **Cuentas:** 1 administrador, 1 de Tienda, 1 de Taller y 1 de encargado, un rol que ya no se asigna.
- **Sucursales:** CML MACRO no tiene teléfono.
- **Tags:** `CARRERAS`, `CONTRUCCIÓN` y `AGRICOLA`. El segundo ya tenía ese error de escritura; se corrige desde la Bóveda.
- **Funciones publicadas:** `crear-usuario` (versión 3) y `cambiar-acceso` (versión 1).

## 7. Pruebas

**Hechas:**
- `npm run build` sin errores, otra vez hoy.
- Las migraciones con reglas nuevas se ensayaron en transacciones revertidas. La `032`, con 32 comprobaciones.
- Chromium a 360 y 1280 px. En `2W`, con los 3 roles y copias de un `.EMB` y un `.DST` reales.
- Datos, archivos y avisos temporales borrados.

**No probado:**
- [ ] Celulares reales, iPhone / Safari y la app instalada
- [ ] Cómo se oye el timbre en el taller; solo se comprobó que se genera
- [ ] Crear una cuenta real desde Usuarios con `crear-usuario` versión 3
- [ ] Los PDF después de `2X.2`, incluido el letrero `NO PRODUCIR`
- [ ] Varias personas terminando el mismo pedido a la vez en equipos reales

**Límites conocidos:**
- No hay pruebas automáticas en el repositorio: las de cada bloque fueron programas temporales.
- La campana no avisa con la app cerrada. Con el sonido encendido, al recargar hay que tocar la pantalla una vez.
- El `.DST` no guarda colores. Algunos `.EMB` no dan vista previa y esa imagen se elige a mano.

## 8. Qué hay que planear

### A. Antes de capturar pedidos reales
1. **Revisión de `2W`** y sus 2 decisiones.
2. **Guion de prueba en celular para Nelson,** con los 3 roles: un pedido completo desde la captura hasta la entrega, un ponchado subido desde el taller y las casillas de la sección 7.
3. **Separar `taller-produccion`:**
   - Aplicar `001` a `032` en orden. No consta que se hayan corrido juntas en una base vacía: conviene hacerlo ahí y comparar el resultado con `taller-pruebas` antes de usarla.
   - Desplegar `crear-usuario` y `cambiar-acceso`, y crear a mano el primer `admin`.
   - Separar en Vercel la app de pruebas y la de producción, con la rama `pruebas`. Hoy cada `push` a `main` se publica de inmediato.
   - Una migración va **antes** que las pantallas que la usan.
   - No usar `supabase db push` en `taller-pruebas`: no tiene historial de migraciones.
   - La línea de comandos de Supabase rotula `taller-pruebas` como “production”. Hay que confirmar el proyecto antes de aplicar algo.

### B. Preguntas para decidir
1. ¿Producción empieza vacía o se pasan clientes, diseños y archivos de `taller-pruebas`?
2. ¿Qué respaldo tendrán la base y los archivos de bordado?
3. ¿Qué se hace con la cuenta de encargado: pasarla a Taller o a Administrador?
4. ¿Quién sube las fotos del catálogo, y antes o después de abrir?
5. ¿Las pruebas automáticas se agregan antes de producción o al arrancar Fase 3, como dice el plan?

**Recomendación de Claude:** no agregar funciones nuevas antes de la prueba en celular. Primero esa prueba, después producción y luego lo demás.

### C. Después de abrir
- Catálogo jerárquico de fotos y Portal de Digitalizadores: el plan los pone justo después del lanzamiento. Falta definir su alcance.
- Fase 3, tras unas 2 semanas de operación: datos fiscales CFDI 4.0, métricas y multi-sucursal.
