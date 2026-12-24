import { createClient } from '@supabase/supabase-js'
import { env, supabaseConfigurado } from '@/lib/env'
import type { Database } from '@/types/database'

/**
 * Cliente único de Supabase, tipado con el esquema de la Sección 3.
 *
 * Sin variables válidas se crea con una dirección inexistente para que la app
 * pueda abrir y mostrar el diagnóstico; consulta `supabaseConfigurado` antes
 * de usarlo.
 */
export const supabase = supabaseConfigurado
  ? createClient<Database>(env.url, env.anonKey)
  : createClient<Database>('https://sin-configurar.invalid', 'sin-configurar')

/** Comprueba que el proyecto responde y acepta la clave pública. */
export async function comprobarConexion(signal?: AbortSignal): Promise<true> {
  const respuesta = await fetch(new URL('/auth/v1/health', env.url), {
    headers: { apikey: env.anonKey },
    signal,
  })
  if (respuesta.status === 401 || respuesta.status === 403) {
    throw new Error('Supabase rechazó la clave. Revisa VITE_SUPABASE_ANON_KEY')
  }
  if (!respuesta.ok) throw new Error(`Supabase respondió con error ${respuesta.status}`)
  return true
}
