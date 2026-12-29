import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { HiloLeido } from '@/lib/leer-bordado'
import { enMayusculas } from '@/lib/texto'
import { SelectorColor } from '@/pages/pedidos/selector-color'
import type { HiloSecuencia } from '@/types/database'

export type FilaHilo = Omit<HiloSecuencia, 'orden'> & {
  clave: string
  /** Vino del archivo y nadie la ha tocado: si se elige otro archivo, se reemplaza. */
  delArchivo?: boolean
}

/** La que usa el taller. Sus códigos son siempre de cuatro dígitos. */
const MADEIRA = 'MADEIRA'
const esMadeira = (fila: FilaHilo) => enMayusculas(fila.marca) === MADEIRA

export function hiloNuevo(leido?: HiloLeido): FilaHilo {
  return {
    clave: crypto.randomUUID(),
    marca: MADEIRA,
    codigo_hilo: leido?.codigoMadeira ?? '',
    nombre_color: enMayusculas(leido?.color ?? ''),
    delArchivo: !!leido,
  }
}

/** La marca viene puesta: por sí sola no cuenta como captura. */
const sinLlenar = (f: FilaHilo) => !f.codigo_hilo.trim() && !f.nombre_color.trim() && (esMadeira(f) || !f.marca.trim())

const capturada = (f: FilaHilo | undefined) => !!f && !f.delArchivo && !sinLlenar(f)

/** Un renglón por parada del archivo. Lo capturado a mano se queda en su lugar. */
export function hilosDelArchivo(filas: FilaHilo[], colores: number, leidos: HiloLeido[]): FilaHilo[] {
  const ultima = filas.findLastIndex(capturada)
  return Array.from({ length: Math.max(colores, ultima + 1) }, (_, i) => (capturada(filas[i]) ? filas[i] : hiloNuevo(leidos[i])))
}

/** Cuando el archivo nuevo no se entiende, los hilos del anterior ya no valen. */
export const sinHilosDelArchivo = (filas: FilaHilo[]) => filas.filter((f) => !f.delArchivo)

function problemaCodigo(f: FilaHilo): string | null {
  if (!esMadeira(f) || /^\d{4}$/.test(f.codigo_hilo)) return null
  const n = f.codigo_hilo.length
  // El archivo casi siempre trae el color sin código: se puede completar después.
  if (n === 0 && f.nombre_color.trim()) return null
  return n === 0 ? 'falta el código Madeira de 4 dígitos' : `el código Madeira lleva 4 dígitos y tiene ${n}`
}

/** Qué falta corregir. Sin ningún hilo capturado se puede guardar: se llenan después. */
export function problemaHilos(filas: FilaHilo[]): string | null {
  if (filas.every(sinLlenar)) return null
  for (const [i, f] of filas.entries()) {
    // Omitirlo recorrería el número de los siguientes, y la máquina sigue ese orden.
    if (sinLlenar(f)) return `Hilo ${i + 1}: captúralo o quita el renglón`
    if (!f.marca.trim()) return `Hilo ${i + 1}: escribe la marca`
    const codigo = problemaCodigo(f)
    if (codigo) return `Hilo ${i + 1}: ${codigo}`
    if (!esMadeira(f) && !f.nombre_color.trim()) return `Hilo ${i + 1}: elige el color`
  }
  return null
}

/** Numera según la posición. `null` si no hay hilos. */
export function aSecuencia(filas: FilaHilo[]): HiloSecuencia[] | null {
  const secuencia = filas
    .filter((f) => !sinLlenar(f))
    .map((f, i) => ({
      orden: i + 1,
      marca: enMayusculas(f.marca),
      codigo_hilo: enMayusculas(f.codigo_hilo),
      nombre_color: enMayusculas(f.nombre_color),
    }))
  return secuencia.length > 0 ? secuencia : null
}

export function EditorHilos({ filas, onCambiar }: { filas: FilaHilo[]; onCambiar: (filas: FilaHilo[]) => void }) {
  function mover(desde: number, hasta: number) {
    const nuevas = [...filas]
    nuevas.splice(hasta, 0, ...nuevas.splice(desde, 1))
    onCambiar(nuevas)
  }
  const cambiar = (clave: string, cambios: Partial<FilaHilo>) =>
    onCambiar(filas.map((f) => (f.clave === clave ? { ...f, ...cambios, delArchivo: false } : f)))

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-medium">Secuencia de bordado</legend>
      {filas.length === 0 && <p className="text-sm text-muted-foreground">Agrega los hilos en el orden en que se bordan.</p>}
      <ol className="space-y-3">
        {filas.map((fila, i) => {
          const madeira = esMadeira(fila)
          const corto = madeira && fila.codigo_hilo.length > 0 && problemaCodigo(fila)
          return (
            <li key={fila.clave} className="space-y-2 rounded-md border p-2">
              <div className="flex items-center gap-1">
                <span className="flex-1 pl-1 font-semibold">Hilo {i + 1}</span>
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
                  className="size-11"
                  aria-label={`Quitar el hilo ${i + 1}`}
                  onClick={() => onCambiar(filas.filter((f) => f.clave !== fila.clave))}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                  <NativeSelect
                    aria-label={`Marca del hilo ${i + 1}`}
                    className="h-11"
                    value={madeira ? MADEIRA : ''}
                    onChange={(e) => cambiar(fila.clave, { marca: e.target.value, codigo_hilo: '' })}
                  >
                    <NativeSelectOption value={MADEIRA}>Madeira</NativeSelectOption>
                    <NativeSelectOption value="">Otra marca</NativeSelectOption>
                  </NativeSelect>
                  <Input
                    aria-label={`Código del hilo ${i + 1}`}
                    aria-invalid={!!corto}
                    placeholder={madeira ? '4 dígitos' : 'Código (opcional)'}
                    autoComplete="off"
                    className="h-11 uppercase placeholder:normal-case"
                    {...(madeira && { inputMode: 'numeric', maxLength: 4, pattern: '\\d{4}', title: 'El código Madeira lleva 4 dígitos' })}
                    value={fila.codigo_hilo}
                    onChange={(e) =>
                      cambiar(fila.clave, {
                        codigo_hilo: madeira ? e.target.value.replace(/\D/g, '').slice(0, 4) : e.target.value,
                      })
                    }
                  />
                  {!madeira && (
                    <Input
                      aria-label={`¿Qué marca? (hilo ${i + 1})`}
                      placeholder="¿Qué marca?"
                      autoComplete="off"
                      className="col-span-2 h-11 uppercase placeholder:normal-case"
                      value={fila.marca}
                      onChange={(e) => cambiar(fila.clave, { marca: e.target.value })}
                    />
                  )}
                </div>
                <SelectorColor
                  valor={fila.nombre_color}
                  numero={i + 1}
                  onCambiar={(nombre_color) => cambiar(fila.clave, { nombre_color })}
                />
              </div>
              {corto && <p className="px-1 text-sm text-red-700">Hilo {i + 1}: {corto}.</p>}
            </li>
          )
        })}
      </ol>
      <Button type="button" variant="outline" className="h-11" onClick={() => onCambiar([...filas, hiloNuevo()])}>
        <Plus aria-hidden />
        Agregar hilo
      </Button>
    </fieldset>
  )
}
