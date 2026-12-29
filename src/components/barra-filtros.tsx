import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Campo } from '@/components/campo'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'

/** Con pocas opciones se ven todas de una vez; con más, en una lista desplegable. */
const MAX_BOTONES = 10

export type Filtro<Clave extends string = string> = {
  clave: Clave
  etiqueta: string
  /** Sin la opción "todos": es el valor vacío. */
  opciones: readonly { valor: string; texto: string }[]
}

/** Valor elegido de cada filtro; vacío significa "todos". */
export type ValoresFiltro<Clave extends string = string> = Record<Clave, string>

/** Un renglón fijo: búsqueda y botón Filtros. Lo aplicado queda debajo, en etiquetas que se quitan con ×. */
export function BarraFiltros<Clave extends string>({
  busqueda,
  onBusqueda,
  textoBusqueda,
  filtros = [],
  valores,
  onCambiar,
  accion,
}: {
  busqueda: string
  onBusqueda: (texto: string) => void
  /** Por qué se busca, corto: "Folio o cliente". */
  textoBusqueda: string
  filtros?: readonly Filtro<Clave>[]
  valores?: ValoresFiltro<Clave>
  onCambiar?: (valores: ValoresFiltro<Clave>) => void
  /** Botones en el mismo renglón de la búsqueda. */
  accion?: ReactNode
}) {
  const [abierto, setAbierto] = useState(false)
  const aplicados = filtros.filter((f) => valores?.[f.clave])

  return (
    <div className="sticky top-(--alto-avisos) z-20 -mx-4 space-y-2 bg-fondo px-4 py-2 lg:mx-0 lg:px-0">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label={`Buscar: ${textoBusqueda.toLowerCase()}`}
            placeholder={textoBusqueda}
            className="h-11 bg-card pl-10"
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
          />
        </div>
        {filtros.length > 0 && (
          <Button
            variant="outline"
            className="h-11"
            aria-label={aplicados.length > 0 ? `Filtros, ${aplicados.length} aplicados` : 'Filtros'}
            onClick={() => setAbierto(true)}
          >
            <SlidersHorizontal aria-hidden />
            Filtros
            {aplicados.length > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">
                {aplicados.length}
              </span>
            )}
          </Button>
        )}
        {accion}
      </div>
      {valores && onCambiar && aplicados.length > 0 && (
        <ul aria-label="Filtros aplicados" className="flex flex-wrap gap-2">
          {aplicados.map((f) => {
            const texto = f.opciones.find((o) => o.valor === valores[f.clave])?.texto ?? f.etiqueta
            return (
              <li key={f.clave} className="min-w-0">
                <button
                  type="button"
                  aria-label={`Quitar filtro ${texto}`}
                  className="flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-primary/30 bg-secondary px-3 text-left text-sm font-medium text-secondary-foreground outline-none hover:bg-secondary/80 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  onClick={() => onCambiar({ ...valores, [f.clave]: '' })}
                >
                  <span className="min-w-0 truncate">{texto}</span>
                  <X className="size-4 shrink-0" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {abierto && valores && onCambiar && (
        <PanelFiltros
          filtros={filtros}
          valores={valores}
          onAplicar={(nuevos) => {
            onCambiar(nuevos)
            setAbierto(false)
          }}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </div>
  )
}

function PanelFiltros<Clave extends string>({
  filtros,
  valores,
  onAplicar,
  onCerrar,
}: {
  filtros: readonly Filtro<Clave>[]
  valores: ValoresFiltro<Clave>
  onAplicar: (valores: ValoresFiltro<Clave>) => void
  onCerrar: () => void
}) {
  const [elegidos, setElegidos] = useState(valores)
  const elegir = (clave: Clave, valor: string) => setElegidos({ ...elegidos, [clave]: valor })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Filtros</DialogTitle>
          <DialogDescription className="sr-only">Elige qué quieres ver</DialogDescription>
        </DialogHeader>
        {filtros.map((f) =>
          f.opciones.length > MAX_BOTONES ? (
            <Campo key={f.clave} etiqueta={f.etiqueta}>
              {(a) => (
                <NativeSelect
                  {...a}
                  className="h-11"
                  value={elegidos[f.clave]}
                  onChange={(e) => elegir(f.clave, e.target.value)}
                >
                  <NativeSelectOption value="">Todos</NativeSelectOption>
                  {f.opciones.map((o) => (
                    <NativeSelectOption key={o.valor} value={o.valor}>
                      {o.texto}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
          ) : (
            <fieldset key={f.clave} className="min-w-0">
              <legend className="mb-2 text-sm font-medium">{f.etiqueta}</legend>
              <div className="flex flex-wrap gap-2">
                {f.opciones.map((o) => {
                  const activo = elegidos[f.clave] === o.valor
                  return (
                    <Button
                      key={o.valor}
                      variant={activo ? 'default' : 'outline'}
                      aria-pressed={activo}
                      className="h-auto min-h-11 max-w-full whitespace-normal"
                      onClick={() => elegir(f.clave, activo ? '' : o.valor)}
                    >
                      {o.texto}
                    </Button>
                  )
                })}
              </div>
            </fieldset>
          ),
        )}
        <DialogFooter className="flex-row gap-3 [&>*]:flex-1">
          <Button
            variant="outline"
            className="h-12"
            onClick={() => onAplicar(Object.fromEntries(filtros.map((f) => [f.clave, ''])) as ValoresFiltro<Clave>)}
          >
            Limpiar
          </Button>
          <Button className="h-12" onClick={() => onAplicar(elegidos)}>
            Aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Opciones de un filtro a partir de un catálogo de etiquetas. */
export function opcionesDe(etiquetas: Record<string, string>) {
  return Object.entries(etiquetas).map(([valor, texto]) => ({ valor, texto }))
}
