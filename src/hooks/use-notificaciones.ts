import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'

const CUANTAS = 30

/** Los avisos de quien tiene la sesión; el RLS no deja leer otros. Se revisa cada minuto con la app a la vista. */
export function useNotificaciones() {
  const { id } = usePerfil()
  return useQuery({
    queryKey: ['notificaciones', id],
    refetchInterval: 60_000,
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
