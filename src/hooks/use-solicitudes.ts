import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { supabase } from '@/lib/supabase'
import type { SolicitudCambio } from '@/types/database'

export type SolicitudConAutores = SolicitudCambio & {
  solicitante: { nombre_completo: string } | null
  revisor: { nombre_completo: string } | null
}

/** Para incluirla en otras consultas de pedidos. */
export const SOLICITUD =
  `*, solicitante:perfiles_usuarios!solicitudes_cambio_solicitado_por_fkey(nombre_completo),
   revisor:perfiles_usuarios!solicitudes_cambio_revisado_por_fkey(nombre_completo)` as const

export function useSolicitudes(pedidoId: string) {
  return useQuery({
    queryKey: ['solicitudes', pedidoId],
    refetchInterval: 30_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('solicitudes_cambio')
        .select(SOLICITUD)
        .eq('pedido_id', pedidoId)
        .order('creado_en', { ascending: false })
        .abortSignal(signal)
        .overrideTypes<SolicitudConAutores[], { merge: false }>()
      if (error) throw error
      return data
    },
  })
}

export function useSolicitarCambio(pedidoId: string) {
  const refrescar = useRefrescarPedido()
  return useMutation({
    mutationFn: async (descripcion: string) => {
      const { error } = await supabase.rpc('solicitar_cambio', { p_pedido_id: pedidoId, p_descripcion: descripcion })
      if (error) throw error
    },
    onSuccess: () => toast.success('Solicitud enviada. El pedido aparece como MODIFICADO en el taller'),
    onSettled: () => refrescar(pedidoId),
  })
}

export function useResolverSolicitud(pedidoId: string) {
  const refrescar = useRefrescarPedido()
  return useMutation({
    mutationFn: async ({ id, aceptar, motivo }: { id: string; aceptar: boolean; motivo: string }) => {
      const { data, error } = await supabase.rpc('resolver_solicitud_cambio', {
        p_solicitud_id: id,
        p_aceptar: aceptar,
        p_motivo: motivo,
      })
      if (error) throw error
      return data
    },
    onSuccess: (version, { aceptar }) =>
      toast.success(
        aceptar
          ? `Cambio aceptado (orden v${version}). Captúralo con “Editar” en el producto e imprime de nuevo la Hoja de Producción`
          : 'Se rechazó el cambio. Tienda verá el motivo en el pedido',
        { duration: 8000 },
      ),
    onSettled: () => refrescar(pedidoId),
  })
}
