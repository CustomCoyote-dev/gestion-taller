import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { enTaller } from '@/lib/cola'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { SelectorRevision } from '@/pages/pedidos/selector-revision'
import type { Revision } from '@/types/database'

/** Solo admin: pide, cambia o quita la primera pieza o la muestra. Se guarda al elegir. */
export function PedirRevision({ pedido, partida: p }: { pedido: PedidoDetalle; partida: PartidaDetalle }) {
  const refrescar = useRefrescarPedido()
  const pedir = useMutation({
    mutationFn: async (revision: Revision | null) => {
      const { error } = await supabase.rpc('pedir_revision', { p_partida_id: p.id, p_revision: revision })
      if (error) throw error
      await refrescar(pedido.id)
    },
    onSuccess: (_, revision) =>
      toast.success(
        !revision ? 'Ya no hace falta revisar una pieza' : enTaller(pedido) ? 'Se avisó a Taller' : 'Guardado. Taller lo verá al empezar',
      ),
    onError: (error) => {
      toast.error(mensajeError(error))
      void refrescar(pedido.id)
    },
  })
  return (
    <SelectorRevision
      valor={pedir.isPending ? pedir.variables : p.revision}
      deshabilitado={pedir.isPending}
      onCambiar={(revision) => pedir.mutate(revision)}
    />
  )
}
