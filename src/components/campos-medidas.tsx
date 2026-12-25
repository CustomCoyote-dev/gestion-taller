import { Lock, LockOpen } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ladoProporcional } from '@/lib/medidas'
import type { UnidadMedida } from '@/types/database'

type Medidas = { ancho: string; alto: string; unidad: UnidadMedida }

/**
 * Ancho, alto y unidad. Con el candado puesto, escribir un lado calcula el otro.
 * Un lado vacío es válido: se muestra como "proporcional".
 */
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
  const [elegido, setElegido] = useState<boolean | null>(null)
  // Mientras nadie lo toque, el candado no altera medidas que ya se habían capturado a propósito.
  const respetaProporcion =
    proporcion !== null &&
    (!ancho || !alto || ladoProporcional(ancho, proporcion) === alto || ladoProporcional(alto, 1 / proporcion) === ancho)
  const candado = proporcion !== null && (elegido ?? respetaProporcion)
  const unSoloLado = Boolean(ancho) !== Boolean(alto)

  function cambiarAncho(valor: string) {
    onCambiar(candado && valor ? { ancho: valor, alto: ladoProporcional(valor, proporcion) } : { ancho: valor })
  }
  function cambiarAlto(valor: string) {
    onCambiar(candado && valor ? { alto: valor, ancho: ladoProporcional(valor, 1 / proporcion) } : { alto: valor })
  }
  function alternar() {
    if (proporcion === null) return
    setElegido(!candado)
    if (candado) return
    if (ancho) onCambiar({ alto: ladoProporcional(ancho, proporcion) })
    else if (alto) onCambiar({ ancho: ladoProporcional(alto, 1 / proporcion) })
  }

  return (
    <div className="space-y-2 sm:max-w-md">
      <div className="grid grid-cols-3 gap-3">
        <Campo etiqueta="Ancho">
          {(a) => <CampoNumero {...a} placeholder={alto ? 'Auto' : undefined} value={ancho} onValor={cambiarAncho} />}
        </Campo>
        <Campo etiqueta="Alto">
          {(a) => <CampoNumero {...a} placeholder={ancho ? 'Auto' : undefined} value={alto} onValor={cambiarAlto} />}
        </Campo>
        <Campo etiqueta="Unidad">
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              value={unidad}
              onChange={(e) => onCambiar({ unidad: e.target.value as UnidadMedida })}
            >
              <NativeSelectOption value="cm">cm</NativeSelectOption>
              <NativeSelectOption value="in">in</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          type="button"
          variant={candado ? 'default' : 'outline'}
          aria-pressed={candado}
          className="h-11"
          disabled={proporcion === null}
          onClick={alternar}
        >
          {candado ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
          Proporcional
        </Button>
        <p className="min-w-0 flex-1 basis-40 text-sm text-muted-foreground" aria-live="polite">
          {unSoloLado
            ? `El ${ancho ? 'alto' : 'ancho'} quedará proporcional.`
            : candado
              ? 'Escribe un lado y el otro se calcula.'
              : proporcion === null && 'Puedes llenar un solo lado.'}
        </p>
      </div>
    </div>
  )
}
