import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { Casilla } from '@/components/casilla'
import { filasUsadas, gruposDe, type NombresBorrador } from '@/lib/nombres'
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
  onCambiar,
}: {
  valor: CantidadesBorrador & NombresBorrador
  tipo: string
  servicio: Servicio
  /** Dónde van todos, salvo los que digan otra cosa. */
  ubicacion: string
  /** Faltan piezas por llegar: cada nombre se puede marcar. */
  parcial: boolean
  onCambiar: (cambios: Partial<NombresBorrador>) => void
}) {
  const piezas = totalPiezas(p)
  if (piezas === 0) return <p className="text-sm text-muted-foreground">Captura primero las cantidades del producto.</p>
  const faltan = Number(p.nombresEsperados) - filasUsadas(p.nombres).length
  return (
    <div className="space-y-3">
      <Casilla
        etiqueta="El cliente manda la lista después"
        marcada={p.listaPendiente}
        onCambiar={(listaPendiente) => onCambiar({ listaPendiente })}
      />
      {p.listaPendiente && (
        <Campo
          etiqueta="¿Cuántas piezas llevarán nombre?"
          ayuda={
            faltan > 0
              ? `Quedará pendiente: ${faltan === 1 ? 'falta 1 nombre' : `faltan ${faltan} nombres`}. Si ya tienes algunos, escríbelos abajo.`
              : `De ${plural(piezas, 'pieza')} en total.`
          }
        >
          {(a) => (
            <CampoNumero
              {...a}
              entero
              className="sm:max-w-48"
              value={p.nombresEsperados}
              onValor={(nombresEsperados) => onCambiar({ nombresEsperados })}
            />
          )}
        </Campo>
      )}
      <EditorNombres
        filas={p.nombres}
        grupos={gruposDe(matrizDe(p))}
        piezas={piezas}
        parcial={parcial}
        pegado={p.nombresPegados}
        ubicacion={ubicacion}
        sugeridas={ubicacionesSugeridas(tipo, servicio)}
        onCambiar={({ filas = p.nombres, pegado = p.nombresPegados }) => onCambiar({ nombres: filas, nombresPegados: pegado })}
      />
    </div>
  )
}
