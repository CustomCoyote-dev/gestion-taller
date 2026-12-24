import { useId } from 'react'
import { cn } from '@/lib/utils'

/** Casilla con etiqueta y ayuda. `interruptor` la muestra como switch. */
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
  return (
    <div className="rounded-md border p-3">
      <label className="flex min-h-6 cursor-pointer items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          role={interruptor ? 'switch' : undefined}
          aria-describedby={ayuda ? idAyuda : undefined}
          checked={marcada}
          onChange={(e) => onCambiar(e.target.checked)}
          className={cn(
            'shrink-0 cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            interruptor
              ? 'relative h-6 w-11 appearance-none rounded-full bg-slate-500 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary checked:before:translate-x-5'
              : 'size-5 accent-primary',
          )}
        />
        {etiqueta}
      </label>
      {ayuda && (
        <p id={idAyuda} className="mt-2 text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
    </div>
  )
}
