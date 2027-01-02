import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { mensajeError } from '@/lib/errores'
import { prepararSonido, tocarTimbre, useSonidoEncendido } from '@/lib/sonido-avisos'
import { supabase } from '@/lib/supabase'
import type { Notificacion } from '@/types/database'

export type Aviso = Pick<Notificacion, 'id' | 'tipo' | 'titulo' | 'mensaje' | 'enlace' | 'leida_en' | 'resuelta_en' | 'creado_en'>

const CAMPOS = 'id, tipo, titulo, mensaje, enlace, leida_en, resuelta_en, creado_en'
// La base cierra sola lo resuelto: no deberían juntarse tantos.
const PENDIENTES = 200
const LEIDOS = 15

/** Los avisos sin leer de quien tiene la sesión; el RLS no deja leer otros. Se revisa cada minuto con la app a la vista; si no, solo cuando `siempre`. */
export function useNotificaciones(siempre = false) {
  const { id } = usePerfil()
  return useQuery({
    queryKey: ['notificaciones', id, 'pendientes'],
    refetchInterval: 60_000,
    refetchIntervalInBackground: siempre,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('notificaciones')
        .select(CAMPOS)
        .eq('usuario_id', id)
        .is('leida_en', null)
        .order('creado_en', { ascending: false })
        .order('id')
        .limit(PENDIENTES)
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

/** Los últimos que leyó o que se resolvieron solos. Se piden hasta que se abren. */
export function useAvisosLeidos(ver: boolean) {
  const { id } = usePerfil()
  return useQuery({
    queryKey: ['notificaciones', id, 'leidos'],
    enabled: ver,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('notificaciones')
        .select(CAMPOS)
        .eq('usuario_id', id)
        .not('leida_en', 'is', null)
        .order('leida_en', { ascending: false })
        .order('id')
        .limit(LEIDOS)
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

/** Timbre al llegar un aviso, si este equipo lo tiene encendido. Va una sola vez en la app, no en cada campana. */
export function useTimbreDeAvisos() {
  const encendido = useSonidoEncendido()
  const { data } = useNotificaciones(encendido)
  const vistos = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!data) return
    // Lo que ya estaba al abrir la app no suena.
    const nuevos = vistos.current === null ? [] : data.filter((n) => !vistos.current!.has(n.id))
    vistos.current = new Set([...(vistos.current ?? []), ...data.map((n) => n.id)])
    if (encendido && nuevos.length > 0) void tocarTimbre()
  }, [data, encendido])

  // Al recargar, el navegador vuelve a pedir un toque antes de dejar sonar.
  useEffect(() => {
    if (!encendido) return
    window.addEventListener('pointerdown', prepararSonido)
    window.addEventListener('keydown', prepararSonido)
    return () => {
      window.removeEventListener('pointerdown', prepararSonido)
      window.removeEventListener('keydown', prepararSonido)
    }
  }, [encendido])
}

/** Una, o todas las pendientes si no se dice cuál. */
export function useMarcarLeidas() {
  const { id: usuarioId } = usePerfil()
  const queryClient = useQueryClient()
  const pendientes = ['notificaciones', usuarioId, 'pendientes']
  return useMutation({
    mutationFn: async (id?: string) => {
      const cambio = supabase
        .from('notificaciones')
        .update({ leida_en: new Date().toISOString() })
        .eq('usuario_id', usuarioId)
        .is('leida_en', null)
      const { error } = await (id ? cambio.eq('id', id) : cambio)
      if (error) throw error
    },
    // Desaparecen al tocarlos. Si no se pudo guardar, la consulta de `onSettled` los regresa.
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: pendientes })
      queryClient.setQueryData<Aviso[]>(pendientes, (antes) => antes?.filter((n) => id !== undefined && n.id !== id))
    },
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notificaciones'] }),
  })
}
