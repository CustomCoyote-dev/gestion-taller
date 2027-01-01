import { FlaskConical } from 'lucide-react'
import { env } from '@/lib/env'

/** Solo en la copia de pruebas. Morado: el rojo es de los pedidos con problema. */
export function FranjaLaboratorio() {
  if (!env.esLaboratorio) return null
  return (
    <p role="note" className="flex items-center justify-center gap-2 bg-violet-700 px-3 py-2 text-center text-sm leading-tight font-semibold text-white">
      <FlaskConical className="size-4 shrink-0" aria-hidden />
      LABORATORIO DE PRUEBAS — Nada de esto es real
    </p>
  )
}
