# Guía de Lanzamiento a Producción y Pase a Cloudflare Pages

Esta guía reúne todos los pasos en orden para separar tu **app real de producción** (`taller-produccion`) de tu **Laboratorio de pruebas** (`taller-pruebas`) y alojar las pantallas en **Cloudflare Pages** (uso comercial gratuito, \$0/mes).

---

## Arquitectura y costos

| Ambiente | Rama en GitHub | Base de datos (Supabase) | Dirección web (Cloudflare Pages) | Uso |
|---|---|---|---|---|
| **Producción** | `main` | `taller-produccion` | `https://gestion-taller.pages.dev` *(o dominio propio)* | Operación real diaria del taller |
| **Laboratorio** | `pruebas` | `taller-pruebas` (`yghlljnaktrtyeswwrqo`) | `https://pruebas.gestion-taller.pages.dev` | Solo Admin: probar funciones nuevas con datos ficticios |

- **Cloudflare Pages:** \$0 USD/mes (permite uso comercial, ancho de banda ilimitado y HTTPS automático).
- **Supabase:**
  - Arranque inicial: \$0 USD/mes (plan Free, sin backups automáticos).
  - Operación comercial recomendada: **Supabase Pro (\$25 USD/mes)** con respaldos diarios automáticos, 8 GB de base de datos y **100 GB de archivos incluidos** (si se exceden, ~\$0.021 USD/GB extra).
  - *Tip para no pagar \$10 USD extra por el Laboratorio:* dejar `taller-produccion` en tu organización Pro y `taller-pruebas` en una organización Free aparte.

---

## Paso 1 · Crear `taller-produccion` en Supabase (Nelson, ~3 min)

- [ ] Entra a [supabase.com/dashboard](https://supabase.com/dashboard) y haz clic en **New project**.
- [ ] Configura:
  - **Name:** `taller-produccion`
  - **Database Password:** genera una contraseña fuerte y guárdala en un lugar seguro.
  - **Region:** la misma región que `taller-pruebas`.
- [ ] Espera ~2 minutos a que termine de crearse.
- [ ] Ve a **Project Settings → General / API** y anota estos 3 datos:
  1. **Project Reference ID** (código de 20 letras — confirma que **NO** sea `yghlljnaktrtyeswwrqo`, ese es `taller-pruebas`).
  2. **Project URL** (`https://<ref>.supabase.co`).
  3. **Publishable / anon key** *(solo la clave pública; **NUNCA** pongas `service_role` ni `secret` en Cloudflare)*.

---

## Paso 2 · Preparar la base de datos y la rama `pruebas` (Claude)

Llena los datos entre `[corchetes]` y pásale este mensaje exacto a **Claude**:

```markdown
Vamos a levantar `taller-produccion` y dejar `taller-pruebas` (`yghlljnaktrtyeswwrqo`) como Laboratorio de Pruebas, listos para publicar en Cloudflare Pages.

### Datos del proyecto nuevo
- **Project Ref de `taller-produccion`:** [PEGA AQUÍ EL PROJECT REF]
- **Primer usuario Administrador:** [NOMBRE COMPLETO] · [CORREO]
- **Sucursales iniciales (con dirección y teléfono):** [EJ. Matriz (dirección, tel) y CML MACRO (dirección, tel)]

### Tareas en orden
1. **Confirmar proyecto:** verifica que el Project Ref NO sea `yghlljnaktrtyeswwrqo` (`taller-pruebas`) antes de ejecutar nada.
2. **Migraciones `001` a `039`:** aplica en orden estricto las 39 migraciones (`supabase/migrations/001_*.sql` a `039_*.sql`) en `taller-produccion`. Confirma 0 errores y compara tablas, funciones, triggers, bucket privado y políticas RLS contra `taller-pruebas`.
3. **Edge Functions:** despliega en `taller-produccion`:
   - `crear-usuario` (versión actual con 3 roles: `admin`, `tienda`, `operario`)
   - `cambiar-acceso`
4. **Datos base limpios (cero pedidos ni clientes ficticios):**
   - Registra las sucursales con dirección y teléfono.
   - Crea el primer Administrador en Auth + `perfiles_usuarios` (contraseña temporal que Nelson cambiará al entrar) y confirma que existe el cliente especial `Taller` (`es_taller = true`).
   - Confirma que `configuracion_negocio` tiene su única fila con los textos sugeridos (`039` la crea sola).
   - Verifica las marcas (`Kamel`, `Yupoong`, `Basic Cap`).
   - Carga los **12 modelos de Basic Cap** desde `C:\Users\nelso\Downloads\GORRAS\BASIC CAP` con sus **348 fotos `Frontal`** en WebP, 1 por color (carpeta `BASIC 6005 DAD HATS` → modelo `BASIC 6004 DAD HATS`; `color` = nombre de la subcarpeta en MAYÚSCULAS, con su código y espacios en lugar de `_`; `nombre` = `Basic Cap · <modelo> · <color>`). Confirma 0 huérfanos en Storage.
5. **GitHub y Cloudflare:**
   - Confirma que `public/_redirects` (`/* /index.html 200`) y los cambios locales de `PLAN_PROYECTO.md` queden en un commit limpio en `main`.
   - Crea la rama `pruebas` a partir de `main` y súbela a GitHub (`git push -u origin pruebas`).

Confirma al final el resumen de `taller-produccion` (0 pedidos, 0 clientes reales, 348 fotos Basic Cap en 12 modelos, 1 admin activo, 2 Edge Functions y rama `pruebas` en GitHub).
```

---

## Paso 3 · Conectar Cloudflare Pages (Nelson, ~5 min)

- [ ] Entra a [dash.cloudflare.com](https://dash.cloudflare.com) (crea cuenta gratuita si aún no tienes).
- [ ] En el menú izquierdo ve a **Workers & Pages** → **Create** → pestaña **Pages** → **Connect to Git**.
- [ ] Autoriza tu cuenta de **GitHub** y selecciona el repositorio **`gestion-taller`**.
- [ ] En **Set up builds and deployments**:
  - **Project name:** `gestion-taller` *(o el nombre que prefieras para tu URL `.pages.dev`)*
  - **Production branch:** `main`
  - **Framework preset:** `Vite` *(llenará solo `npm run build` y carpeta `dist`)*
- [ ] Haz el primer despliegue (para que Cloudflare genere las direcciones de `main` y de `pruebas`).
- [ ] Entra a tu proyecto en Cloudflare Pages → **Settings → Environment variables** y configura los dos ambientes:

### Ambiente `Production` (rama `main` → App real)
| Variable | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL de **`taller-produccion`** |
| `VITE_SUPABASE_ANON_KEY` | Clave pública (`anon`) de **`taller-produccion`** |
| `VITE_APP_URL` | Tu dirección de producción (ej. `https://gestion-taller.pages.dev`) |
| `VITE_URL_LABORATORIO` | La dirección de la rama `pruebas` (ej. `https://pruebas.gestion-taller.pages.dev`) |
| `VITE_ES_LABORATORIO` | *(Dejar vacía / no agregar en Production)* |

### Ambiente `Preview` (rama `pruebas` → Laboratorio)
| Variable | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL de **`taller-pruebas`** |
| `VITE_SUPABASE_ANON_KEY` | Clave pública (`anon`) de **`taller-pruebas`** |
| `VITE_APP_URL` | La dirección de la rama `pruebas` |
| `VITE_ES_LABORATORIO` | `true` |

- [ ] Ve a **Deployments** y haz clic en **Retry deployment** en el despliegue más reciente de `main` (y en el de `pruebas`) para que tomen las nuevas variables.

---

## Paso 4 · Verificación final antes de entregar al equipo

- [ ] Abre la URL de **Producción** en tu celular y en la PC:
  - [ ] **NO** aparece la franja morada.
  - [ ] Inicia sesión con tu cuenta de Administrador y cambia tu contraseña temporal.
  - [ ] Confirma que `Pedidos` está en **0** (limpio), que en `Nuevo pedido` → `Gorra` → `Basic Cap` `Ver modelos` enseña los **12 modelos** y cada uno ofrece sus **colores reales con foto**, y que los datos de tu sucursal salen bien.
- [ ] En **Ajustes → Negocio y mensajes** escribe el nombre comercial, la nota del PDF Cliente (vigencia, datos para transferir) y revisa los dos mensajes de WhatsApp. No se copian de `taller-pruebas`.
- [ ] Crea desde **Ajustes → Usuarios** las otras **6 cuentas reales**:
  - [ ] 1 cuenta más de **Administrador** (total: 2)
  - [ ] 2 cuentas de **Tienda**
  - [ ] 3 cuentas de **Taller** (`operario`)
- [ ] En **Ajustes**, toca **Abrir Laboratorio de Pruebas**:
  - [ ] Abre la URL de `pruebas` con la **franja morada** `"LABORATORIO DE PRUEBAS — Nada de esto es real"` y tus datos ficticios.
- [ ] Prueba abrir directo un enlace de **QR** desde la Hoja de Producción en celular (confirma que `public/_redirects` evita errores 404).
- [ ] *(Opcional)* Una vez confirmado todo en Cloudflare Pages, desconecta o elimina el proyecto viejo en **Vercel** para evitar confusiones.

---

## Paso 5 · Reglas de oro para mantener la app después del lanzamiento

1. **Siempre probar primero en el Laboratorio (`pruebas`):** cualquier mejora futura (Portal de Digitalizadores, CFDI 4.0) se sube primero a `pruebas` + `taller-pruebas`. Solo cuando tú la apruebas se pasa a `main` + `taller-produccion`.
2. **Migración antes que pantallas:** si una mejora incluye archivo SQL nuevo (`040_*.sql`), siempre se aplica la migración en Supabase antes de publicar la rama en Cloudflare.
3. **Nunca usar `supabase db push` en `taller-pruebas`:** en `taller-pruebas` las migraciones anteriores no tienen historial en la CLI; se aplican directo.
4. **Respaldos:** al pasar `taller-produccion` a Supabase Pro (\$25/mes), activa respaldos diarios automáticos y conserva una copia de tus `.EMB`/`.DST` originales en tu PC o Google Drive.
