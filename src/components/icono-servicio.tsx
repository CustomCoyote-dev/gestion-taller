import { Scissors, Spool, Sticker, Zap, type LucideIcon } from 'lucide-react'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import type { Servicio } from '@/types/database'

const ICONO: Partial<Record<Servicio, LucideIcon>> = { bordado: Spool, laser: Zap, vinil: Sticker }

export function IconoServicio({ servicio }: { servicio: Servicio }) {
  const Icono = ICONO[servicio] ?? Scissors
  return (
    <span title={ETIQUETA_SERVICIO[servicio]} className="flex size-8 items-center justify-center rounded-md bg-secondary text-primary">
      <Icono className="size-5" aria-hidden />
      <span className="sr-only">{ETIQUETA_SERVICIO[servicio]}</span>
    </span>
  )
}
