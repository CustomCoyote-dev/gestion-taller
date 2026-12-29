// Edge Function `crear-usuario`
//
// Crea un usuario en Auth y su fila en perfiles_usuarios sin afectar la sesión
// del administrador que lo solicita. Responde siempre JSON:
//   201 { usuario: { id, nombre_completo, rol } }
//   4xx/5xx { error: "mensaje en español" }
import { createClient } from '@supabase/supabase-js'

// `operario` es “Taller” en la app. `encargado_taller` ya no se crea (la base también lo rechaza).
const ROLES = ['admin', 'tienda', 'operario']
const ESTACIONES = ['bordado', 'laser', 'vinil', 'ambas', 'todas', 'ninguna']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// El acceso lo decide el JWT, no el origen: no se usan cookies.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-retry-count, traceparent, tracestate, baggage',
}

function responder(estado: number, cuerpo: unknown): Response {
  return Response.json(cuerpo, { status: estado, headers: CORS })
}

function fallo(estado: number, error: string): Response {
  return responder(estado, { error })
}

interface NuevoUsuario {
  email: string
  password: string
  nombre_completo: string
  rol: string
  estacion_principal: string
  sucursal_id: string
}

/** Devuelve los datos normalizados o el mensaje del primer problema. */
function validar(cuerpo: unknown): NuevoUsuario | string {
  if (typeof cuerpo !== 'object' || cuerpo === null) return 'La solicitud no tiene el formato esperado'
  const datos = cuerpo as Record<string, unknown>
  const texto = (campo: string) => (typeof datos[campo] === 'string' ? (datos[campo] as string).trim() : '')

  const email = texto('email').toLowerCase()
  if (!CORREO.test(email)) return 'Escribe un correo válido'

  // La contraseña no se recorta: los espacios cuentan.
  const password = typeof datos.password === 'string' ? datos.password : ''
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres'
  if (new TextEncoder().encode(password).length > 72) return 'La contraseña es demasiado larga (máximo 72 caracteres)'

  const nombre_completo = texto('nombre_completo')
  if (!nombre_completo) return 'Escribe el nombre completo'

  const rol = texto('rol')
  if (!ROLES.includes(rol)) return 'Elige un rol válido'

  const estacion_principal = texto('estacion_principal')
  if (!ESTACIONES.includes(estacion_principal)) return 'Elige una estación válida'

  const sucursal_id = texto('sucursal_id')
  if (!UUID.test(sucursal_id)) return 'Elige una sucursal válida'

  return { email, password, nombre_completo, rol, estacion_principal, sucursal_id }
}

async function manejar(req: Request): Promise<Response> {
  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return fallo(401, 'Inicia sesión para continuar')

  // Cliente con service_role: ignora RLS, solo se usa después de autorizar.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // --- Quién lo solicita -----------------------------------------------------
  const { data: sesion, error: errorSesion } = await admin.auth.getUser(token)
  if (errorSesion || !sesion.user) return fallo(401, 'Tu sesión no es válida o expiró. Vuelve a iniciar sesión')

  const { data: solicitante, error: errorSolicitante } = await admin
    .from('perfiles_usuarios')
    .select('rol, activo')
    .eq('id', sesion.user.id)
    .maybeSingle()
  if (errorSolicitante) throw errorSolicitante
  if (!solicitante?.activo || solicitante.rol !== 'admin') {
    return fallo(403, 'Solo un administrador activo puede crear usuarios')
  }

  // --- Qué solicita ----------------------------------------------------------
  const datos = validar(await req.json().catch(() => null))
  if (typeof datos === 'string') return fallo(400, datos)
  const { email, password, ...perfil } = datos

  const { data: sucursal, error: errorSucursal } = await admin
    .from('sucursales')
    .select('activa')
    .eq('id', perfil.sucursal_id)
    .maybeSingle()
  if (errorSucursal) throw errorSucursal
  if (!sucursal?.activa) return fallo(400, 'La sucursal elegida no existe o está inactiva')

  // --- Creación --------------------------------------------------------------
  const { data: creado, error: errorAuth } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (errorAuth) {
    switch (errorAuth.code) {
      case 'email_exists':
      case 'user_already_exists':
        return fallo(409, 'Ya existe un usuario con ese correo')
      case 'weak_password':
        return fallo(400, 'La contraseña es demasiado débil. Usa una más larga o menos común')
      case 'email_address_invalid':
      case 'validation_failed':
        return fallo(400, 'El correo o la contraseña no son válidos')
    }
    throw errorAuth
  }

  const id = creado.user.id
  const { error: errorPerfil } = await admin.from('perfiles_usuarios').insert({ id, ...perfil, activo: true })
  if (errorPerfil) {
    console.error('No se pudo crear el perfil; se revierte el usuario', id, errorPerfil)
    const { error: errorReversa } = await admin.auth.admin.deleteUser(id)
    if (errorReversa) {
      console.error('CUENTA HUÉRFANA: no se pudo eliminar el usuario de Auth', id, errorReversa)
      return fallo(
        500,
        'No se pudo completar el registro y el correo quedó ocupado. Elimínalo en Supabase (Authentication → Users) antes de reintentar',
      )
    }
    return fallo(500, 'No se pudo guardar el perfil del usuario. No se creó ninguna cuenta; inténtalo de nuevo')
  }

  return responder(201, { usuario: { id, nombre_completo: perfil.nombre_completo, rol: perfil.rol } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return fallo(405, 'Método no permitido')
  try {
    return await manejar(req)
  } catch (error) {
    // El detalle queda en los registros de Supabase, no en la respuesta.
    console.error('Error inesperado en crear-usuario', error)
    return fallo(500, 'Ocurrió un error en el servidor. Inténtalo de nuevo')
  }
})
