import { Check, Search, SearchX } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { buscarModelos, type ModeloCatalogo } from '@/lib/catalogo'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import type { FotoCatalogo } from '@/types/database'

/** Con pocos colores se ven todos de una vez y buscar estorba. */
export const COLORES_SIN_BUSCADOR = 12

const claveMarca = (m: ModeloCatalogo) => (m.marca ?? '').toLowerCase()

/** Filtros y búsqueda del catálogo. Los usan la pantalla Catálogo y la ventana para elegir modelo en un pedido. */
export function useFiltrosCatalogo(modelos: ModeloCatalogo[], marcaInicial: string | null = null) {
  const [busqueda, setBusqueda] = useState('')
  const [tipo, setTipo] = useState<string | null>(null)
  const [marca, setMarca] = useState<string | null>(marcaInicial?.trim().toLowerCase() ?? null)

  // Si se eliminó lo último de un filtro, ese filtro ya no cuenta.
  const tipoActivo = modelos.some((m) => m.tipo === tipo) ? tipo : null
  const delTipo = modelos.filter((m) => !tipoActivo || m.tipo === tipoActivo)
  const marcaActiva = delTipo.some((m) => claveMarca(m) === marca) ? marca : null
  const filtrados = delTipo.filter((m) => marcaActiva === null || claveMarca(m) === marcaActiva)

  return {
    busqueda,
    setBusqueda,
    encontrados: buscarModelos(filtrados, busqueda),
    limpiar: () => {
      setBusqueda('')
      setTipo(null)
      setMarca(null)
    },
    tipos: (
      <Pildoras
        etiqueta="Tipo de producto"
        todos="Todos"
        total={modelos.length}
        opciones={contar(modelos, (m) => m.tipo, (m) => m.tipo)}
        elegida={tipoActivo}
        onElegir={setTipo}
      />
    ),
    marcas: (
      <Pildoras
        etiqueta="Marca"
        todos="Todas"
        total={delTipo.length}
        opciones={contar(delTipo, claveMarca, (m) => m.marca ?? 'Sin marca')}
        elegida={marcaActiva}
        onElegir={setMarca}
      />
    ),
  }
}

function contar(modelos: ModeloCatalogo[], clave: (m: ModeloCatalogo) => string, texto: (m: ModeloCatalogo) => string) {
  const grupos = new Map<string, { valor: string; texto: string; cuantos: number }>()
  for (const m of modelos) {
    const grupo = grupos.get(clave(m))
    if (grupo) grupo.cuantos++
    else grupos.set(clave(m), { valor: clave(m), texto: texto(m), cuantos: 1 })
  }
  return [...grupos.values()].sort((a, b) => a.texto.localeCompare(b.texto, 'es'))
}

function Pildoras({
  etiqueta,
  todos,
  total,
  opciones,
  elegida,
  onElegir,
}: {
  etiqueta: string
  todos: string
  total: number
  opciones: { valor: string; texto: string; cuantos: number }[]
  /** `null`: todos. */
  elegida: string | null
  onElegir: (valor: string | null) => void
}) {
  return (
    // En un celular se recorren de lado, sin ocupar más renglones.
    <div role="group" aria-label={etiqueta} className="flex gap-2 overflow-x-auto p-0.5">
      {[{ valor: null, texto: todos, cuantos: total }, ...opciones].map((o) => (
        <button
          key={o.valor ?? '·todos'}
          type="button"
          aria-pressed={elegida === o.valor}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium whitespace-nowrap outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          onClick={() => onElegir(o.valor)}
        >
          {o.texto} <span className="tabular-nums opacity-70">{o.cuantos}</span>
        </button>
      ))}
    </div>
  )
}

export function TarjetasModelo({
  encontrados,
  elegido,
  onElegir,
  onLimpiar,
  menu,
  className,
}: {
  encontrados: ReturnType<typeof buscarModelos>
  /** Clave del que ya tiene el producto. */
  elegido?: string
  onElegir: (modelo: ModeloCatalogo, foto: FotoCatalogo) => void
  onLimpiar: () => void
  menu?: (modelo: ModeloCatalogo) => ReactNode
  className?: string
}) {
  const { mostrados, boton } = useMostrarMas(encontrados)
  if (encontrados.length === 0) {
    return (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún modelo coincide"
        acciones={
          <Button type="button" variant="outline" className="h-12 px-6" onClick={onLimpiar}>
            Quitar búsqueda y filtros
          </Button>
        }
      />
    )
  }
  return (
    <div className="space-y-3">
      <ul aria-label="Modelos" className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3', className)}>
        {mostrados.map(({ modelo: m, foto, porColor }) => {
          const activo = m.clave === elegido
          const detalle = porColor && foto.color ? foto.color : m.colores > 0 ? plural(m.colores, 'color', 'colores') : m.fotos.length > 1 ? plural(m.fotos.length, 'foto') : null
          return (
            <li key={m.clave} className="relative min-w-0">
              <button
                type="button"
                aria-pressed={elegido === undefined ? undefined : activo}
                className="flex h-full w-full flex-col overflow-hidden rounded-xl border bg-white text-left shadow-xs outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-2 aria-pressed:border-primary"
                onClick={() => onElegir(m, foto)}
              >
                <Miniatura ruta={foto.foto_path} alt="" className="aspect-square w-full rounded-none border-0" />
                <span className="flex w-full min-w-0 flex-1 flex-col gap-0.5 p-3 pt-1">
                  <span className="text-xs break-words text-muted-foreground">{m.marca ?? m.tipo}</span>
                  <span className="text-sm leading-tight font-semibold break-words sm:text-base sm:leading-tight">{m.nombre}</span>
                  {detalle && <span className="mt-auto pt-1 text-sm break-words text-muted-foreground">{detalle}</span>}
                </span>
              </button>
              {activo && (
                <span className="pointer-events-none absolute top-2 left-2 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-4" aria-hidden />
                </span>
              )}
              {menu && <div className="absolute top-1 right-1">{menu(m)}</div>}
            </li>
          )
        })}
      </ul>
      {boton}
    </div>
  )
}

export function Buscador({ texto, valor, onCambiar }: { texto: string; valor: string; onCambiar: (valor: string) => void }) {
  return (
    <div className="relative min-w-0">
      <Search className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        aria-label={texto}
        placeholder={texto}
        autoComplete="off"
        className="h-11 bg-card pl-10"
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
        // Dentro de un formulario, Enter lo guardaría.
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />
    </div>
  )
}

/** Cada color con la foto real de la prenda. */
export function CuadriculaColores({
  fotos,
  esElegida,
  onElegir,
  className,
}: {
  fotos: FotoCatalogo[]
  esElegida: (foto: FotoCatalogo) => boolean
  onElegir: (foto: FotoCatalogo) => void
  className?: string
}) {
  if (fotos.length === 0) return <p className="p-4 text-center text-sm text-muted-foreground">Ningún color coincide</p>
  return (
    <ul aria-label="Colores del modelo" className={cn('grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2', className)}>
      {fotos.map((f) => (
        <li key={f.id} className="min-w-0">
          <button
            type="button"
            aria-pressed={esElegida(f)}
            className="flex h-full w-full flex-col overflow-hidden rounded-lg border-2 border-transparent bg-white text-center ring-1 ring-border outline-none hover:ring-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary"
            onClick={() => onElegir(f)}
          >
            <Miniatura ruta={f.foto_path} alt="" className="aspect-square w-full rounded-none border-0" />
            <span className="w-full px-1 pb-1.5 text-xs leading-tight font-medium break-words">{f.color ?? 'General'}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
