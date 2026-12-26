import { Campo } from '@/components/campo'
import { Input } from '@/components/ui/input'
import type { MetodoPago } from '@/types/database'

/** Qué dato permite ubicar el pago después. En efectivo no hay ninguno. */
const DATO: Record<MetodoPago, string | null> = {
  efectivo: null,
  transferencia: 'Folio o clave de rastreo',
  tarjeta: 'Últimos 4 dígitos de la tarjeta',
  cheque: 'Número de cheque',
  otro: 'Folio o comprobante',
}

export const llevaReferencia = (metodo: MetodoPago) => DATO[metodo] !== null

export function CampoReferencia({
  metodo,
  valor,
  onCambiar,
}: {
  metodo: MetodoPago
  valor: string
  onCambiar: (referencia: string) => void
}) {
  const dato = DATO[metodo]
  if (!dato) return null
  return (
    <Campo etiqueta={`${dato} (opcional)`} ayuda="Sirve para encontrar este pago si hay una duda.">
      {(a) => <Input {...a} autoComplete="off" className="h-11" value={valor} onChange={(e) => onCambiar(e.target.value)} />}
    </Campo>
  )
}
