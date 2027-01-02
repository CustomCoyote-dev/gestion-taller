import { useMutation } from '@tanstack/react-query'
import { HandCoins, MessageCircle, PackageCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { DialogoWhatsApp } from '@/components/dialogo-whatsapp'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePerfil } from '@/contexts/auth-context'
import { leerConfiguracion } from '@/hooks/use-configuracion'
import { entregarPedido, useRefrescarPedido, type PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { puedeCobrar } from '@/lib/pedidos'
import { pesos } from '@/lib/texto'
import { abrirWhatsApp } from '@/pages/documentos/compartir'
import { mensajeListo } from '@/pages/documentos/mensaje-cliente'
import { DialogoAbono } from '@/pages/pedidos/bloque-financiero'

/** Con el pedido listo: avisar al cliente y entregarlo. */
export function EntregaCliente({ pedido }: { pedido: PedidoDetalle }) {
  const cobra = puedeCobrar(usePerfil().rol)
  const refrescar = useRefrescarPedido()
  const [dialogo, setDialogo] = useState<'entregar' | 'cobrar' | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const saldo = Math.max(pedido.pedidos_financiero?.saldo_pendiente ?? 0, 0)

  const entregar = useMutation({
    mutationFn: () => entregarPedido(pedido.id),
    onSuccess: () => {
      toast.success(`Se entregó ${pedido.folio}`)
      setDialogo(null)
    },
    onSettled: () => refrescar(pedido.id),
  })
  const preparar = useMutation({
    networkMode: 'always',
    mutationFn: async () => mensajeListo(pedido, await leerConfiguracion()),
    onSuccess: setMensaje,
    onError: (error) => toast.error(mensajeError(error)),
  })
  const cerrar = () => {
    setDialogo(null)
    entregar.reset()
  }

  return (
    <>
      {cobra && (
        <Button
          variant="outline"
          className="h-12 bg-card"
          disabled={preparar.isPending}
          onClick={() => preparar.mutate()}
        >
          <MessageCircle aria-hidden />
          Avisar por WhatsApp
        </Button>
      )}
      <Button className="h-12" disabled={pedido.tiene_cambios_pendientes} onClick={() => setDialogo('entregar')}>
        <PackageCheck aria-hidden />
        Marcar entregado
      </Button>

      {mensaje !== null && (
        <DialogoWhatsApp
          mensaje={mensaje}
          onAbrir={(texto) => {
            abrirWhatsApp(pedido.clientes?.telefono ?? null, texto)
            setMensaje(null)
          }}
          onCerrar={() => setMensaje(null)}
        />
      )}
      {dialogo === 'cobrar' && (
        <DialogoAbono
          pedido={pedido}
          montoInicial={saldo}
          onCerrar={() => setDialogo('entregar')}
          onRegistrado={() => setDialogo('entregar')}
        />
      )}
      <Dialog open={dialogo === 'entregar'} onOpenChange={(abierto) => !abierto && !entregar.isPending && cerrar()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿El cliente ya recibió {pedido.folio}?</DialogTitle>
            <DialogDescription>Al entregarlo, el pedido se cierra y pasa al historial.</DialogDescription>
          </DialogHeader>
          {saldo > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 font-medium text-amber-900">
              Falta cobrar {pesos(saldo)}.{!cobra && ' Avisa a Tienda antes de entregarlo.'}
            </p>
          )}
          <MensajeError mensaje={entregar.error && mensajeError(entregar.error)} />
          <div className="grid gap-3">
            {saldo > 0 && cobra && (
              <Button className="h-12" disabled={entregar.isPending} onClick={() => setDialogo('cobrar')}>
                <HandCoins aria-hidden />
                Cobrar saldo
              </Button>
            )}
            <Button
              className="h-12"
              variant={saldo > 0 ? 'outline' : 'default'}
              disabled={entregar.isPending}
              onClick={() => entregar.mutate()}
            >
              {entregar.isPending ? 'Guardando…' : saldo > 0 ? 'Entregar con saldo pendiente' : 'Sí, entregar'}
            </Button>
            <Button variant="outline" className="h-12" disabled={entregar.isPending} onClick={cerrar}>
              Todavía no
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
