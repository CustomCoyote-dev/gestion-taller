import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'

export type Participante = { usuario_id: string; perfiles_usuarios: { nombre_completo: string } | null }

/** Quién trabaja o trabajó en el pedido. Se pide igual en todas las pantallas. */
export const PARTICIPANTES = 'participantes_pedido(usuario_id, perfiles_usuarios(nombre_completo))' as const

export const nombreParticipante = (p: Participante) => p.perfiles_usuarios?.nombre_completo ?? 'Usuario no disponible'

/** Entrar o salir de un pedido. Sin `usuarioId`, quien tiene la sesión. */
export function useParticipar(pedidoId: string) {
  const refrescar = useRefrescarPedido()
  return useMutation({
    mutationFn: async ({ participa, usuarioId }: { participa: boolean; usuarioId?: string; aviso: string }) => {
      const { error } = await supabase.rpc('participar_en_pedido', {
        p_pedido_id: pedidoId,
        p_participa: participa,
        ...(usuarioId && { p_usuario_id: usuarioId }),
      })
      if (error) throw error
    },
    onSuccess: (_, { aviso }) => toast.success(aviso),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedidoId),
  })
}
