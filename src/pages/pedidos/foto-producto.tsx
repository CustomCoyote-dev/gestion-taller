import { BookImage, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { BotonesFoto, ESTILO_BOTON_FOTO } from '@/components/botones-foto'
import { FotoLocal } from '@/components/foto-local'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import type { PartidaBorrador } from '@/lib/pedidos'

type Foto = Pick<PartidaBorrador, 'foto' | 'fotoCatalogo'>

/** Foto del producto en el asistente: cámara, catálogo del taller o galería. */
export function FotoProducto({ valor, tipo, onCambiar }: { valor: Foto; tipo: string; onCambiar: (foto: Foto) => void }) {
  const [eligiendo, setEligiendo] = useState(false)
  const { foto, fotoCatalogo } = valor

  return (
    <div role="group" aria-label="Foto del producto" className="space-y-2">
      <p className="text-sm font-medium">Foto del producto (opcional)</p>
      {foto || fotoCatalogo ? (
        <div className="flex flex-wrap items-center gap-3">
          {foto ? (
            <FotoLocal foto={foto} className="size-28" />
          ) : (
            <Miniatura ruta={fotoCatalogo} alt="Foto elegida del catálogo" className="size-28" />
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 text-destructive"
            onClick={() => onCambiar({ foto: null, fotoCatalogo: null })}
          >
            <Trash2 aria-hidden />
            Quitar foto
          </Button>
        </div>
      ) : (
        <BotonesFoto onElegir={(nueva) => onCambiar({ foto: nueva, fotoCatalogo: null })}>
          <Button type="button" variant="secondary" className={ESTILO_BOTON_FOTO} onClick={() => setEligiendo(true)}>
            <BookImage aria-hidden />
            Del catálogo
          </Button>
        </BotonesFoto>
      )}
      {eligiendo && (
        <SelectorCatalogo
          tipo={tipo}
          onElegir={(ruta) => {
            onCambiar({ foto: null, fotoCatalogo: ruta })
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
  onElegir: (ruta: string) => void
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
                  onClick={() => onElegir(f.foto_path)}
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
