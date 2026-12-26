import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { NombreColor } from '@/components/muestra-color'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { COLORES } from '@/lib/colores'
import { enMayusculas } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Paleta de colores comunes, o "Otro color" para escribirlo. Se abre en su lugar: también se usa dentro de un diálogo. */
export function SelectorColor({
  valor,
  numero,
  onCambiar,
}: {
  valor: string
  numero: number
  onCambiar: (color: string) => void
}) {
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
              className="h-11 justify-start px-1 font-normal sm:px-2 aria-pressed:bg-secondary aria-pressed:font-semibold"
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
        <Input
          aria-label={`¿Qué color? (${numero})`}
          placeholder="¿Cuál? Ej. Azul petróleo"
          autoComplete="off"
          maxLength={40}
          className="h-11 uppercase placeholder:normal-case"
          value={valor}
          onChange={(e) => {
            // Al escribir uno de la paleta, el campo no debe desaparecer.
            setEligioOtro(true)
            onCambiar(e.target.value)
          }}
        />
      )}
    </div>
  )
}
