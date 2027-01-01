import { LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import { Buscador, TarjetasModelo, useFiltrosCatalogo } from '@/components/catalogo-visual'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { agruparPorModelo, type ModeloCatalogo } from '@/lib/catalogo'
import { marcaModelo } from '@/lib/pedidos'

type Props = {
  tipo: string
  marca: string | null
  modelo: string
  onElegir: (modelo: ModeloCatalogo) => void
  /** “Otro modelo”: se cierra y toca escribirlo. */
  onEscribir?: () => void
}

/** Botón y ventana para elegir el modelo viéndolo. Sin modelos de ese producto en el catálogo, no aparece. */
export function VerModelos(props: Props) {
  const [abierto, setAbierto] = useState(false)
  const hay = useCatalogoFotos().data?.some((f) => f.tipo_producto === props.tipo && f.modelo) ?? false
  if (!hay) return null
  const conModelo = props.modelo.trim() !== ''
  return (
    <>
      <Button
        type="button"
        variant={conModelo ? 'outline' : 'default'}
        className="h-12 w-full"
        onClick={() => setAbierto(true)}
      >
        <LayoutGrid aria-hidden />
        {conModelo ? 'Cambiar modelo' : 'Ver modelos'}
      </Button>
      {abierto && <VentanaModelos {...props} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

export function VentanaModelos({ tipo, marca, modelo, onElegir, onEscribir, onCerrar }: Props & { onCerrar: () => void }) {
  const catalogo = useCatalogoFotos()
  const modelos = agruparPorModelo((catalogo.data ?? []).filter((f) => f.tipo_producto === tipo))
  const filtros = useFiltrosCatalogo(modelos, marca)
  const actual = marcaModelo({ marca, modelo }).toLowerCase()
  const elegido = modelo.trim() ? modelos.find((m) => m.modelo && marcaModelo(m).toLowerCase() === actual) : undefined

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent
        className="flex h-[94dvh] max-w-[calc(100%-1rem)] flex-col gap-3 overflow-hidden p-3 sm:max-w-4xl sm:p-5"
        // Sin abrir el teclado del celular encima de las fotos.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="pr-10">
          <DialogTitle className="px-0">Modelos de {tipo}</DialogTitle>
          <DialogDescription className="sr-only">Toca el modelo. Su marca y su foto se ponen solas.</DialogDescription>
        </div>
        {catalogo.data === undefined ? (
          catalogo.isError ? (
            <ListaError error={catalogo.error} reintentar={() => void catalogo.refetch()} />
          ) : (
            <ListaCargando />
          )
        ) : (
          <>
            <Buscador texto="Modelo, marca o color" valor={filtros.busqueda} onCambiar={filtros.setBusqueda} />
            {/* `shrink-0`: con altura fija, la lista no debe aplastar los filtros. */}
            <div className="shrink-0">{filtros.marcas}</div>
            <div className="min-h-0 flex-1 overflow-y-auto p-0.5">
              <TarjetasModelo
                encontrados={filtros.encontrados}
                elegido={elegido?.clave ?? ''}
                className="md:grid-cols-4"
                onLimpiar={filtros.limpiar}
                onElegir={(m) => {
                  onElegir(m)
                  onCerrar()
                }}
              />
            </div>
          </>
        )}
        {onEscribir && (
          <Button
            type="button"
            variant="outline"
            className="h-12 shrink-0"
            onClick={() => {
              onCerrar()
              onEscribir()
            }}
          >
            Otro modelo (escribir a mano)
          </Button>
        )}
      </DialogContent>
    </Dialog>
  )
}
