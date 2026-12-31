import { ArrowUpDown, SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { tagsUsados } from '@/lib/tags'

const ORDENES = { nombre: 'A–Z', recientes: 'Más recientes', antiguos: 'Más antiguos' }
export type Orden = keyof typeof ORDENES
export const CLAVES_ORDEN = Object.keys(ORDENES) as Orden[]

/** Filtrar por tag y ordenar. La lista de tags sale de los diseños que se están viendo. */
export function ControlesBoveda({
  disenos,
  tag,
  onTag,
  orden,
  onOrden,
}: {
  disenos: DisenoConDetalle[]
  /** Vacío: todos. */
  tag: string
  onTag: (tag: string) => void
  /** Sin definir: esa lista tiene su propio orden. */
  orden?: Orden
  onOrden: (orden: Orden) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const tags = tagsUsados(disenos)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" onClick={() => setAbierto(true)}>
          <SlidersHorizontal aria-hidden />
          Filtrar
        </Button>
        {orden && (
          <label className="flex min-w-0 items-center gap-2 text-sm font-medium">
            <ArrowUpDown className="size-4 shrink-0 text-muted-foreground sm:hidden" aria-hidden />
            <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">Ordenar por</span>
            <NativeSelect className="h-11" value={orden} onChange={(e) => onOrden(e.target.value as Orden)}>
              {CLAVES_ORDEN.map((o) => (
                <NativeSelectOption key={o} value={o}>
                  {ORDENES[o]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )}
        {tag && (
          <button
            type="button"
            aria-label={`Quitar filtro ${tag}`}
            className="flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-primary/30 bg-secondary px-3 text-left text-sm font-medium text-secondary-foreground outline-none hover:bg-secondary/80 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => onTag('')}
          >
            <span className="min-w-0 truncate">{tag}</span>
            <X className="size-4 shrink-0" aria-hidden />
          </button>
        )}
      </div>
      {abierto && (
        <Dialog open onOpenChange={setAbierto}>
          <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Filtrar por tag</DialogTitle>
              <DialogDescription>
                {tags.length > 0 ? 'Toca un tag para ver todos sus diseños.' : 'Aquí todavía no hay diseños con tags.'}
              </DialogDescription>
            </DialogHeader>
            <ul aria-label="Tags" className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <li key={t} className="min-w-0 max-w-full">
                  <Button
                    variant="outline"
                    aria-pressed={t === tag}
                    className="h-auto min-h-11 max-w-full rounded-full whitespace-normal"
                    onClick={() => {
                      onTag(t === tag ? '' : t)
                      setAbierto(false)
                    }}
                  >
                    <span className="min-w-0 break-words">
                      {t} ({disenos.filter((d) => d.tags.includes(t)).length})
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
