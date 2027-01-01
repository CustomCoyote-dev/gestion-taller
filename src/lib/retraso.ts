import { diaLocal } from '@/lib/pedidos'
import type { EstadoArte, EstadoGeneral } from '@/types/database'

/** Días de espera con el ponchador que todavía se consideran normales. */
export const DIAS_PONCHADOR = 3

/** Días de calendario desde la fecha hasta hoy; negativo si es futura. */
export function diasDesde(iso: string): number {
  // Mediodía: un cambio de horario no mueve la cuenta.
  const mediodia = (dia: string) => new Date(`${dia}T12:00:00`).getTime()
  return Math.round((mediodia(diaLocal()) - mediodia(diaLocal(iso))) / 86_400_000)
}

/** Sin aprobar, o ya cerrado, la fecha de entrega no corre. Por completar sí: puede tener fecha desde antes. */
export function sinPrisa(estado: EstadoGeneral) {
  return estado === 'cotizacion' || estado === 'entregado' || estado === 'cancelado'
}

/** Versiones sin archivo que siguen con el ponchador. */
export type EnvioPonchador = { fecha_envio_ponchador: string | null }

/** Días esperando el arte de una ubicación, o `null` si no se está esperando. */
export function diasConPonchador(arte: EstadoArte, envios: EnvioPonchador[] | undefined): number | null {
  if (arte !== 'en_ponchador') return null
  const dias = (envios ?? []).flatMap((e) => (e.fecha_envio_ponchador ? [diasDesde(e.fecha_envio_ponchador)] : []))
  return dias.length > 0 ? Math.max(0, ...dias) : null
}
