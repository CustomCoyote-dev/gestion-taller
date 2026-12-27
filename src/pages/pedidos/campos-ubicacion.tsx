import { Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Campo } from '@/components/campo'
import { CamposMedidas } from '@/components/campos-medidas'
import { NumeroUbicacion } from '@/components/diagrama-producto'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useDisenos } from '@/hooks/use-disenos'
import { useProporcionDiseno } from '@/hooks/use-proporcion'
import { ETIQUETA_UBICACION } from '@/lib/etiquetas'
import { admiteEtiqueta, ubicacionesSugeridas, type UbicacionBorrador } from '@/lib/pedidos'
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
        <Campo
          etiqueta={`Ubicación ${numero}`}
          marca={
            <span aria-hidden>
              <NumeroUbicacion numero={numero} tipo={u.tipo} className="block" />
            </span>
          }
        >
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
          className="mt-8 size-11 text-destructive"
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
  // Lo escrito a mano. Si el valor cambia por fuera (al tocar el dibujo), deja de valer.
  const [escrita, setEscrita] = useState<string | null>(null)
  // También si el texto viene de antes, o de otro tipo de producto.
  const otra = escrita === valor || (valor !== '' && !sugeridas.includes(valor))
  return (
    <div className="space-y-3">
      <NativeSelect
        {...atributos}
        className="h-11"
        value={otra ? OTRA : valor}
        onChange={(e) => {
          const elegida = e.target.value
          setEscrita(elegida === OTRA ? '' : null)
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
            setEscrita(e.target.value)
            onCambiar(e.target.value)
          }}
        />
      )}
    </div>
  )
}

const TIPOS: TipoUbicacion[] = ['diseno', 'nombres', 'etiqueta']

/** Qué va en esa ubicación. */
export function SelectorTipoUbicacion({
  valor,
  producto,
  hayNombres,
  onCambiar,
}: {
  valor: TipoUbicacion
  producto: string
  /** Solo una ubicación por producto puede llevar los nombres. */
  hayNombres: boolean
  onCambiar: (tipo: TipoUbicacion) => void
}) {
  return (
    <div role="group" aria-label="Qué va aquí" className="flex gap-2">
      {TIPOS.filter((tipo) => tipo !== 'etiqueta' || valor === tipo || admiteEtiqueta(producto)).map((tipo) => (
        <Button
          type="button"
          key={tipo}
          variant={valor === tipo ? 'default' : 'outline'}
          aria-pressed={valor === tipo}
          disabled={tipo === 'nombres' && hayNombres && valor !== 'nombres'}
          className="h-11 min-w-0 flex-1 px-1 sm:flex-none sm:px-4"
          onClick={() => valor !== tipo && onCambiar(tipo)}
        >
          {ETIQUETA_UBICACION[tipo]}
        </Button>
      ))}
    </div>
  )
}

export function BotonAgregarUbicacion({ onAgregar }: { onAgregar: () => void }) {
  return (
    <Button type="button" variant="outline" className="h-11" onClick={onAgregar}>
      <Plus aria-hidden />
      Agregar otra ubicación
    </Button>
  )
}

const INSTRUCCIONES: Record<TipoUbicacion, { etiqueta: string; ejemplo: string }> = {
  diseno: { etiqueta: 'Instrucciones específicas', ejemplo: 'Ej. Centrado, a 10 cm del hombro' },
  nombres: { etiqueta: 'Tipo de letra y color de hilo', ejemplo: 'Ej. Letra de molde, hilo blanco' },
  etiqueta: { etiqueta: 'Cómo es la etiqueta y cómo se cose', ejemplo: 'Ej. Tejida negra, cosida por los cuatro lados con hilo negro' },
}

export function MedidasUbicacion({ ubicacion: u, onCambiar }: Props) {
  const disenos = useDisenos()
  const proporcion = useProporcionDiseno(disenos.data?.find((d) => d.id === u.disenoId))
  return (
    <>
      <CamposMedidas ancho={u.ancho} alto={u.alto} unidad={u.unidad} proporcion={proporcion} onCambiar={onCambiar} />
      <Campo etiqueta={INSTRUCCIONES[u.tipo].etiqueta}>
        {(a) => (
          <Textarea
            {...a}
            placeholder={INSTRUCCIONES[u.tipo].ejemplo}
            value={u.instrucciones}
            onChange={(e) => onCambiar({ instrucciones: e.target.value })}
          />
        )}
      </Campo>
    </>
  )
}
