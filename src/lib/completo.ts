import { anticipoFaltante, anticipoFaltanteDe, estadoArteDe, estadoPiezasDe, totalPiezas, type Borrador } from '@/lib/pedidos'
import { esperadosDe } from '@/lib/nombres'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import type { PartidaPedido, Pedido, Servicio } from '@/types/database'

type Partida = Pick<PartidaPedido, 'servicio' | 'estado_arte' | 'estado_piezas' | 'nombres_esperados'>

const ARCHIVO: Record<Servicio, string> = { bordado: 'ponchado', laser: 'archivo de láser', vinil: 'archivo de corte' }

/** Lo que falta para poder ponerle fecha y mandarlo al taller. Igual que `faltas_pedido` en la base. */
function faltas(partidas: Partida[], anticipo: number): string[] {
  return [
    anticipo > 0 && 'anticipo',
    partidas.length === 0 && 'al menos un producto',
    partidas.some((p) => p.estado_arte === 'pendiente') && 'diseño',
    ...new Set(partidas.filter((p) => p.estado_arte !== 'pendiente' && p.estado_arte !== 'listo').map((p) => ARCHIVO[p.servicio])),
    // Con una parte de las piezas ya se puede empezar.
    partidas.some((p) => p.estado_piezas !== 'completo_en_taller' && p.estado_piezas !== 'recibido_parcial') && 'piezas',
    partidas.some((p) => p.nombres_esperados !== null) && 'lista de nombres',
  ].filter((x) => x !== false)
}

type ConAnticipo = {
  clientes: { credito_autorizado: boolean } | null
  pedidos_financiero: { anticipo_requerido: number; anticipo_pagado: number } | null
}

/** Anticipo sin cubrir, en cualquier estado. */
export function anticipoDe({ pedidos_financiero: f, clientes }: ConAnticipo): number {
  return f ? anticipoFaltante(f.anticipo_requerido, f.anticipo_pagado, !!clientes?.credito_autorizado) : 0
}

export const faltasDe = (p: ConAnticipo & { partidas_pedido: Partida[] }): string[] => faltas(p.partidas_pedido, anticipoDe(p))

/** Lo mismo, con lo que se está capturando en el asistente. */
export function faltasDeBorrador(b: Borrador, disenos: DisenoConDetalle[], cobra: boolean): string[] {
  return faltas(
    b.partidas.map((p) => ({
      servicio: p.servicio,
      estado_arte: estadoArteDe(p, disenos),
      estado_piezas: estadoPiezasDe(p),
      nombres_esperados: p.ubicaciones.some((u) => u.tipo === 'nombres') ? esperadosDe(p, totalPiezas(p)) : null,
    })),
    cobra ? anticipoFaltanteDe(b) : 0,
  )
}

/** Aprobado, pero todavía no es del taller. */
export const porCompletar = (p: Pick<Pedido, 'estado_general'>) => p.estado_general === 'en_preparacion'
