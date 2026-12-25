import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { enMayusculas } from '@/lib/texto'
import type { HiloSecuencia } from '@/types/database'

export type FilaHilo = Omit<HiloSecuencia, 'orden'> & { clave: string }

/** Quita filas vacías y numera según la posición. `null` si no hay hilos. */
export function aSecuencia(filas: FilaHilo[]): HiloSecuencia[] | null {
  const secuencia = filas
    .map((f) => ({
      marca: enMayusculas(f.marca),
      codigo_hilo: enMayusculas(f.codigo_hilo),
      nombre_color: enMayusculas(f.nombre_color),
    }))
    .filter((f) => f.marca || f.codigo_hilo || f.nombre_color)
    .map((f, i) => ({ orden: i + 1, ...f }))
  return secuencia.length > 0 ? secuencia : null
}

const COLUMNAS = [
  { campo: 'marca', etiqueta: 'Marca' },
  { campo: 'codigo_hilo', etiqueta: 'Código' },
  { campo: 'nombre_color', etiqueta: 'Color' },
] as const

export function EditorHilos({ filas, onCambiar }: { filas: FilaHilo[]; onCambiar: (filas: FilaHilo[]) => void }) {
  function mover(desde: number, hasta: number) {
    const nuevas = [...filas]
    nuevas.splice(hasta, 0, ...nuevas.splice(desde, 1))
    onCambiar(nuevas)
  }

  function agregar() {
    // Lo usual es seguir con la misma marca.
    const marca = filas.at(-1)?.marca ?? ''
    onCambiar([...filas, { clave: crypto.randomUUID(), marca, codigo_hilo: '', nombre_color: '' }])
  }

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-medium">Secuencia de hilos</legend>
      {filas.length === 0 && <p className="text-sm text-muted-foreground">Agrega los hilos en el orden en que se bordan.</p>}
      <ol className="space-y-3">
        {filas.map((fila, i) => (
          <li key={fila.clave} className="flex flex-wrap items-center gap-2 rounded-md border p-2">
            <span className="w-6 text-center font-semibold tabular-nums">{i + 1}</span>
            <div className="grid min-w-0 flex-1 basis-56 gap-2 sm:grid-cols-3">
              {COLUMNAS.map(({ campo, etiqueta }) => (
                <Input
                  key={campo}
                  aria-label={`${etiqueta} del hilo ${i + 1}`}
                  placeholder={etiqueta}
                  autoComplete="off"
                  className="h-11 uppercase placeholder:normal-case"
                  value={fila[campo]}
                  onChange={(e) =>
                    onCambiar(filas.map((f) => (f.clave === fila.clave ? { ...f, [campo]: e.target.value } : f)))
                  }
                />
              ))}
            </div>
            <div className="flex">
              <Button
                type="button"
                variant="ghost"
                className="size-11"
                aria-label={`Subir el hilo ${i + 1}`}
                disabled={i === 0}
                onClick={() => mover(i, i - 1)}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="size-11"
                aria-label={`Bajar el hilo ${i + 1}`}
                disabled={i === filas.length - 1}
                onClick={() => mover(i, i + 1)}
              >
                <ArrowDown aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="size-11 text-destructive"
                aria-label={`Quitar el hilo ${i + 1}`}
                onClick={() => onCambiar(filas.filter((f) => f.clave !== fila.clave))}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" className="h-11" onClick={agregar}>
        <Plus aria-hidden />
        Agregar hilo
      </Button>
    </fieldset>
  )
}
