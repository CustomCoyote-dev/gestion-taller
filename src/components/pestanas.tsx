import { Button } from '@/components/ui/button'

/** Todas a la vista, con cuántos hay en cada una. */
export function Pestanas<Valor extends string>({
  etiqueta,
  opciones,
  elegida,
  onElegir,
}: {
  etiqueta: string
  opciones: readonly { valor: Valor; texto: string; cuantos?: number }[]
  /** `null`: se está viendo otra cosa, como el historial. */
  elegida: Valor | null
  onElegir: (valor: Valor) => void
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex gap-1 rounded-xl border bg-card p-1">
      {opciones.map(({ valor, texto, cuantos }) => (
        <Button
          key={valor}
          variant={elegida === valor ? 'default' : 'ghost'}
          aria-pressed={elegida === valor}
          className="h-auto min-h-11 min-w-0 flex-1 px-1.5 py-1 leading-tight whitespace-normal"
          onClick={() => onElegir(valor)}
        >
          <span className="min-w-0">
            {texto}
            {cuantos !== undefined && <span className="tabular-nums"> ({cuantos})</span>}
          </span>
        </Button>
      ))}
    </div>
  )
}
