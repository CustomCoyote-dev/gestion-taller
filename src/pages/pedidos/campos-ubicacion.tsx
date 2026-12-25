import { Trash2 } from 'lucide-react'
import { useId } from 'react'
import { Campo } from '@/components/campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { ubicacionesSugeridas, type UbicacionBorrador } from '@/lib/pedidos'
import { CampoNumero } from '@/pages/pedidos/paso-productos'
import type { Servicio, UnidadMedida } from '@/types/database'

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
  const idLista = useId()
  const sugeridas = ubicacionesSugeridas(tipo, servicio)
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <Campo etiqueta={`Ubicación ${numero}`}>
          {(a) => (
            <Input
              {...a}
              list={idLista}
              autoComplete="off"
              placeholder={`Ej. ${sugeridas[0]}`}
              className="h-11"
              value={u.ubicacion}
              onChange={(e) => onCambiar({ ubicacion: e.target.value })}
            />
          )}
        </Campo>
        <datalist id={idLista}>
          {sugeridas.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      {onQuitar && (
        <Button
          type="button"
          variant="outline"
          className="size-11 text-destructive"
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
  return (
    <>
      <div className="grid grid-cols-3 gap-3 sm:max-w-md">
        <Campo etiqueta="Ancho">
          {(a) => <CampoNumero {...a} value={u.ancho} onValor={(ancho) => onCambiar({ ancho })} />}
        </Campo>
        <Campo etiqueta="Alto">
          {(a) => <CampoNumero {...a} value={u.alto} onValor={(alto) => onCambiar({ alto })} />}
        </Campo>
        <Campo etiqueta="Unidad">
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              value={u.unidad}
              onChange={(e) => onCambiar({ unidad: e.target.value as UnidadMedida })}
            >
              <NativeSelectOption value="cm">cm</NativeSelectOption>
              <NativeSelectOption value="in">in</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>
      </div>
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
