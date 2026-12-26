import { diaEntrega } from '@/lib/pedidos'
import type { EstadoGeneral, Pedido, Prioridad } from '@/types/database'

/** Estados con trabajo pendiente en el taller, en el orden en que avanzan. */
export const ESTADOS_OPERATIVOS = [
  'en_preparacion',
  'listo_para_producir',
  'en_produccion',
  'control_calidad',
  'listo_entrega',
] as const satisfies readonly EstadoGeneral[]

/** Avance manual. De preparación a listo lo promueve la base con el semáforo dual. */
export const SIGUIENTE_ESTADO: Partial<Record<EstadoGeneral, EstadoGeneral>> = {
  listo_para_producir: 'en_produccion',
  en_produccion: 'control_calidad',
  control_calidad: 'listo_entrega',
  listo_entrega: 'entregado',
}

/** Regla 4.3: a estos estados solo se llega con todas las partidas terminadas. */
export function exigeTodoTerminado(estado: EstadoGeneral) {
  return estado === 'listo_entrega' || estado === 'entregado'
}

const PESO_PRIORIDAD: Record<Prioridad, number> = { urgente: 0, alta: 1, normal: 2, baja: 3 }

type EnCola = Pick<Pedido, 'fecha_compromiso' | 'prioridad' | 'orden_cola' | 'folio'>

/** Por día de entrega (sin la hora), luego prioridad y orden de cola. */
export function compararCola(a: EnCola, b: EnCola): number {
  return (
    diaEntrega(a.fecha_compromiso).localeCompare(diaEntrega(b.fecha_compromiso)) ||
    PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad] ||
    a.orden_cola - b.orden_cola ||
    a.folio.localeCompare(b.folio, 'es', { numeric: true })
  )
}
