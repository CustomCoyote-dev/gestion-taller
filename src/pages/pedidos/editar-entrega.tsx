import { useMutation } from '@tanstack/react-query'
import { Pencil, Store, Truck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { usePerfil } from '@/contexts/auth-context'
import { registrarEvento, useRefrescarPedido, type PedidoDetalle } from '@/hooks/use-pedidos'
import { entregaDe, filaEntrega, problemaEntrega, textoEntrega } from '@/lib/entrega'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { CamposEntrega } from '@/pages/pedidos/campos-entrega'

/** Cómo se entrega el pedido. Se puede corregir hasta que se entrega o se cancela. */
export function EntregaPedido({ pedido }: { pedido: PedidoDetalle }) {
  const [abierto, setAbierto] = useState(false)
  const cerrado = pedido.estado_general === 'entregado' || pedido.estado_general === 'cancelado'
  const Icono = pedido.pedidos_entrega?.tipo === 'envio' ? Truck : Store
  return (
    <div className="flex items-center gap-1.5 text-sm">
      <Icono className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 break-words whitespace-pre-line">{textoEntrega(pedido.pedidos_entrega)}</p>
      {!cerrado && (
        <Button variant="ghost" className="size-11 shrink-0" aria-label="Cambiar entrega" onClick={() => setAbierto(true)}>
          <Pencil aria-hidden />
        </Button>
      )}
      {abierto && <DialogoEntrega pedido={pedido} onCerrar={() => setAbierto(false)} />}
    </div>
  )
}

function DialogoEntrega({ pedido, onCerrar }: { pedido: PedidoDetalle; onCerrar: () => void }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  const [entrega, setEntrega] = useState(() => entregaDe(pedido.pedidos_entrega))

  const guardar = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const problema = problemaEntrega(entrega)
      if (problema) throw new ErrorUsuario(problema)
      const { data, error } = await supabase
        .from('pedidos_entrega')
        .upsert(filaEntrega(pedido.id, entrega))
        .select('*, sucursales(nombre, direccion)')
        .single()
      if (error) throw error
      await registrarEvento({
        pedido_id: pedido.id,
        usuario_id: yo.id,
        tipo_evento: 'edicion_produccion',
        mensaje: `Se cambió la entrega.\nAntes: ${textoEntrega(pedido.pedidos_entrega)}\nAhora: ${textoEntrega(data)}`,
      })
    },
    onSuccess: () => {
      toast.success('Entrega guardada')
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Entrega de {pedido.folio}</DialogTitle>
          <DialogDescription>El cambio queda en la bitácora.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            guardar.mutate()
          }}
        >
          <fieldset disabled={guardar.isPending} className="min-w-0 space-y-4">
            <CamposEntrega
              valor={entrega}
              cliente={pedido.clientes}
              sucursalSugerida={pedido.sucursal_origen_id}
              onCambiar={(cambios) => setEntrega((actual) => ({ ...actual, ...cambios }))}
            />
          </fieldset>
          <MensajeError mensaje={guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-12" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar entrega'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
