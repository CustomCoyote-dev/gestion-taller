import { Campo } from '@/components/campo'
import { Riel } from '@/components/riel'
import { Textarea } from '@/components/ui/textarea'
import { ZonaError } from '@/components/zona-error'
import { CAMPO, piezasConOrigen, type PartidaBorrador } from '@/lib/pedidos'
import type { EstadoPiezas, OrigenMercancia } from '@/types/database'

type Llegada = 'todas' | 'parte' | 'no'

const LLEGADAS: { valor: Llegada; texto: string }[] = [
  { valor: 'todas', texto: 'Sí, todas' },
  { valor: 'parte', texto: 'Una parte' },
  { valor: 'no', texto: 'Todavía no' },
]

const ORIGENES: { valor: OrigenMercancia; texto: string }[] = [
  { valor: 'inventario_propio', texto: 'El taller' },
  { valor: 'compra_proveedor', texto: 'Proveedor' },
  { valor: 'trae_cliente', texto: 'El cliente' },
]

const llegadaDe = (estado: EstadoPiezas | null): Llegada | null =>
  estado === null ? null : estado === 'completo_en_taller' ? 'todas' : estado === 'recibido_parcial' ? 'parte' : 'no'

const ESTADO: Record<Llegada, EstadoPiezas> = { todas: 'completo_en_taller', parte: 'recibido_parcial', no: 'por_pedir' }

/** Nada viene elegido: si se supusiera que ya están, el taller recibiría pedidos sin mercancía. */
export function PreguntaPiezas({
  partida: p,
  onCambiar,
}: {
  partida: PartidaBorrador
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
}) {
  const llegada = llegadaDe(p.estadoPiezas)
  return (
    <ZonaError campo={CAMPO.piezas(p.id)}>
      <div className="space-y-3 rounded-lg bg-fondo p-3">
        <div className="space-y-2">
          <p className="text-sm font-medium">¿Ya están las piezas en el taller?</p>
          <Riel
            etiqueta="¿Ya están las piezas en el taller?"
            className="sm:max-w-md"
            opciones={LLEGADAS}
            elegida={llegada}
            onElegir={(valor) => valor !== llegada && onCambiar({ estadoPiezas: piezasConOrigen(ESTADO[valor], p.origen) })}
          />
        </div>
        {llegada && (
          <div className="space-y-2">
            <p className="text-sm font-medium">¿Quién las pone?</p>
            <Riel
              etiqueta="¿Quién las pone?"
              className="sm:max-w-md"
              opciones={ORIGENES}
              elegida={p.origen}
              onElegir={(origen) => onCambiar({ origen, estadoPiezas: piezasConOrigen(p.estadoPiezas, origen) })}
            />
          </div>
        )}
        {llegada === 'no' && p.origen && p.origen !== 'trae_cliente' && (
          <div className="space-y-2">
            <p className="text-sm font-medium">¿Ya se pidieron?</p>
            <Riel
              etiqueta="¿Ya se pidieron?"
              className="sm:max-w-md"
              opciones={[
                { valor: 'por_pedir', texto: 'Falta pedirlas' },
                { valor: 'pedido_en_camino', texto: 'Vienen en camino' },
              ]}
              elegida={p.estadoPiezas}
              onElegir={(estadoPiezas) => onCambiar({ estadoPiezas })}
            />
          </div>
        )}
        {llegada === 'parte' && (
          <Campo
            etiqueta="¿Qué falta por llegar? (opcional)"
            ayuda="Captura el pedido completo. Si la prenda que falta lleva nombre, márcala en la lista de nombres de más abajo."
          >
            {(a) => (
              <Textarea
                {...a}
                placeholder="Ej. 1 playera talla S"
                value={p.faltante}
                onChange={(e) => onCambiar({ faltante: e.target.value })}
              />
            )}
          </Campo>
        )}
      </div>
    </ZonaError>
  )
}
