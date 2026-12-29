import { cambiarEstado, entregarPedido, registrarEvento } from '@/hooks/use-pedidos'
import { exigeTodoTerminado } from '@/lib/cola'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { plural } from '@/lib/texto'
import type { EstadoGeneral, PartidaPedido, Pedido, Prioridad } from '@/types/database'

// Lo que admin y encargado mueven a mano en un pedido del taller.

export async function cambiarPrioridad(id: string, prioridad: Prioridad) {
  const { error } = await supabase.from('pedidos').update({ prioridad }).eq('id', id).select('id').single()
  if (error) throw error
}

type Semaforos = Pick<PartidaPedido, 'estado_arte' | 'estado_piezas' | 'cantidad_piezas_recibidas' | 'notas_recepcion'>

/** Guarda los semáforos y devuelve el estado del pedido: la base puede haberlo promovido. */
export async function actualizarSemaforos(
  pedido: Pick<Pedido, 'id' | 'estado_general'>,
  partidaId: string,
  cambios: Semaforos,
  usuarioId: string,
): Promise<{ estado: EstadoGeneral; promovido: boolean }> {
  // Se lee justo antes: la pantalla puede tener un estado viejo.
  const antes = await estadoDe(pedido.id)
  const { error } = await supabase.from('partidas_pedido').update(cambios).eq('id', partidaId).select('id').single()
  if (error) throw error
  const estado = await estadoDe(pedido.id)
  const promovido = antes === 'en_preparacion' && estado === 'listo_para_producir'
  if (promovido) {
    await registrarEvento({
      pedido_id: pedido.id,
      usuario_id: usuarioId,
      tipo_evento: 'cambio_estado',
      mensaje: `Diseño y piezas en verde. El pedido pasó a “${ETIQUETA_ESTADO[estado]}”.`,
      datos_anteriores: { estado_general: antes },
      datos_nuevos: { estado_general: estado, partida_id: partidaId },
    })
  }
  return { estado, promovido }
}

async function estadoDe(pedidoId: string): Promise<EstadoGeneral> {
  const { data, error } = await supabase.from('pedidos').select('estado_general').eq('id', pedidoId).single()
  if (error) throw error
  return data.estado_general
}

/** Avanza el pedido y lo registra. La base también exige la regla 4.3; aquí se explica cuántos faltan. */
export async function avanzarPedido(pedido: Pick<Pedido, 'id' | 'estado_general'>, nuevo: EstadoGeneral, usuarioId: string) {
  if (nuevo === 'entregado') return entregarPedido(pedido.id)
  if (exigeTodoTerminado(nuevo)) {
    const { count, error } = await supabase
      .from('partidas_pedido')
      .select('id', { count: 'exact', head: true })
      .eq('pedido_id', pedido.id)
      .is('eliminado_en', null)
      .neq('estado_produccion', 'terminado')
    if (error) throw error
    if (count === null || count > 0) {
      throw new ErrorUsuario(
        `No puede pasar a “${ETIQUETA_ESTADO[nuevo]}”: ${count === 1 ? 'falta' : 'faltan'} ${plural(count ?? 0, 'producto')} por terminar`,
      )
    }
  }
  await cambiarEstado(pedido, { estado_general: nuevo })
  await registrarEvento({
    pedido_id: pedido.id,
    usuario_id: usuarioId,
    tipo_evento: 'cambio_estado',
    mensaje: `El pedido pasó de “${ETIQUETA_ESTADO[pedido.estado_general]}” a “${ETIQUETA_ESTADO[nuevo]}”.`,
    datos_anteriores: { estado_general: pedido.estado_general },
    datos_nuevos: { estado_general: nuevo },
  })
}
