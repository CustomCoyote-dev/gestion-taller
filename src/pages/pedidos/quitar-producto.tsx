import { useMutation } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { puedeCambiarProductos } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { plural } from '@/lib/texto'

/** No aparece si el taller ya empezó, ni en el único producto: ese pedido se cancela. */
export function QuitarProducto({ pedido, partida: p }: { pedido: PedidoDetalle; partida: PartidaDetalle }) {
  const { rol } = usePerfil()
  const refrescar = useRefrescarPedido()
  const [abierto, setAbierto] = useState(false)
  const quitar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('quitar_producto', { p_partida_id: p.id })
      if (error) throw error
    },
    onSuccess: () => toast.success(`Se quitó ${p.tipo_producto} de ${pedido.folio}`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })
  if (pedido.partidas_pedido.length < 2 || !puedeCambiarProductos(rol, pedido)) return null
  return (
    <>
      <Button
        variant="ghost"
        className="h-11 text-destructive"
        aria-label={`Quitar ${p.tipo_producto} del pedido`}
        disabled={quitar.isPending}
        onClick={() => setAbierto(true)}
      >
        <Trash2 aria-hidden />
        Quitar
      </Button>
      <ConfirmarAccion
        abierto={abierto}
        titulo={`¿Quitar ${p.tipo_producto} de ${pedido.folio}?`}
        descripcion={`Son ${plural(p.cantidad_total_piezas, 'pieza')}. ${p.partidas_precios ? 'El total del pedido se recalcula; los abonos no cambian. ' : ''}Queda anotado en la bitácora.`}
        textoConfirmar="Quitar producto"
        onConfirmar={() => quitar.mutate()}
        onCerrar={() => setAbierto(false)}
      />
    </>
  )
}
