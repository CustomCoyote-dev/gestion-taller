import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Elegir una de varias opciones: fondo gris y la elegida como pastilla blanca. Se distingue de los
 * botones, que hacen algo. Las pestañas de cada pantalla usan el mismo.
 */
export function Riel<Valor extends string | number>({
  etiqueta,
  opciones,
  elegida,
  onElegir,
  className,
  claseOpcion,
}: {
  etiqueta: string
  opciones: readonly { valor: Valor; texto: ReactNode; deshabilitada?: boolean }[]
  /** `null`: todavía no se elige ninguna. */
  elegida: Valor | null
  onElegir: (valor: Valor) => void
  className?: string
  claseOpcion?: string
}) {
  return (
    <div role="group" aria-label={etiqueta} className={cn('flex gap-1 rounded-xl bg-slate-200 p-1', className)}>
      {opciones.map(({ valor, texto, deshabilitada }) => (
        <button
          key={valor}
          type="button"
          aria-pressed={elegida === valor}
          disabled={deshabilitada}
          className={cn(
            'flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-center text-sm leading-tight font-medium text-slate-700 outline-none transition-colors',
            'hover:bg-white/60 focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
            'aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-sm',
            '[&_svg]:size-4 [&_svg]:shrink-0',
            claseOpcion,
          )}
          onClick={() => onElegir(valor)}
        >
          {texto}
        </button>
      ))}
    </div>
  )
}
