import { Riel } from '@/components/riel'

/** Todas a la vista, con cuántos hay en cada una. En 360 px cada una cabe en dos renglones. */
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
    <Riel
      etiqueta={etiqueta}
      opciones={opciones.map(({ valor, texto, cuantos }) => ({
        valor,
        texto: (
          <span className="min-w-0">
            {texto}
            {cuantos !== undefined && <span className="tabular-nums"> ({cuantos})</span>}
          </span>
        ),
      }))}
      elegida={elegida}
      onElegir={onElegir}
      // Cada una toma lo que mide su texto: así caben cuatro en 360 px.
      claseOpcion="max-sm:flex-auto max-sm:px-0 max-sm:text-xs max-sm:tracking-tight"
    />
  )
}
