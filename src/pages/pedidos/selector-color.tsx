import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Buscador, COLORES_SIN_BUSCADOR, CuadriculaColores } from '@/components/catalogo-visual'
import { Miniatura } from '@/components/miniatura'
import { NombreColor } from '@/components/muestra-color'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fotosConColor } from '@/lib/catalogo'
import { COLORES } from '@/lib/colores'
import { enMayusculas } from '@/lib/texto'
import { cn } from '@/lib/utils'
import type { FotoCatalogo } from '@/types/database'

type Props = {
  valor: string
  numero: number
  onCambiar: (color: string) => void
}

/**
 * Los colores reales del modelo si el catálogo los tiene; si no, la paleta de colores comunes. Siempre
 * se puede escribir otro. Se abre en su lugar: también se usa dentro de un diálogo.
 */
export function SelectorColor({ reales = [], ...props }: Props & { reales?: FotoCatalogo[] }) {
  return reales.length > 0 ? <ColoresReales {...props} reales={reales} /> : <PaletaColores {...props} />
}

function ColoresReales({ valor, numero, reales, onCambiar }: Props & { reales: FotoCatalogo[] }) {
  const [abierto, setAbierto] = useState(false)
  const [escribiendo, setEscribiendo] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const actual = enMayusculas(valor)
  const foto = reales.find((f) => enMayusculas(f.color!) === actual)

  return (
    <div className="min-w-0 flex-1 space-y-2">
      <Button
        type="button"
        variant="outline"
        aria-label={`Color ${numero}: ${valor || 'sin elegir'}`}
        aria-expanded={abierto}
        className="h-auto min-h-11 w-full justify-between bg-card py-1 text-left font-normal whitespace-normal"
        onClick={() => setAbierto(!abierto)}
      >
        {foto ? (
          <span className="flex min-w-0 items-center gap-2">
            <Miniatura ruta={foto.foto_path} alt="" className="size-10 shrink-0 border-0" />
            <span className="min-w-0 font-medium break-words">{actual}</span>
          </span>
        ) : actual ? (
          <NombreColor color={actual} />
        ) : (
          'Elige el color'
        )}
        <ChevronDown className={cn('transition-transform', abierto && 'rotate-180')} aria-hidden />
      </Button>
      {/* De un pedido anterior, de otro modelo o escrito a mano: se conserva, pero se dice. */}
      {actual && !foto && !escribiendo && !abierto && (
        <p className="text-sm text-muted-foreground">Este color no está en las fotos de este modelo.</p>
      )}
      {abierto && (
        <div role="group" aria-label={`Colores para el renglón ${numero}`} className="space-y-2 rounded-md border bg-card p-2">
          {reales.length > COLORES_SIN_BUSCADOR && <Buscador texto="Código o color" valor={busqueda} onCambiar={setBusqueda} />}
          <div className="max-h-80 overflow-y-auto p-0.5">
            <CuadriculaColores
              fotos={fotosConColor(reales, busqueda)}
              esElegida={(f) => f === foto}
              onElegir={(f) => {
                setEscribiendo(false)
                setAbierto(false)
                setBusqueda('')
                onCambiar(enMayusculas(f.color!))
              }}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => {
              setAbierto(false)
              setEscribiendo(true)
              // Uno que ya estaba escrito se puede corregir; el de una foto se reemplaza.
              if (foto) onCambiar('')
            }}
          >
            Otro color…
          </Button>
        </div>
      )}
      {escribiendo && !abierto && <ColorEscrito valor={valor} numero={numero} onCambiar={onCambiar} />}
    </div>
  )
}

function ColorEscrito({ valor, numero, onCambiar }: Props) {
  return (
    <Input
      aria-label={`¿Qué color? (${numero})`}
      placeholder="¿Cuál? Ej. Azul petróleo"
      autoComplete="off"
      maxLength={40}
      className="h-11 uppercase placeholder:normal-case"
      value={valor}
      onChange={(e) => onCambiar(e.target.value)}
    />
  )
}

/** Paleta de colores comunes, o "Otro color" para escribirlo. */
function PaletaColores({ valor, numero, onCambiar }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [eligioOtro, setEligioOtro] = useState(false)
  const actual = enMayusculas(valor)
  // También si el color se escribió antes y no está en la paleta.
  const otro = eligioOtro || (actual !== '' && !COLORES.some((c) => enMayusculas(c.nombre) === actual))

  return (
    <div className="min-w-0 flex-1 space-y-2">
      <Button
        type="button"
        variant="outline"
        aria-label={`Color ${numero}: ${otro ? 'otro' : valor || 'sin elegir'}`}
        aria-expanded={abierto}
        className="h-11 w-full justify-between bg-transparent font-normal"
        onClick={() => setAbierto(!abierto)}
      >
        {otro ? 'Otro color' : valor ? <NombreColor color={actual} /> : 'Elige el color'}
        <ChevronDown className={cn('transition-transform', abierto && 'rotate-180')} aria-hidden />
      </Button>
      {abierto && (
        <div role="group" aria-label={`Colores para el renglón ${numero}`} className="grid grid-cols-2 gap-1 rounded-md border p-1 sm:grid-cols-4">
          {COLORES.map((c) => (
            <Button
              type="button"
              key={c.nombre}
              variant="ghost"
              aria-pressed={!otro && enMayusculas(c.nombre) === actual}
              className="h-11 justify-start px-1 font-normal sm:px-2"
              onClick={() => {
                setEligioOtro(false)
                setAbierto(false)
                onCambiar(enMayusculas(c.nombre))
              }}
            >
              <NombreColor color={c.nombre} />
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            aria-pressed={otro}
            className="col-span-full h-11"
            onClick={() => {
              setAbierto(false)
              if (otro) return
              setEligioOtro(true)
              onCambiar('')
            }}
          >
            Otro color…
          </Button>
        </div>
      )}
      {otro && !abierto && (
        <ColorEscrito
          valor={valor}
          numero={numero}
          onCambiar={(color) => {
            // Al escribir uno de la paleta, el campo no debe desaparecer.
            setEligioOtro(true)
            onCambiar(color)
          }}
        />
      )}
    </div>
  )
}
