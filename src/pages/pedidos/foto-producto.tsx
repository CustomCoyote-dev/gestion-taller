import { BookImage, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { BotonesFoto, ESTILO_BOTON_FOTO } from '@/components/botones-foto'
import { FotoLocal } from '@/components/foto-local'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import type { ModeloCatalogo } from '@/lib/catalogo'
import { marcaDe, marcaModelo, type PartidaBorrador } from '@/lib/pedidos'
import { VentanaModelos } from '@/pages/pedidos/ver-modelos'

/** La foto, o cómo ponerla. La del catálogo llega sola al elegir marca y modelo. */
export function FotoProducto({
  partida: p,
  onCambiar,
  onElegirModelo,
}: {
  partida: PartidaBorrador
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
  onElegirModelo: (modelo: ModeloCatalogo) => void
}) {
  const [eligiendo, setEligiendo] = useState(false)
  // Si tiene modelos, la foto sale de “Ver modelos”; aquí solo queda lo que no dice de cuál es.
  const suyas = useCatalogoFotos().data?.filter((f) => f.tipo_producto === p.tipo) ?? []
  const hayCatalogo = suyas.length > 0 && !suyas.some((f) => f.modelo)
  const { foto, fotoCatalogo } = p

  return (
    <div role="group" aria-label="Foto del producto" className="space-y-2">
      <p className="text-sm font-medium">Foto del producto (opcional)</p>
      {foto || fotoCatalogo ? (
        <div className="flex flex-wrap items-center gap-3">
          {foto ? (
            <FotoLocal foto={foto} className="size-20 sm:size-32" />
          ) : (
            <Miniatura ruta={fotoCatalogo} alt={`${p.tipo} ${marcaModelo(marcaDe(p))}, del catálogo`} className="size-20 sm:size-32" />
          )}
          <Button type="button" variant="outline" className="h-11" onClick={() => onCambiar({ foto: null, fotoCatalogo: null })}>
            <RefreshCw aria-hidden />
            Cambiar foto
          </Button>
        </div>
      ) : (
        <BotonesFoto onElegir={(nueva) => onCambiar({ foto: nueva, fotoCatalogo: null })}>
          {hayCatalogo && (
            <Button type="button" variant="outline" className={ESTILO_BOTON_FOTO} onClick={() => setEligiendo(true)}>
              <BookImage aria-hidden />
              Del catálogo
            </Button>
          )}
        </BotonesFoto>
      )}
      {eligiendo && (
        <VentanaModelos
          tipo={p.tipo}
          marca={null}
          modelo=""
          onElegir={onElegirModelo}
          onCerrar={() => setEligiendo(false)}
        />
      )}
    </div>
  )
}
