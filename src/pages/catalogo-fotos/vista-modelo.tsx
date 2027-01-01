import { useState, type ReactNode } from 'react'
import { Buscador, COLORES_SIN_BUSCADOR, CuadriculaColores } from '@/components/catalogo-visual'
import { Miniatura } from '@/components/miniatura'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { fotosConColor, type ModeloCatalogo } from '@/lib/catalogo'
import { plural } from '@/lib/texto'
import type { FotoCatalogo } from '@/types/database'

/** Para enseñarle el modelo al cliente: la foto grande siempre a la vista y debajo todos sus colores. */
export function VistaModelo({
  modelo: m,
  inicial,
  menu,
  onCerrar,
}: {
  modelo: ModeloCatalogo
  inicial: string
  menu: (foto: FotoCatalogo) => ReactNode
  onCerrar: () => void
}) {
  const [elegida, setElegida] = useState(inicial)
  const [busqueda, setBusqueda] = useState('')
  // Si se acaba de eliminar, se regresa a la portada.
  const foto = m.fotos.find((f) => f.id === elegida) ?? m.portada

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="flex h-[94dvh] max-w-[calc(100%-1rem)] flex-col gap-3 overflow-hidden p-3 sm:max-w-5xl sm:p-5 md:h-[85dvh] md:flex-row md:gap-5">
        <div className="flex min-h-0 shrink-0 flex-col md:w-1/2">
          <div className="flex items-start gap-1 pr-10 md:pr-0">
            <div className="min-w-0 flex-1">
              <p className="text-xs break-words text-muted-foreground">{[m.marca, m.tipo].filter(Boolean).join(' · ')}</p>
              <DialogTitle className="px-0 text-lg break-words">{m.nombre}</DialogTitle>
              <DialogDescription className="sr-only">Toca un color para verlo en grande</DialogDescription>
            </div>
            {menu(foto)}
          </div>
          <Miniatura
            ruta={foto.foto_path}
            alt={[m.nombre, foto.color].filter(Boolean).join(', ')}
            className="h-[36dvh] w-full border-0 md:h-auto md:min-h-0 md:flex-1"
          />
          {foto.color && (
            <p aria-live="polite" className="pt-1 text-center text-lg font-semibold break-words">
              {foto.color}
            </p>
          )}
        </div>
        {m.fotos.length > 1 && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 md:pt-8">
            <p className="text-sm font-medium">{m.colores > 0 ? plural(m.colores, 'color', 'colores') : plural(m.fotos.length, 'foto')}</p>
            {m.fotos.length > COLORES_SIN_BUSCADOR && <Buscador texto="Código o color" valor={busqueda} onCambiar={setBusqueda} />}
            <div className="min-h-0 flex-1 overflow-y-auto p-0.5">
              <CuadriculaColores fotos={fotosConColor(m.fotos, busqueda)} esElegida={(f) => f.id === foto.id} onElegir={(f) => setElegida(f.id)} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
