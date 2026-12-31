import { anticipoFaltante, anticipoFaltanteDe, estadoArteDe, estadoPiezasDe, type Borrador } from '@/lib/pedidos'
import { esperadosDe } from '@/lib/nombres'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import type { PartidaPedido, Pedido } from '@/types/database'

type Partida = Pick<PartidaPedido, 'estado_arte' | 'estado_piezas' | 'nombres_esperados'>

/** Lo que falta para poder ponerle fecha y mandarlo al taller. Igual que `faltas_pedido` en la base. */
function faltas(partidas: Partida[], anticipo: number): string[] {
  return [
    anticipo > 0 && 'anticipo',
    partidas.length === 0 && 'al menos un producto',
    partidas.some((p) => p.estado_arte === 'pendiente') && 'diseño',
    partidas.some((p) => p.estado_arte !== 'pendiente' && p.estado_arte !== 'listo') && 'archivo del diseño',
    // Con una parte de las piezas ya se puede empezar.
    partidas.some((p) => p.estado_piezas !== 'completo_en_taller' && p.estado_piezas !== 'recibido_parcial') && 'piezas',
    partidas.some((p) => p.nombres_esperados !== null) && 'lista de nombres',
  ].filter((x) => x !== false)
}

export function faltasDe(p: {
  partidas_pedido: Partida[]
  clientes: { credito_autorizado: boolean } | null
  pedidos_financiero: { anticipo_requerido: number; anticipo_pagado: number } | null
}): string[] {
  const f = p.pedidos_financiero
  return faltas(p.partidas_pedido, f ? anticipoFaltante(f.anticipo_requerido, f.anticipo_pagado, !!p.clientes?.credito_autorizado) : 0)
}

/** Lo mismo, con lo que se está capturando en el asistente. */
export function faltasDeBorrador(b: Borrador, disenos: DisenoConDetalle[], cobra: boolean): string[] {
  return faltas(
    b.partidas.map((p) => ({
      estado_arte: estadoArteDe(p, disenos),
      estado_piezas: estadoPiezasDe(p),
      nombres_esperados: p.ubicaciones.some((u) => u.tipo === 'nombres') ? esperadosDe(p) : null,
    })),
    cobra ? anticipoFaltanteDe(b) : 0,
  )
}

/** Aprobado, pero todavía no es del taller. */
export const porCompletar = (p: Pick<Pedido, 'estado_general'>) => p.estado_general === 'en_preparacion'
