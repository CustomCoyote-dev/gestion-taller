import { Trash2 } from 'lucide-react'
import { useState } from 'react'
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
import type { Servicio } from '@/types/database'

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
  const sugeridas = ubicacionesSugeridas(tipo, servicio)
  const [eligioOtra, setEligioOtra] = useState(false)
  // También si el texto viene de antes, o de otro tipo de producto.
  const otra = eligioOtra || (u.ubicacion !== '' && !sugeridas.includes(u.ubicacion))
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1 space-y-3">
        <Campo etiqueta={`Ubicación ${numero}`}>
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              value={otra ? OTRA : u.ubicacion}
              onChange={(e) => {
                const elegida = e.target.value
                setEligioOtra(elegida === OTRA)
                onCambiar({ ubicacion: elegida === OTRA ? '' : elegida })
              }}
            >
              {!(otra ? OTRA : u.ubicacion) && <OpcionTitulo>Elige la ubicación</OpcionTitulo>}
              {sugeridas.map((s) => (
                <NativeSelectOption key={s} value={s}>
                  {s}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value={OTRA}>Otra…</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>
        {otra && (
          <Input
            aria-label={`¿Cuál ubicación? (${numero})`}
            placeholder="¿Cuál? Ej. Bolsillo trasero"
            autoComplete="off"
            className="h-11"
            value={u.ubicacion}
            onChange={(e) => {
              // Al escribir una de la lista, el campo no debe desaparecer.
              setEligioOtra(true)
              onCambiar({ ubicacion: e.target.value })
            }}
          />
        )}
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

export function MedidasUbicacion({ ubicacion: u, onCambiar }: Props) {
  const disenos = useDisenos()
  const proporcion = useProporcionDiseno(disenos.data?.find((d) => d.id === u.disenoId))
  return (
    <>
      <CamposMedidas ancho={u.ancho} alto={u.alto} unidad={u.unidad} proporcion={proporcion} onCambiar={onCambiar} />
      <Campo etiqueta="Instrucciones específicas">
        {(a) => (
          <Textarea
            {...a}
            placeholder="Estabilizador, rotación, distancia desde el cuello…"
            value={u.instrucciones}
            onChange={(e) => onCambiar({ instrucciones: e.target.value })}
          />
        )}
      </Campo>
    </>
  )
}
