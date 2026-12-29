import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { borrarBorrador } from '@/lib/borrador-guardado'
import { supabase } from '@/lib/supabase'
import type { PerfilUsuario } from '@/types/database'

/**
 * `error` es distinto de `sin_perfil_o_inactivo`: significa que no se pudo
 * consultar el perfil (por ejemplo, sin internet), no que la cuenta esté mal.
 */
export type EstadoAuth =
  | { estado: 'cargando' | 'sin_sesion' | 'sin_perfil_o_inactivo'; perfil: null }
  | { estado: 'error'; perfil: null; reintentar: () => void }
  | { estado: 'autenticado'; perfil: PerfilUsuario }

type ContextoAuth = EstadoAuth & {
  /** La sesión terminó con “Cerrar sesión”, no por vencimiento. */
  salioPorBoton: boolean
  iniciarSesion: (correo: string, contrasena: string) => Promise<void>
  cerrarSesion: () => Promise<void>
}

const AuthContext = createContext<ContextoAuth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  // undefined = todavía no se sabe si hay sesión guardada.
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined)
  const [salioPorBoton, setSalioPorBoton] = useState(false)

  useEffect(() => {
    let vigente = true
    void supabase.auth.getSession().then(({ data }) => {
      if (vigente) setSesion((actual) => (actual === undefined ? data.session : actual))
    })
    // Dentro de este callback no se debe llamar a supabase: puede bloquearse.
    const { data } = supabase.auth.onAuthStateChange((evento, nueva) => {
      // Equipos compartidos: el siguiente usuario no debe heredar datos ni pedidos a medias.
      if (evento === 'SIGNED_OUT') {
        queryClient.clear()
        borrarBorrador()
      }
      setSesion(nueva)
    })
    return () => {
      vigente = false
      data.subscription.unsubscribe()
    }
  }, [queryClient])

  const usuarioId = sesion?.user.id

  const { data: perfil, isError, refetch } = useQuery({
    queryKey: ['perfil', usuarioId],
    enabled: usuarioId !== undefined,
    // Sin internet falla y ofrece reintentar, en vez de quedarse cargando.
    networkMode: 'always',
    retry: 1,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('perfiles_usuarios')
        .select('*')
        .eq('id', usuarioId!)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })

  const estado = useMemo<EstadoAuth>(() => {
    if (sesion === undefined) return { estado: 'cargando', perfil: null }
    if (sesion === null) return { estado: 'sin_sesion', perfil: null }
    if (perfil === undefined) {
      return isError
        ? { estado: 'error', perfil: null, reintentar: () => void refetch() }
        : { estado: 'cargando', perfil: null }
    }
    if (!perfil?.activo) return { estado: 'sin_perfil_o_inactivo', perfil: null }
    return { estado: 'autenticado', perfil }
  }, [sesion, perfil, isError, refetch])

  const iniciarSesion = useCallback(async (correo: string, contrasena: string) => {
    setSalioPorBoton(false)
    const { error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena })
    if (error) throw error
  }, [])

  const cerrarSesion = useCallback(async () => {
    // 'local': cierra solo este dispositivo, no los demás del mismo usuario.
    setSalioPorBoton(true)
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      setSalioPorBoton(false)
      throw error
    }
  }, [])

  const valor = useMemo(
    () => ({ ...estado, salioPorBoton, iniciarSesion, cerrarSesion }),
    [estado, salioPorBoton, iniciarSesion, cerrarSesion],
  )

  return <AuthContext value={valor}>{children}</AuthContext>
}

export function useAuth(): ContextoAuth {
  const contexto = useContext(AuthContext)
  if (!contexto) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return contexto
}

/** Perfil del usuario. Solo para componentes dentro de `RutaProtegida`. */
export function usePerfil(): PerfilUsuario {
  const { perfil } = useAuth()
  if (!perfil) throw new Error('usePerfil debe usarse dentro de <RutaProtegida>')
  return perfil
}
