import { Casilla } from '@/components/casilla'
import { filaNombre, gruposDe, type NombresBorrador } from '@/lib/nombres'
import { matrizDe, totalPiezas, type CantidadesBorrador } from '@/lib/pedidos'
import { EditorNombres } from '@/pages/pedidos/editor-nombres'

/** Va debajo de las cantidades: cada nombre elige su talla entre las capturadas. */
export function SeccionNombres({
  valor: p,
  onCambiar,
}: {
  valor: CantidadesBorrador & NombresBorrador
  onCambiar: (cambios: Partial<NombresBorrador>) => void
}) {
  return (
    <div className="space-y-3">
      <Casilla
        etiqueta="Algunas prendas llevan nombre"
        marcada={p.conNombres}
        onCambiar={(conNombres) => onCambiar({ conNombres, nombres: p.nombres.length > 0 ? p.nombres : [filaNombre()] })}
      />
      {p.conNombres && (
        <EditorNombres
          filas={p.nombres}
          grupos={gruposDe(matrizDe(p))}
          piezas={totalPiezas(p)}
          pegado={p.nombresPegados}
          onCambiar={({ filas = p.nombres, pegado = p.nombresPegados }) => onCambiar({ nombres: filas, nombresPegados: pegado })}
        />
      )}
    </div>
  )
}
