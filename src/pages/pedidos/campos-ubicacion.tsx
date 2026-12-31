import { Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Campo } from '@/components/campo'
import { CamposOpcionales } from '@/components/campos-opcionales'
import { CamposMedidas } from '@/components/campos-medidas'
import { NumeroUbicacion } from '@/components/diagrama-producto'
import { NombreColor } from '@/components/muestra-color'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Riel } from '@/components/riel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { ZonaError } from '@/components/zona-error'
import { useDisenos } from '@/hooks/use-disenos'
import { useProporcionDiseno } from '@/hooks/use-proporcion'
import { ETIQUETA_UBICACION } from '@/lib/etiquetas'
import {
  admiteEtiqueta,
  CAMPO,
  coloresConPiezas,
  coloresDe,
  ubicacionesSugeridas,
  type CantidadesBorrador,
  type UbicacionBorrador,
} from '@/lib/pedidos'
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
          variant="ghost"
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
  ejemplo = 'Bolsillo trasero',
  onCambiar,
  ...atributos
}: {
  valor: string
  sugeridas: string[]
  etiquetaOtra: string
  /** Opción que se ve mientras no se elige ninguna. */
  vacia: ReactNode
  ejemplo?: string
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
          placeholder={`¿Cuál? Ej. ${ejemplo}`}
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
    <Riel
      etiqueta="Qué va aquí"
      className="sm:max-w-md"
      opciones={TIPOS.filter((tipo) => tipo !== 'etiqueta' || valor === tipo || admiteEtiqueta(producto)).map((tipo) => ({
        valor: tipo,
        texto: ETIQUETA_UBICACION[tipo],
        deshabilitada: tipo === 'nombres' && hayNombres && valor !== 'nombres',
      }))}
      elegida={valor}
      onElegir={(tipo) => valor !== tipo && onCambiar(tipo)}
    />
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

/** Todas las piezas, o solo las de algunos colores. No se ve si hay un solo color. */
export function ColoresUbicacion({
  ubicacion: u,
  numero,
  cantidades,
  onCambiar,
}: Props & { numero: number; cantidades: CantidadesBorrador }) {
  const grupos = coloresConPiezas(cantidades)
  if (u.tipo === 'nombres' || (grupos.length < 2 && !u.colores)) return null
  const elegidos = u.colores
  const lleva = (g: (typeof grupos)[number]) => !!elegidos && g.ids.some((id) => elegidos.includes(id))
  const alternar = (g: (typeof grupos)[number]) => {
    const suyos = grupos.filter((x) => (x === g ? !lleva(x) : lleva(x)))
    // Todos, o ninguno, es lo mismo que "todas": nunca queda sin piezas.
    onCambiar({ colores: suyos.length === 0 || suyos.length === grupos.length ? null : suyos.flatMap((x) => x.ids) })
  }
  return (
    <ZonaError campo={CAMPO.colores(u.id)}>
      <div role="group" aria-label={`En qué piezas va la ubicación ${numero}`} className="space-y-2">
        <p className="text-sm font-medium">¿En qué piezas va?</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            aria-pressed={!elegidos}
            className="h-11"
            onClick={() => onCambiar({ colores: null })}
          >
            En todas
          </Button>
          {grupos.map((g) => (
            <Button
              type="button"
              key={g.color}
              variant="outline"
              aria-pressed={lleva(g)}
              className="h-auto min-h-11 max-w-full whitespace-normal"
              onClick={() => alternar(g)}
            >
              <NombreColor color={g.color} />
              <span className="tabular-nums">({g.piezas})</span>
            </Button>
          ))}
        </div>
        {coloresDe(cantidades, u)?.length === 0 && (
          <p className="text-sm font-medium text-red-800">El color que tenía ya no está. Elige en cuáles va.</p>
        )}
      </div>
    </ZonaError>
  )
}

const INSTRUCCIONES: Record<TipoUbicacion, { etiqueta: string; ejemplo: string }> = {
  diseno: { etiqueta: 'Instrucciones', ejemplo: 'Ej. Centrado, a 10 cm del hombro' },
  nombres: { etiqueta: 'Tipo de letra y color de hilo', ejemplo: 'Ej. Letra de molde, hilo blanco' },
  etiqueta: { etiqueta: 'Cómo es la etiqueta y cómo se cose', ejemplo: 'Ej. Tejida negra, cosida por los cuatro lados con hilo negro' },
}

/** En un diseño casi nunca hacen falta: van como chips. En nombres y etiquetas, las instrucciones dicen cómo se hacen. */
export function MedidasUbicacion({ ubicacion: u, onCambiar }: Props) {
  const disenos = useDisenos()
  const proporcion = useProporcionDiseno(disenos.data?.find((d) => d.id === u.disenoId))
  const instrucciones = (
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
  )
  return (
    <>
      {u.tipo !== 'diseno' && instrucciones}
      <CamposOpcionales
        etiqueta="Agregar a esta ubicación"
        opciones={[
          {
            clave: 'medidas',
            texto: 'Medidas',
            lleno: u.ancho !== '' || u.alto !== '',
            campo: (
              <ZonaError campo={CAMPO.medidas(u.id)}>
                <CamposMedidas ancho={u.ancho} alto={u.alto} unidad={u.unidad} proporcion={proporcion} onCambiar={onCambiar} />
              </ZonaError>
            ),
          },
          ...(u.tipo === 'diseno'
            ? [{ clave: 'instrucciones', texto: 'Instrucciones', lleno: u.instrucciones !== '', campo: instrucciones }]
            : []),
        ]}
      />
    </>
  )
}
