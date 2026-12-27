import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ladoProporcional } from '@/lib/medidas'
import type { UnidadMedida } from '@/types/database'

type Medidas = { ancho: string; alto: string; unidad: UnidadMedida }

/** Lo que se lee en el lado vacío. El cálculo es solo una pista: el lado se guarda vacío ("proporcional"). */
function pista(otroLado: string, factor: number | null): string | undefined {
  if (!otroLado) return undefined
  // En celular el campo es angosto y el número saldría cortado.
  const cabe = window.matchMedia('(min-width: 640px)').matches
  const sugerido = cabe && factor !== null ? ladoProporcional(otroLado, factor) : ''
  return sugerido ? `Prop. (~${sugerido})` : 'Prop.'
}

/** Ancho, alto y unidad. Se puede llenar un solo lado. */
export function CamposMedidas({
  ancho,
  alto,
  unidad,
  proporcion,
  onCambiar,
}: Medidas & {
  /** Alto ÷ ancho del diseño. `null`: no se conoce. */
  proporcion: number | null
  onCambiar: (cambios: Partial<Medidas>) => void
}) {
  const clase = 'px-2.5 placeholder:text-sm'
  return (
    <div className="grid grid-cols-[1fr_1fr_5rem] gap-3 sm:max-w-md">
      <Campo etiqueta="Ancho">
        {(a) => (
          <CampoNumero
            {...a}
            className={clase}
            placeholder={pista(alto, proporcion && 1 / proporcion)}
            value={ancho}
            onValor={(valor) => onCambiar({ ancho: valor })}
          />
        )}
      </Campo>
      <Campo etiqueta="Alto">
        {(a) => (
          <CampoNumero
            {...a}
            className={clase}
            placeholder={pista(ancho, proporcion)}
            value={alto}
            onValor={(valor) => onCambiar({ alto: valor })}
          />
        )}
      </Campo>
      <Campo etiqueta="Unidad">
        {(a) => (
          <NativeSelect
            {...a}
            className="h-11"
            value={unidad}
            onChange={(e) => onCambiar({ unidad: e.target.value as UnidadMedida })}
          >
            <NativeSelectOption value="mm">mm</NativeSelectOption>
            <NativeSelectOption value="cm">cm</NativeSelectOption>
            <NativeSelectOption value="in">in</NativeSelectOption>
          </NativeSelect>
        )}
      </Campo>
    </div>
  )
}
