import { Riel } from '@/components/riel'
import { TASAS_IVA, type TasaIva } from '@/lib/pedidos'

export function SelectorIva({ valor, onCambiar }: { valor: TasaIva; onCambiar: (tasa: TasaIva) => void }) {
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-sm font-medium">IVA</p>
      <Riel
        etiqueta="IVA"
        className="sm:max-w-md"
        opciones={TASAS_IVA.map((tasa) => ({ valor: tasa, texto: tasa === 0 ? 'Sin IVA' : `${tasa}%` }))}
        elegida={valor}
        onElegir={onCambiar}
      />
    </div>
  )
}
