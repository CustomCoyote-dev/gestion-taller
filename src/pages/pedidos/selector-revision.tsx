import { Campo } from '@/components/campo'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ETIQUETA_REVISION } from '@/lib/etiquetas'
import type { Revision } from '@/types/database'

/** Solo para admin: casi nunca hace falta, así que nada viene elegido. */
export function SelectorRevision({
  valor,
  deshabilitado,
  onCambiar,
}: {
  valor: Revision | null
  deshabilitado?: boolean
  onCambiar: (revision: Revision | null) => void
}) {
  return (
    <Campo etiqueta="¿Revisar una pieza antes de seguir?" ayuda="Pídela solo si el cliente la solicitó. Taller no sigue con las demás hasta que quede aprobada.">
      {(a) => (
        <NativeSelect
          {...a}
          className="h-11"
          disabled={deshabilitado}
          value={valor ?? ''}
          onChange={(e) => onCambiar((e.target.value || null) as Revision | null)}
        >
          <NativeSelectOption value="">No hace falta</NativeSelectOption>
          {Object.entries(ETIQUETA_REVISION).map(([v, texto]) => (
            <NativeSelectOption key={v} value={v}>
              {texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </Campo>
  )
}
