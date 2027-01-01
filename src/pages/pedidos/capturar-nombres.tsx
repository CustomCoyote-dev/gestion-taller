import { ListPlus } from 'lucide-react'
import { useState } from 'react'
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
import { edicionDe, especificacionDe, useEditarPartida, type EdicionPartida } from '@/hooks/use-editar-partida'
import type { PartidaDetalle, PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { filaSiguiente, gruposDe, problemaNombres } from '@/lib/nombres'
import { matrizDe, ubicacionesSugeridas, ubicacionNombres } from '@/lib/pedidos'
import { EditorNombres } from '@/pages/pedidos/editor-nombres'

type Props = { pedido: PedidoDetalle; partida: PartidaDetalle }

/** El cliente ya mandó la lista: se captura sin abrir todo el producto. */
export function CapturarNombres(props: Props) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <Button className="h-11" aria-label={`Capturar nombres: ${props.partida.tipo_producto}`} onClick={() => setAbierto(true)}>
        <ListPlus aria-hidden />
        Capturar nombres
      </Button>
      {abierto && <DialogoNombres {...props} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

function DialogoNombres({ pedido, partida, onCerrar }: Props & { onCerrar: () => void }) {
  const guardar = useEditarPartida(pedido, partida.id)
  // Se fija al abrir: si otra persona edita mientras tanto, la base lo detecta.
  const [original] = useState(partida)
  const [edicion, setEdicion] = useState((): EdicionPartida => {
    const e = edicionDe(partida)
    return { ...e, listaPendiente: false, nombres: e.nombres.length > 0 ? e.nombres : [filaSiguiente(gruposDe(matrizDe(e)), [])] }
  })
  const [error, setError] = useState<string | null>(null)
  const grupos = gruposDe(matrizDe(edicion))
  const piezas = original.cantidad_total_piezas

  function enviar() {
    const problema = problemaNombres(edicion, grupos, piezas)
    setError(problema && problema[0].toUpperCase() + problema.slice(1))
    if (problema) return
    guardar.mutate(
      {
        antes: especificacionDe(original),
        nombresAntes: original.lista_personalizacion,
        marcaAntes: original.marca,
        modeloAntes: original.modelo,
        esperadosAntes: original.nombres_esperados,
        piezasAntes: piezas,
        edicion,
        solicitudes: [],
      },
      { onSuccess: onCerrar },
    )
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent
        className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto"
        // Un toque fuera no debe borrar lo capturado.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            Nombres de {original.tipo_producto} · {pedido.folio}
          </DialogTitle>
          <DialogDescription>Al guardar, la lista queda completa. Las piezas que sobren van sin nombre.</DialogDescription>
        </DialogHeader>
        {/* Sin formulario: un Enter después de un nombre guardaría la lista a medias. */}
        <fieldset disabled={guardar.isPending} className="min-w-0">
          <EditorNombres
            filas={edicion.nombres}
            grupos={grupos}
            piezas={piezas}
            parcial={original.estado_piezas === 'recibido_parcial'}
            pegado={edicion.nombresPegados}
            ubicacion={ubicacionNombres(edicion.ubicaciones)?.ubicacion ?? ''}
            sugeridas={ubicacionesSugeridas(original.tipo_producto, original.servicio)}
            onCambiar={({ filas, pegado }) => {
              setError(null)
              setEdicion((e) => ({ ...e, nombres: filas ?? e.nombres, nombresPegados: pegado ?? e.nombresPegados }))
            }}
          />
        </fieldset>
        <MensajeError mensaje={error ?? (guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null)} />
        <DialogFooter>
          <Button variant="outline" className="h-12" disabled={guardar.isPending} onClick={onCerrar}>
            Cancelar
          </Button>
          <Button className="h-12" disabled={guardar.isPending} onClick={enviar}>
            {guardar.isPending ? 'Guardando…' : 'Guardar nombres'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
