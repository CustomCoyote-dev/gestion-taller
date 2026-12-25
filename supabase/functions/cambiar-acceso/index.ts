// Edge Function `cambiar-acceso`
//
// Un administrador cambia el correo o la contraseña de una cuenta. Las
// contraseñas actuales no se pueden consultar: solo reemplazar.
//   200 { ok: true }
//   4xx/5xx { error: "mensaje en español" }
import { createClient } from '@supabase/supabase-js'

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

interface Cambio {
  usuario_id: string
  email?: string
  password?: string
}

/** Devuelve los datos normalizados o el mensaje del primer problema. */
function validar(cuerpo: unknown): Cambio | string {
  if (typeof cuerpo !== 'object' || cuerpo === null) return 'La solicitud no tiene el formato esperado'
  const { usuario_id, email, password } = cuerpo as Record<string, unknown>
  if (typeof usuario_id !== 'string' || !UUID.test(usuario_id)) return 'Elige un usuario válido'
  const cambio: Cambio = { usuario_id }

  if (email !== undefined) {
    const correo = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (!CORREO.test(correo)) return 'Escribe un correo válido'
    cambio.email = correo
  }
  if (password !== undefined) {
    // La contraseña no se recorta: los espacios cuentan.
    if (typeof password !== 'string' || password.length < 8) return 'La contraseña debe tener al menos 8 caracteres'
    if (new TextEncoder().encode(password).length > 72) return 'La contraseña es demasiado larga (máximo 72 caracteres)'
    cambio.password = password
  }
  if (!cambio.email && !cambio.password) return 'No hay cambios que guardar'
  return cambio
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
    return fallo(403, 'Solo un administrador activo puede cambiar el acceso de los usuarios')
  }

  // --- Qué solicita ----------------------------------------------------------
  const datos = validar(await req.json().catch(() => null))
  if (typeof datos === 'string') return fallo(400, datos)

  const { data: perfil, error: errorPerfil } = await admin
    .from('perfiles_usuarios')
    .select('id')
    .eq('id', datos.usuario_id)
    .maybeSingle()
  if (errorPerfil) throw errorPerfil
  if (!perfil) return fallo(400, 'Ese usuario ya no existe')

  // --- Cambio ----------------------------------------------------------------
  const { error } = await admin.auth.admin.updateUserById(perfil.id, {
    // Lo confirma el administrador: no se envía ningún correo.
    ...(datos.email && { email: datos.email, email_confirm: true }),
    ...(datos.password && { password: datos.password }),
  })
  if (error) {
    switch (error.code) {
      case 'email_exists':
      case 'user_already_exists':
        return fallo(409, 'Ya existe un usuario con ese correo')
      case 'weak_password':
        return fallo(400, 'La contraseña es demasiado débil. Usa una más larga o menos común')
      case 'same_password':
        return fallo(400, 'Esa ya es su contraseña. Escribe una distinta')
      case 'email_address_invalid':
      case 'validation_failed':
        return fallo(400, 'El correo o la contraseña no son válidos')
    }
    throw error
  }
  return responder(200, { ok: true })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return fallo(405, 'Método no permitido')
  try {
    return await manejar(req)
  } catch (error) {
    // El detalle queda en los registros de Supabase, no en la respuesta.
    console.error('Error inesperado en cambiar-acceso', error)
    return fallo(500, 'Ocurrió un error en el servidor. Inténtalo de nuevo')
  }
})
