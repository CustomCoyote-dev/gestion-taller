import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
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
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { actualizarSemaforos, type PartidaPizarron, type PedidoPizarron } from '@/hooks/use-pizarron'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_ARTE, ETIQUETA_ESTADO, ETIQUETA_PIEZAS } from '@/lib/etiquetas'
import { textoONulo } from '@/lib/texto'
import type { EstadoArte, EstadoPiezas } from '@/types/database'

export function DialogoSemaforos({
  pedido,
  partida,
  onCerrar,
}: {
  pedido: PedidoPizarron
  partida: PartidaPizarron
  onCerrar: () => void
}) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  const total = partida.cantidad_total_piezas
  const [arte, setArte] = useState<EstadoArte>(partida.estado_arte)
  const [piezas, setPiezas] = useState<EstadoPiezas>(partida.estado_piezas)
  const [recibidas, setRecibidas] = useState(
    partida.estado_piezas === 'recibido_parcial' ? String(partida.cantidad_piezas_recibidas) : '',
  )
  const [notas, setNotas] = useState(partida.notas_recepcion ?? '')

  const parcial = piezas === 'recibido_parcial'
  const sinArchivo = partida.ubicaciones_partida.filter((u) => !u.disenos_boveda?.vigentes[0]?.archivo_produccion_path)

  const guardar = useMutation({
    mutationFn: () => {
      const cantidad = piezas === 'completo_en_taller' ? total : parcial ? Number(recibidas) : 0
      if (parcial && !(Number.isInteger(cantidad) && cantidad >= 1 && cantidad < total)) {
        throw new ErrorUsuario(
          total > 1
            ? `Las piezas recibidas deben ser entre 1 y ${total - 1}. Si ya llegaron todas, elige “${ETIQUETA_PIEZAS.completo_en_taller}”`
            : `Es una sola pieza: si ya llegó, elige “${ETIQUETA_PIEZAS.completo_en_taller}”`,
        )
      }
      return actualizarSemaforos(
        pedido,
        partida.id,
        {
          estado_arte: arte,
          estado_piezas: piezas,
          cantidad_piezas_recibidas: cantidad,
          notas_recepcion: textoONulo(notas),
        },
        yo.id,
      )
    },
    onSuccess: ({ estado, promovido }) => {
      toast.success(
        promovido
          ? `Arte y piezas en verde: ${pedido.folio} pasó a “${ETIQUETA_ESTADO[estado]}”`
          : `Semáforos actualizados en ${pedido.folio}`,
      )
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Semáforos de {pedido.folio} · {partida.tipo_producto}
          </DialogTitle>
          <DialogDescription>Con los dos en verde, el trabajo queda listo para producir.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            guardar.mutate()
          }}
        >
          <Campo etiqueta="Arte">
            {(a) => (
              <NativeSelect {...a} className="h-11" value={arte} onChange={(e) => setArte(e.target.value as EstadoArte)}>
                {Object.entries(ETIQUETA_ARTE).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          {arte === 'listo' && sinArchivo.length > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              El operario no tendrá archivo que descargar en: {sinArchivo.map((u) => u.ubicacion).join(', ')}. Falta una
              versión vigente con archivo.
            </p>
          )}
          <Campo etiqueta="Piezas">
            {(a) => (
              <NativeSelect {...a} className="h-11" value={piezas} onChange={(e) => setPiezas(e.target.value as EstadoPiezas)}>
                {Object.entries(ETIQUETA_PIEZAS).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta={`Piezas recibidas (de ${total})`} ayuda="Se captura cuando llegó solo una parte.">
            {(a) => (
              <Input
                {...a}
                type="number"
                inputMode="numeric"
                step={1}
                className="h-11"
                disabled={!parcial}
                value={parcial ? recibidas : piezas === 'completo_en_taller' ? total : 0}
                onChange={(e) => setRecibidas(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Notas de recepción" ayuda="Daños, manchas o faltantes. El operario las verá.">
            {(a) => <Textarea {...a} value={notas} onChange={(e) => setNotas(e.target.value)} />}
          </Campo>
          <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar semáforos'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
