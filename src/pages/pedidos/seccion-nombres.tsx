import { Casilla } from '@/components/casilla'
import { filaSiguiente, gruposDe, type NombresBorrador } from '@/lib/nombres'
import { matrizDe, totalPiezas, type CantidadesBorrador } from '@/lib/pedidos'
import { EditorNombres } from '@/pages/pedidos/editor-nombres'

/** Va debajo de las cantidades: cada nombre elige su talla entre las capturadas. */
export function SeccionNombres({
  valor: p,
  parcial,
  onCambiar,
}: {
  valor: CantidadesBorrador & NombresBorrador
  /** Faltan piezas por llegar: cada nombre se puede marcar. */
  parcial: boolean
  onCambiar: (cambios: Partial<NombresBorrador>) => void
}) {
  const grupos = gruposDe(matrizDe(p))
  const piezas = totalPiezas(p)
  if (piezas === 0) {
    return <p className="text-sm text-muted-foreground">Si alguna prenda lleva nombre, captura primero las cantidades.</p>
  }
  return (
    <div className="space-y-3">
      <Casilla
        etiqueta="Algunas prendas llevan nombre"
        marcada={p.conNombres}
        onCambiar={(conNombres) => onCambiar({ conNombres, nombres: p.nombres.length > 0 ? p.nombres : [filaSiguiente(grupos, [])] })}
      />
      {p.conNombres && (
        <EditorNombres
          filas={p.nombres}
          grupos={grupos}
          piezas={piezas}
          parcial={parcial}
          pegado={p.nombresPegados}
          onCambiar={({ filas = p.nombres, pegado = p.nombresPegados }) => onCambiar({ nombres: filas, nombresPegados: pegado })}
        />
      )}
    </div>
  )
}
