import { useState } from 'react'
import { GaleriaDisenos } from '@/components/galeria-disenos'
import { Button } from '@/components/ui/button'
import type { DisenoConDetalle } from '@/hooks/use-disenos'

/** Los que se pueden usar en un pedido: los de su cliente y los propios del taller. */
export const sirveParaPedido = (d: DisenoConDetalle, clienteId: string | undefined) =>
  d.cliente_id === clienteId || d.clientes.es_taller

/** Para elegir uno, o varios. Los del taller van aparte: no se confunden con los del cliente. */
export function DisenosParaPedido({
  disenos,
  clienteId,
  elegido,
  deshabilitada,
  detalle,
  onElegir,
}: {
  /** Ya filtrados con `sirveParaPedido`. */
  disenos: DisenoConDetalle[]
  clienteId: string | undefined
  elegido: string | readonly string[]
  deshabilitada?: boolean
  detalle?: (d: DisenoConDetalle) => string
  onElegir: (id: string) => void
}) {
  const grupos = [
    { texto: 'Del cliente', disenos: disenos.filter((d) => d.cliente_id === clienteId) },
    { texto: 'Del taller', disenos: disenos.filter((d) => d.cliente_id !== clienteId) },
  ].filter((g) => g.disenos.length > 0)
  const [elegidoGrupo, setElegidoGrupo] = useState<string | null>(null)
  // De entrada, donde está el que ya tiene.
  const grupo =
    grupos.find((g) => g.texto === elegidoGrupo) ?? grupos.find((g) => g.disenos.some((d) => (typeof elegido === 'string' ? d.id === elegido : elegido.includes(d.id)))) ?? grupos[0]
  if (!grupo) return null

  return (
    <div className="space-y-3">
      {(grupos.length > 1 || grupo.texto === 'Del taller') && (
        <div role="group" aria-label="De quién es el diseño" className="flex flex-wrap gap-2">
          {grupos.map((g) => (
            <Button
              key={g.texto}
              type="button"
              variant="outline"
              aria-pressed={g === grupo}
              className="h-11"
              onClick={() => setElegidoGrupo(g.texto)}
            >
              {g.texto} ({g.disenos.length})
            </Button>
          ))}
        </div>
      )}
      <GaleriaDisenos
        key={grupo.texto}
        disenos={grupo.disenos}
        elegido={elegido}
        deshabilitada={deshabilitada}
        detalle={detalle}
        onElegir={onElegir}
      />
    </div>
  )
}
