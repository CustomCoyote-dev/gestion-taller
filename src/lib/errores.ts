import { FunctionsHttpError, isAuthError } from '@supabase/supabase-js'

/** Error cuyo mensaje ya está escrito para mostrarse al usuario. */
export class ErrorUsuario extends Error {}

const SIN_CONEXION = 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo'

function esErrorDeRed(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const { name = '', message = '' } = error as { name?: string; message?: string }
  return (
    name === 'AuthRetryableFetchError' ||
    name === 'FunctionsFetchError' ||
    /failed to fetch|networkerror|load failed/i.test(message)
  )
}

export function mensajeErrorLogin(error: unknown): string {
  if (esErrorDeRed(error)) return SIN_CONEXION
  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'Correo o contraseña incorrectos'
      case 'email_not_confirmed':
        return 'Esta cuenta aún no está confirmada. Pide ayuda a un administrador'
      case 'user_banned':
        return 'Esta cuenta está bloqueada. Pide ayuda a un administrador'
      case 'over_request_rate_limit':
        return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo'
    }
  }
  return 'No se pudo iniciar sesión. Inténtalo de nuevo'
}

/** Mensaje en español para errores de consultas y cambios en la base. */
export function mensajeError(error: unknown): string {
  if (error instanceof ErrorUsuario) return error.message
  if (esErrorDeRed(error)) return SIN_CONEXION
  // Storage: el código HTTP llega como texto en `statusCode`.
  if (typeof error === 'object' && error !== null && 'statusCode' in error) {
    switch (error.statusCode) {
      case '403':
        return 'No tienes permiso para usar este archivo'
      case '404':
        return 'El archivo ya no existe'
      case '413':
        return 'El archivo pesa demasiado. El máximo es 50 MB'
      case '415':
        return 'El servidor no acepta este tipo de archivo'
    }
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    if (error.code === '42501') return 'No tienes permiso para hacer este cambio'
    // P0001: RAISE EXCEPTION de nuestras funciones SQL, ya redactado en español.
    if (error.code === 'P0001' && 'message' in error) return String(error.message)
    // PGRST116: el UPDATE no afectó filas (RLS lo impidió o ya no existe).
    if (error.code === 'PGRST116') return 'No se guardó el cambio: el registro no existe o no tienes permiso'
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo'
}

/** Las Edge Functions responden `{ error: "mensaje en español" }`. */
export async function mensajeErrorFuncion(error: unknown, funcion = 'crear-usuario'): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const cuerpo: unknown = await (error.context as Response).json()
      if (typeof cuerpo === 'object' && cuerpo !== null && 'error' in cuerpo && typeof cuerpo.error === 'string') {
        return cuerpo.error
      }
    } catch {
      // Respuesta sin JSON: se usa el mensaje genérico.
    }
    if ((error.context as Response).status === 404) {
      return `La función "${funcion}" todavía no está desplegada en Supabase`
    }
  }
  return mensajeError(error)
}
