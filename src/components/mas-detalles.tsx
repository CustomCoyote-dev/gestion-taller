import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'

/** Lo que casi nunca se captura. Cerrado, dice en pocas palabras qué lleva adentro. */
export function MasDetalles({
  titulo = 'Más detalles',
  resumen,
  abierto = false,
  children,
}: {
  titulo?: string
  resumen?: string
  /** Solo al aparecer: después lo decide quien captura. */
  abierto?: boolean
  children: ReactNode
}) {
  const [inicial] = useState(abierto)
  return (
    <details open={inicial || undefined} className="group rounded-md border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 font-medium">{titulo}</span>
        <span className="min-w-0 flex-1 truncate text-right text-muted-foreground group-open:invisible">{resumen}</span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-4 border-t p-3">{children}</div>
    </details>
  )
}
