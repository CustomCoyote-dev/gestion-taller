import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Pasos del asistente. Los terminados llevan palomita y se pueden tocar para regresar. */
export function IndicadorPasos({
  pasos,
  actual,
  bloqueado,
  onIr,
}: {
  pasos: string[]
  /** Desde 1. */
  actual: number
  bloqueado: boolean
  onIr: (paso: number) => void
}) {
  return (
    <ol aria-label="Pasos" className="flex rounded-xl border bg-card px-1 py-3 shadow-sm sm:px-4">
      {pasos.map((nombre, i) => {
        const numero = i + 1
        const hecho = numero < actual
        const esActual = numero === actual
        return (
          <li key={nombre} className="relative min-w-0 flex-1">
            {i > 0 && (
              // Une este círculo con el anterior.
              <span
                aria-hidden
                className={cn(
                  'absolute top-4 right-[calc(50%+1.5rem)] left-[calc(-50%+1.5rem)] h-1.5 rounded-full',
                  numero <= actual ? 'bg-emerald-600' : 'bg-slate-200',
                )}
              />
            )}
            <button
              type="button"
              // Solo hacia atrás: avanzar valida cada paso.
              disabled={!hecho || bloqueado}
              aria-current={esActual ? 'step' : undefined}
              onClick={() => onIr(numero)}
              className="group flex w-full flex-col items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full text-sm font-bold transition-colors',
                  hecho && 'bg-emerald-600 text-white group-hover:bg-emerald-700',
                  esActual && 'bg-primary text-primary-foreground ring-4 ring-primary/20',
                  !hecho && !esActual && 'bg-slate-100 text-slate-500',
                )}
              >
                {hecho ? <Check className="size-5" strokeWidth={3} aria-hidden /> : numero}
              </span>
              <span className={cn('text-xs sm:text-sm', esActual ? 'font-bold text-primary' : 'font-medium text-muted-foreground')}>
                {nombre}
                {hecho && <span className="sr-only"> (terminado)</span>}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
