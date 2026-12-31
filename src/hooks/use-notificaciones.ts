import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { mensajeError } from '@/lib/errores'
import { prepararSonido, tocarTimbre, useSonidoEncendido } from '@/lib/sonido-avisos'
import { supabase } from '@/lib/supabase'

const CUANTAS = 30

/** Los avisos de quien tiene la sesión; el RLS no deja leer otros. Se revisa cada minuto con la app a la vista; si no, solo cuando `siempre`. */
export function useNotificaciones(siempre = false) {
  const { id } = usePerfil()
  return useQuery({
    queryKey: ['notificaciones', id],
    refetchInterval: 60_000,
    refetchIntervalInBackground: siempre,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('notificaciones')
        .select('id, tipo, titulo, mensaje, enlace, leida_en, creado_en')
        .eq('usuario_id', id)
        .order('creado_en', { ascending: false })
        .order('id')
        .limit(CUANTAS)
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
    const nuevos = vistos.current === null ? [] : data.filter((n) => !n.leida_en && !vistos.current!.has(n.id))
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
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notificaciones'] }),
  })
}
