import { Plus, Trash2, Type } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Campo } from '@/components/campo'
import { CamposMedidas } from '@/components/campos-medidas'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useDisenos } from '@/hooks/use-disenos'
import { useProporcionDiseno } from '@/hooks/use-proporcion'
import { ubicacionesSugeridas, type UbicacionBorrador } from '@/lib/pedidos'
import type { Servicio, TipoUbicacion } from '@/types/database'

/** Valor interno de la opción “Otra”; nunca se guarda. */
const OTRA = '__otra__'

/** Campos que comparten el asistente y el editor de un pedido ya creado. */
type Props = { ubicacion: UbicacionBorrador; onCambiar: (cambios: Partial<UbicacionBorrador>) => void }

export function CampoUbicacion({
  ubicacion: u,
  numero,
  tipo,
  servicio,
  onCambiar,
  onQuitar,
}: Props & { numero: number; tipo: string; servicio: Servicio; onQuitar?: () => void }) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <Campo etiqueta={`Ubicación ${numero}`}>
          {(a) => (
            <ListaUbicaciones
              {...a}
              valor={u.ubicacion}
              sugeridas={ubicacionesSugeridas(tipo, servicio)}
              etiquetaOtra={`¿Cuál ubicación? (${numero})`}
              vacia={!u.ubicacion && <OpcionTitulo>Elige la ubicación</OpcionTitulo>}
              onCambiar={(ubicacion) => onCambiar({ ubicacion })}
            />
          )}
        </Campo>
      </div>
      {onQuitar && (
        <Button
          type="button"
          variant="outline"
          className="mt-5.5 size-11 text-destructive"
          aria-label={`Quitar ubicación ${numero}`}
          onClick={onQuitar}
        >
          <Trash2 aria-hidden />
        </Button>
      )}
    </div>
  )
}

/** Las comunes del producto, y “Otra” para escribirla. */
export function ListaUbicaciones({
  valor,
  sugeridas,
  etiquetaOtra,
  vacia,
  onCambiar,
  ...atributos
}: {
  valor: string
  sugeridas: string[]
  etiquetaOtra: string
  /** Opción que se ve mientras no se elige ninguna. */
  vacia: ReactNode
  onCambiar: (valor: string) => void
  id?: string
  'aria-label'?: string
  'aria-describedby'?: string
}) {
  const [eligioOtra, setEligioOtra] = useState(false)
  // También si el texto viene de antes, o de otro tipo de producto.
  const otra = eligioOtra || (valor !== '' && !sugeridas.includes(valor))
  return (
    <div className="space-y-3">
      <NativeSelect
        {...atributos}
        className="h-11"
        value={otra ? OTRA : valor}
        onChange={(e) => {
          const elegida = e.target.value
          setEligioOtra(elegida === OTRA)
          onCambiar(elegida === OTRA ? '' : elegida)
        }}
      >
        {vacia}
        {sugeridas.map((s) => (
          <NativeSelectOption key={s} value={s}>
            {s}
          </NativeSelectOption>
        ))}
        <NativeSelectOption value={OTRA}>Otra…</NativeSelectOption>
      </NativeSelect>
      {otra && (
        <Input
          aria-label={etiquetaOtra}
          placeholder="¿Cuál? Ej. Bolsillo trasero"
          autoComplete="off"
          className="h-11"
          value={valor}
          onChange={(e) => {
            // Al escribir una de la lista, el campo no debe desaparecer.
            setEligioOtra(true)
            onCambiar(e.target.value)
          }}
        />
      )}
    </div>
  )
}

const TIPOS: [TipoUbicacion, string][] = [
  ['diseno', 'Diseño'],
  ['nombres', 'Nombres'],
]

/** Qué va en esa ubicación. */
export function SelectorTipoUbicacion({
  valor,
  hayNombres,
  onCambiar,
}: {
  valor: TipoUbicacion
  /** Solo una ubicación por producto puede llevar los nombres. */
  hayNombres: boolean
  onCambiar: (tipo: TipoUbicacion) => void
}) {
  return (
    <div role="group" aria-label="Qué va aquí" className="flex gap-2">
      {TIPOS.map(([tipo, texto]) => (
        <Button
          type="button"
          key={tipo}
          variant={valor === tipo ? 'default' : 'outline'}
          aria-pressed={valor === tipo}
          disabled={tipo === 'nombres' && hayNombres && valor !== 'nombres'}
          className="h-11 flex-1 sm:flex-none"
          onClick={() => valor !== tipo && onCambiar(tipo)}
        >
          {texto}
        </Button>
      ))}
    </div>
  )
}

export function BotonesAgregarUbicacion({
  hayNombres,
  onAgregar,
}: {
  hayNombres: boolean
  onAgregar: (tipo: TipoUbicacion) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" className="h-11" onClick={() => onAgregar('diseno')}>
        <Plus aria-hidden />
        Agregar otro diseño
      </Button>
      {!hayNombres && (
        <Button type="button" variant="outline" className="h-11" onClick={() => onAgregar('nombres')}>
          <Type aria-hidden />
          Agregar nombres
        </Button>
      )}
    </div>
  )
}

export function MedidasUbicacion({ ubicacion: u, onCambiar }: Props) {
  const disenos = useDisenos()
  const proporcion = useProporcionDiseno(disenos.data?.find((d) => d.id === u.disenoId))
  return (
    <>
      <CamposMedidas ancho={u.ancho} alto={u.alto} unidad={u.unidad} proporcion={proporcion} onCambiar={onCambiar} />
      <Campo etiqueta={u.tipo === 'nombres' ? 'Tipo de letra y color de hilo' : 'Instrucciones específicas'}>
        {(a) => (
          <Textarea
            {...a}
            placeholder={
              u.tipo === 'nombres' ? 'Ej. Letra de molde, hilo blanco' : 'Estabilizador, rotación, distancia desde el cuello…'
            }
            value={u.instrucciones}
            onChange={(e) => onCambiar({ instrucciones: e.target.value })}
          />
        )}
      </Campo>
    </>
  )
}
