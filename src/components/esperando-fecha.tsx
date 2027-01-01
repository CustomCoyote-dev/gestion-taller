import { useMutation } from '@tanstack/react-query'
import { CalendarClock, CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { CampoFechaCarga } from '@/components/campo-fecha-carga'
import { InsigniaUrgente } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { useEsperandoFecha, type PedidoEsperandoFecha } from '@/hooks/use-taller'
import { nombreDia } from '@/lib/agenda'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { fechaCompromisoIso, hoy, textoProducto } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'

/** Para que no empujen el tablero. */
const A_LA_VISTA = 3

/** Pedidos completos a los que solo les falta la fecha. Taller los agenda aquí; el aviso de la campana abre uno con `?fecha=`. */
export function EsperandoFecha({ franja = true }: { /** `false`: solo atiende el enlace del aviso. */ franja?: boolean }) {
  const [parametros, setParametros] = useSearchParams()
  const elegidoId = parametros.get('fecha')
  const espera = useEsperandoFecha(franja || elegidoId !== null)
  const [todos, setTodos] = useState(false)
  const pedidos = espera.data ?? []

  function elegir(id: string | null) {
    const p = new URLSearchParams(parametros)
    if (id) p.set('fecha', id)
    else p.delete('fecha')
    setParametros(p, { replace: true, preventScrollReset: true })
  }

  const elegido = pedidos.find((p) => p.id === elegidoId)
  return (
    <>
      {franja && espera.isError && !espera.data && (
        <ListaError error={espera.error} reintentar={() => void espera.refetch()} />
      )}
      {franja && pedidos.length > 0 && (
        <section aria-label="Esperando fecha" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CalendarClock className="size-5 shrink-0" aria-hidden />
            Esperando fecha ({pedidos.length})
          </h2>
          <p className="text-sm">Ya están completos. Con la fecha de entrega pasan a “Por empezar”.</p>
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(todos ? pedidos : pedidos.slice(0, A_LA_VISTA)).map((p) => (
              <li key={p.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
                    {p.folio}
                    <InsigniaUrgente pedido={p} />
                  </p>
                  <Productos pedido={p} />
                </div>
                <Button className="h-11" aria-label={`Fijar fecha de ${p.folio}`} onClick={() => elegir(p.id)}>
                  <CalendarPlus aria-hidden />
                  Fijar fecha
                </Button>
              </li>
            ))}
          </ul>
          {!todos && pedidos.length > A_LA_VISTA && (
            <Button variant="outline" className="h-11 w-full bg-card" onClick={() => setTodos(true)}>
              Ver los {pedidos.length}
            </Button>
          )}
        </section>
      )}
      {elegidoId !== null &&
        (elegido ? (
          <DialogoFecha key={elegido.id} pedido={elegido} onCerrar={() => elegir(null)} />
        ) : (
          <Dialog open onOpenChange={() => elegir(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Fecha de entrega</DialogTitle>
                <DialogDescription>
                  {espera.isFetching ? 'Buscando el pedido…' : 'Este pedido ya no está esperando fecha.'}
                </DialogDescription>
              </DialogHeader>
              {espera.isFetching ? (
                <ListaCargando />
              ) : (
                espera.isError && <ListaError error={espera.error} reintentar={() => void espera.refetch()} />
              )}
            </DialogContent>
          </Dialog>
        ))}
    </>
  )
}

function Productos({ pedido }: { pedido: PedidoEsperandoFecha }) {
  return (
    <ul className="text-sm break-words">
      {pedido.productos.map((x, i) => (
        <li key={i}>{textoProducto(x)}</li>
      ))}
    </ul>
  )
}

function DialogoFecha({ pedido, onCerrar }: { pedido: PedidoEsperandoFecha; onCerrar: () => void }) {
  const refrescar = useRefrescarPedido()
  const [dia, setDia] = useState('')

  const fijar = useMutation({
    mutationFn: async () => {
      if (!dia) throw new ErrorUsuario('Elige la fecha de entrega')
      if (dia < hoy()) throw new ErrorUsuario('La fecha de entrega ya pasó. Elige hoy o una fecha posterior')
      const { error } = await supabase.rpc('fijar_fecha_taller', { p_pedido_id: pedido.id, p_fecha: fechaCompromisoIso(dia) })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(`${pedido.folio} pasó a “Por empezar”. Se avisó a tienda`)
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !fijar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fecha de entrega de {pedido.folio}</DialogTitle>
          <DialogDescription>Se le avisa a tienda para que le diga al cliente.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            fijar.mutate()
          }}
        >
          <Productos pedido={pedido} />
          <CampoFechaCarga valor={dia} onCambiar={setDia} />
          <MensajeError mensaje={fijar.error && !fijar.isPending ? mensajeError(fijar.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={fijar.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-auto min-h-12 whitespace-normal" disabled={fijar.isPending || !dia}>
              {fijar.isPending ? 'Guardando…' : dia ? `Fijar: ${nombreDia(dia)}` : 'Elige un día'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
