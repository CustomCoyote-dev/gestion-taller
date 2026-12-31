import { BookImage, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { BotonesFoto, ESTILO_BOTON_FOTO } from '@/components/botones-foto'
import { FotoLocal } from '@/components/foto-local'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { llevaMarca, marcaDe, marcaModelo, type PartidaBorrador } from '@/lib/pedidos'
import type { FotoCatalogo } from '@/types/database'

/** La foto, o cómo ponerla. La del catálogo llega sola al elegir marca y modelo. */
export function FotoProducto({
  partida: p,
  onCambiar,
}: {
  partida: PartidaBorrador
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
}) {
  const [eligiendo, setEligiendo] = useState(false)
  const hayCatalogo = useCatalogoFotos().data?.some((f) => f.tipo_producto === p.tipo) ?? false
  const { foto, fotoCatalogo } = p

  return (
    <div role="group" aria-label="Foto del producto" className="space-y-2">
      <p className="text-sm font-medium">Foto del producto (opcional)</p>
      {foto || fotoCatalogo ? (
        <div className="flex flex-wrap items-center gap-3">
          {foto ? (
            <FotoLocal foto={foto} className="size-20 sm:size-32" />
          ) : (
            <Miniatura ruta={fotoCatalogo} alt={`${p.tipo} ${marcaModelo(marcaDe(p))}, del catálogo`} className="size-20 sm:size-32" />
          )}
          <Button type="button" variant="outline" className="h-11" onClick={() => onCambiar({ foto: null, fotoCatalogo: null })}>
            <RefreshCw aria-hidden />
            Cambiar foto
          </Button>
        </div>
      ) : (
        <BotonesFoto onElegir={(nueva) => onCambiar({ foto: nueva, fotoCatalogo: null })}>
          {hayCatalogo && (
            <Button type="button" variant="outline" className={ESTILO_BOTON_FOTO} onClick={() => setEligiendo(true)}>
              <BookImage aria-hidden />
              Del catálogo
            </Button>
          )}
        </BotonesFoto>
      )}
      {eligiendo && (
        <SelectorCatalogo
          tipo={p.tipo}
          onElegir={(f) => {
            // La foto también dice de qué marca y modelo es.
            const datos = llevaMarca(p.tipo)
              ? { ...(f.marca && { marca: f.marca }), ...(f.modelo && { modelo: f.modelo }) }
              : marcaModelo(f) && { modelo: marcaModelo(f) }
            onCambiar({ foto: null, fotoCatalogo: f.foto_path, ...datos })
            setEligiendo(false)
          }}
          onCerrar={() => setEligiendo(false)}
        />
      )}
    </div>
  )
}

function SelectorCatalogo({
  tipo,
  onElegir,
  onCerrar,
}: {
  tipo: string
  onElegir: (foto: FotoCatalogo) => void
  onCerrar: () => void
}) {
  const catalogo = useCatalogoFotos()
  const fotos = catalogo.data?.filter((f) => f.tipo_producto === tipo)
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Fotos de {tipo}</DialogTitle>
          <DialogDescription>Toca la que corresponda.</DialogDescription>
        </DialogHeader>
        {!fotos ? (
          catalogo.isError ? (
            <ListaError error={catalogo.error} reintentar={() => void catalogo.refetch()} />
          ) : (
            <ListaCargando />
          )
        ) : fotos.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-muted-foreground">
            Todavía no hay fotos de {tipo} en el catálogo. Usa “Tomar foto” o “Galería”.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {fotos.map((f) => (
              <li key={f.id} className="min-w-0">
                <button
                  type="button"
                  className="w-full space-y-2 rounded-lg border bg-card p-2 text-left outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  onClick={() => onElegir(f)}
                >
                  <Miniatura ruta={f.foto_path} alt="" className="aspect-square w-full" />
                  <span className="block text-sm font-medium break-words">{f.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
