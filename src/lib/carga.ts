import { sumarDias } from '@/lib/agenda'
import { agendado } from '@/lib/cola'
import { diaLocal, hoy } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import type { PartidaPedido, Pedido } from '@/types/database'

type ConPiezas = { partidas_pedido: Pick<PartidaPedido, 'cantidad_total_piezas'>[] }
export type CargaDia = { pedidos: number; piezas: number }

export const SIN_CARGA: CargaDia = { pedidos: 0, piezas: 0 }

export const piezasDe = (p: ConPiezas) => p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0)

/** Pedidos y piezas agendados cada día, también los que todavía no llegan al taller. */
export function cargaPorDia(pedidos: (Pick<Pedido, 'fecha_compromiso' | 'estado_general'> & ConPiezas)[]) {
  const dias = new Map<string, CargaDia>()
  for (const p of pedidos) {
    if (!p.fecha_compromiso || !agendado(p)) continue
    const dia = diaLocal(p.fecha_compromiso)
    const antes = dias.get(dia) ?? SIN_CARGA
    dias.set(dia, { pedidos: antes.pedidos + 1, piezas: antes.piezas + piezasDe(p) })
  }
  return dias
}

export const textoCarga = ({ pedidos, piezas }: CargaDia) =>
  pedidos === 0 ? 'libre' : `${plural(piezas, 'pieza')} en ${plural(pedidos, 'pedido')}`

const CORTO = new Intl.DateTimeFormat('es-MX', { weekday: 'short' })

/** “Hoy”, “Mañana”, “Lun 5”. */
export function diaCorto(dia: string): string {
  if (dia === hoy()) return 'Hoy'
  if (dia === sumarDias(hoy(), 1)) return 'Mañana'
  const nombre = CORTO.format(new Date(`${dia}T12:00:00`)).replace('.', '')
  return `${nombre.charAt(0).toLocaleUpperCase('es-MX')}${nombre.slice(1)} ${Number(dia.slice(8))}`
}
