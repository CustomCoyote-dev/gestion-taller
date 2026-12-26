import { tonoDe } from '@/lib/colores'
import { cn } from '@/lib/utils'

/** Nombre del color con su muestra. Un color que no conocemos se ve solo con su nombre. */
export function NombreColor({ color, className }: { color: string; className?: string }) {
  const tono = tonoDe(color)
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {tono && (
        <span
          aria-hidden
          className={cn('size-5 shrink-0 rounded-full border border-slate-400', className)}
          style={{ backgroundColor: tono }}
        />
      )}
      <span className="min-w-0 break-words">{color}</span>
    </span>
  )
}
