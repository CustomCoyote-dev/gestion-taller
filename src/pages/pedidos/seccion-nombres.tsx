import { Casilla } from '@/components/casilla'
import { filaSiguiente, gruposDe, type NombresBorrador } from '@/lib/nombres'
import { matrizDe, totalPiezas, ubicacionesSugeridas, type CantidadesBorrador } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { EditorNombres } from '@/pages/pedidos/editor-nombres'
import type { Servicio } from '@/types/database'

/** La lista, dentro de la ubicación donde van. Cada nombre elige su talla o color entre los capturados. */
export function SeccionNombres({
  valor: p,
  tipo,
  servicio,
  ubicacion,
  parcial,
  guardados = 0,
  onCambiar,
}: {
  valor: CantidadesBorrador & NombresBorrador
  tipo: string
  servicio: Servicio
  /** Dónde van todos, salvo los que digan otra cosa. */
  ubicacion: string
  /** Faltan piezas por llegar: cada nombre se puede marcar. */
  parcial: boolean
  /** Nombres que el pedido ya tenía: con la lista pendiente no se borran. */
  guardados?: number
  onCambiar: (cambios: Partial<NombresBorrador>) => void
}) {
  const piezas = totalPiezas(p)
  if (piezas === 0) return <p className="text-sm text-muted-foreground">Captura primero las cantidades del producto.</p>
  const grupos = gruposDe(matrizDe(p))
  return (
    <div className="space-y-3">
      <Casilla
        etiqueta="El cliente manda la lista después"
        marcada={p.listaPendiente}
        onCambiar={(listaPendiente) =>
          onCambiar({
            listaPendiente,
            // Al desmarcarla, el primer renglón ya aparece listo para escribir.
            ...(!listaPendiente && p.nombres.length === 0 && { nombres: [filaSiguiente(grupos, [])] }),
          })
        }
      />
      {p.listaPendiente ? (
        <p className="text-sm text-muted-foreground">
          Quedará pendiente en Por completar. Podrás capturar los nombres desde el pedido cuando el cliente los envíe.
          {guardados > 0 && ` Se ${guardados === 1 ? 'conserva' : 'conservan'} ${plural(guardados, 'nombre')} ya en el pedido.`}
        </p>
      ) : (
        <EditorNombres
          filas={p.nombres}
          grupos={grupos}
          piezas={piezas}
          parcial={parcial}
          pegado={p.nombresPegados}
          ubicacion={ubicacion}
          sugeridas={ubicacionesSugeridas(tipo, servicio)}
          onCambiar={({ filas = p.nombres, pegado = p.nombresPegados }) => onCambiar({ nombres: filas, nombresPegados: pegado })}
        />
      )}
    </div>
  )
}
