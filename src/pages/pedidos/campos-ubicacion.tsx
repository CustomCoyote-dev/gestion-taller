import { Trash2 } from 'lucide-react'
import { useId } from 'react'
import { Campo } from '@/components/campo'
import { CamposMedidas } from '@/components/campos-medidas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useDisenos } from '@/hooks/use-disenos'
import { useProporcionDiseno } from '@/hooks/use-proporcion'
import { ubicacionesSugeridas, type UbicacionBorrador } from '@/lib/pedidos'
import type { Servicio } from '@/types/database'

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
