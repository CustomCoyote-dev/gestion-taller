import { Button } from '@/components/ui/button'
import { TASAS_IVA, type TasaIva } from '@/lib/pedidos'

export function SelectorIva({ valor, onCambiar }: { valor: TasaIva; onCambiar: (tasa: TasaIva) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">IVA</legend>
      <div className="grid grid-cols-3 gap-2 sm:max-w-md">
        {TASAS_IVA.map((tasa) => (
          <Button
            type="button"
            key={tasa}
            variant={valor === tasa ? 'default' : 'outline'}
            aria-pressed={valor === tasa}
            className="h-11"
            onClick={() => onCambiar(tasa)}
          >
            {tasa === 0 ? 'Sin IVA' : `${tasa}%`}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}
