import { Check } from 'lucide-react'
import { useId, type ChangeEvent } from 'react'
import { cn } from '@/lib/utils'

const FOCO = 'cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

/** Casilla con etiqueta y ayuda. `interruptor` la muestra como switch, con su estado escrito. */
export function Casilla({
  etiqueta,
  ayuda,
  marcada,
  onCambiar,
  interruptor = false,
}: {
  etiqueta: string
  ayuda?: string
  marcada: boolean
  onCambiar: (marcada: boolean) => void
  interruptor?: boolean
}) {
  const idAyuda = useId()
  const campo = {
    type: 'checkbox',
    'aria-describedby': ayuda ? idAyuda : undefined,
    checked: marcada,
    onChange: (e: ChangeEvent<HTMLInputElement>) => onCambiar(e.target.checked),
  }
  return (
    <div className={cn('rounded-md border p-3', interruptor && marcada && 'border-primary bg-secondary ring-1 ring-primary')}>
      <label className="flex min-h-6 cursor-pointer items-center gap-3 text-sm font-medium">
        {interruptor ? (
          <span className="relative flex shrink-0">
            <input
              {...campo}
              role="switch"
              className={cn(
                FOCO,
                'h-7 w-13 appearance-none rounded-full border-2 border-slate-700 bg-white transition-colors checked:border-primary checked:bg-primary',
                'before:absolute before:top-1.5 before:left-1.5 before:size-4 before:rounded-full before:bg-slate-700 before:transition-transform',
                'checked:before:translate-x-6 checked:before:scale-125 checked:before:bg-white',
              )}
            />
            {marcada && (
              <Check className="pointer-events-none absolute top-1.5 right-1.5 size-4 text-primary" strokeWidth={4} aria-hidden />
            )}
          </span>
        ) : (
          <input {...campo} className={cn(FOCO, 'size-5 shrink-0 accent-primary')} />
        )}
        <span className="min-w-0 break-words">
          {etiqueta}
          {/* Con palabras: en una pantalla con poco contraste el color no basta. */}
          {interruptor && <span aria-hidden>: {marcada ? <strong>Sí</strong> : 'No'}</span>}
        </span>
      </label>
      {ayuda && (
        <p id={idAyuda} className="mt-2 text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
    </div>
  )
}
