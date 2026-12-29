import { diaEntrega } from '@/lib/pedidos'
import { diasDesde, sinPrisa } from '@/lib/retraso'
import type { EstadoGeneral, PartidaPedido, Pedido, Prioridad } from '@/types/database'

/** Estados con trabajo pendiente en el taller, en el orden en que avanzan. */
export const ESTADOS_OPERATIVOS = [
  'en_preparacion',
  'listo_para_producir',
  'en_produccion',
  'control_calidad',
  'listo_entrega',
] as const satisfies readonly EstadoGeneral[]

/**
 * Avance a mano. Normalmente el pedido avanza solo con el trabajo del taller; esto queda para lo
 * que se hizo sin marcarlo en la app y para los pedidos que ya estaban terminados.
 */
export function siguienteEstado(estado: EstadoGeneral, todoTerminado: boolean): EstadoGeneral | null {
  if (estado === 'listo_entrega') return 'entregado'
  if (!(ESTADOS_OPERATIVOS as readonly EstadoGeneral[]).includes(estado)) return null
  if (todoTerminado || estado === 'en_produccion' || estado === 'control_calidad') return 'listo_entrega'
  return estado === 'listo_para_producir' ? 'en_produccion' : null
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

// --- Qué le falta a un pedido ------------------------------------------------------
type PartidaCola = Pick<PartidaPedido, 'estado_produccion' | 'estado_arte' | 'estado_piezas' | 'nombres_esperados'>
export type PedidoCola = EnCola & Pick<Pedido, 'estado_general' | 'tiene_cambios_pendientes'> & { partidas_pedido: PartidaCola[] }

export const enTaller = (p: Pick<Pedido, 'estado_general'>) =>
  (ESTADOS_OPERATIVOS as readonly EstadoGeneral[]).includes(p.estado_general)

export const conProblema = (p: { partidas_pedido: Pick<PartidaPedido, 'estado_produccion'>[] }) =>
  p.partidas_pedido.some((x) => x.estado_produccion === 'pausado_con_problema')

/** Ningún producto por hacer. */
export const todoTerminado = (p: { partidas_pedido: Pick<PartidaPedido, 'estado_produccion'>[] }) =>
  p.partidas_pedido.length > 0 && p.partidas_pedido.every((x) => x.estado_produccion === 'terminado')

/** Falta diseño, piezas o nombres en algún producto sin terminar. */
export const conPendientes = (p: PedidoCola) =>
  p.partidas_pedido.some(
    (x) =>
      x.estado_produccion !== 'terminado' &&
      (x.estado_arte !== 'listo' || x.estado_piezas !== 'completo_en_taller' || x.nombres_esperados !== null),
  )

/** Pasó su fecha de entrega y sigue pendiente. */
export const vencido = (p: PedidoCola) =>
  !sinPrisa(p.estado_general) && p.fecha_compromiso !== null && diasDesde(p.fecha_compromiso) > 0

/** El encargado tiene algo que resolver, y no solo esperar a que se trabaje. */
export const necesitaAtencion = (p: PedidoCola) =>
  conProblema(p) ||
  p.tiene_cambios_pendientes ||
  p.fecha_compromiso === null ||
  vencido(p) ||
  p.partidas_pedido.length === 0 ||
  (p.estado_general !== 'listo_entrega' && (conPendientes(p) || todoTerminado(p)))
