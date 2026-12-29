import { useQuery } from '@tanstack/react-query'
import { usePerfil } from '@/contexts/auth-context'
import { PARTICIPANTES, type Participante } from '@/hooks/use-participantes'
import { cambiarEstado, entregarPedido, registrarEvento } from '@/hooks/use-pedidos'
import { SOLICITUD, type SolicitudConAutores } from '@/hooks/use-solicitudes'
import { clientesDelTaller } from '@/hooks/use-taller'
import { compararCola, ESTADOS_OPERATIVOS, exigeTodoTerminado } from '@/lib/cola'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { nombresFaltantes } from '@/lib/nombres'
import { DIAS_PONCHADOR, diasConPonchador, diasDesde, sinPrisa, type EnvioPonchador } from '@/lib/retraso'
import { supabase } from '@/lib/supabase'
import { plural } from '@/lib/texto'
import { traerTodo } from '@/lib/traer-todo'
import type {
  BitacoraActividad,
  Cliente,
  Database,
  EstadoGeneral,
  PartidaPedido,
  Pedido,
  UbicacionPartida,
  VersionDiseno,
} from '@/types/database'

export type UbicacionPizarron = Pick<
  UbicacionPartida,
  | 'id'
  | 'tipo'
  | 'ubicacion'
  | 'diseno_id'
  | 'ancho_solicitado'
  | 'alto_solicitado'
  | 'unidad_medida'
  | 'instrucciones_especificas'
  | 'colores'
> & {
  /** `null` si no se eligió, o si se eliminó de la bóveda y el usuario no es admin. */
  disenos_boveda: {
    nombre_diseno: string
    imagen_referencia_path: string | null
    vigentes: Pick<VersionDiseno, 'numero_version' | 'archivo_produccion_path'>[]
    /** Las que siguen con el ponchador, sin archivo todavía. */
    envios: EnvioPonchador[]
  } | null
}

export type PartidaPizarron = PartidaPedido & {
  ubicaciones_partida: UbicacionPizarron[]
}

export type PedidoPizarron = Pedido & {
  clientes: Pick<Cliente, 'nombre_contacto' | 'nombre_empresa'> | null
  partidas_pedido: PartidaPizarron[]
  participantes_pedido: Participante[]
  /** Solo eventos `alerta_problema`, del más reciente al más antiguo. */
  bitacora_actividad: Pick<BitacoraActividad, 'mensaje' | 'datos_nuevos' | 'creado_en'>[]
  /** Solo las que faltan por revisar. */
  solicitudes_cambio: SolicitudConAutores[]
}

const PARTIDAS = `partidas_pedido(*,
  ubicaciones_partida(id, tipo, ubicacion, colores, diseno_id, ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas,
    disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
      vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(numero_version, archivo_produccion_path),
      envios:versiones_diseno!versiones_diseno_diseno_id_fkey(fecha_envio_ponchador))))` as const

/**
 * Sin datos económicos. Se actualiza solo: el tablero suele quedarse abierto en el taller.
 * `delTaller`: sin clientes, bitácora ni solicitudes, que el operario no puede leer y el Modo
 * Taller no consulta con ningún rol. Al operario el nombre del cliente le llega por RPC.
 */
export function usePizarron(entregados: boolean, { delTaller = false, habilitado = true } = {}) {
  const esOperario = usePerfil().rol === 'operario'
  const limitado = delTaller || esOperario
  return useQuery({
    queryKey: ['pizarron', entregados, limitado],
    enabled: habilitado,
    refetchInterval: 30_000,
    queryFn: async ({ signal }) => {
      const estados: readonly EstadoGeneral[] = entregados ? ['entregado'] : ESTADOS_OPERATIVOS
      const [pedidos, clientes] = await Promise.all([
        traerTodo<PedidoPizarron>((desde, hasta) => {
          const base = supabase.from('pedidos')
          const consulta = limitado
            ? base.select(`*, ${PARTICIPANTES}, ${PARTIDAS}`)
            : base
                .select(
                  `*, ${PARTICIPANTES}, ${PARTIDAS},
                   clientes(nombre_contacto, nombre_empresa),
                   bitacora_actividad(mensaje, datos_nuevos, creado_en),
                   solicitudes_cambio(${SOLICITUD})`,
                )
                .eq('bitacora_actividad.tipo_evento', 'alerta_problema')
                .eq('solicitudes_cambio.estado', 'pendiente_revisar')
                .order('creado_en', { referencedTable: 'bitacora_actividad', ascending: false })
                .order('creado_en', { referencedTable: 'solicitudes_cambio' })
          return (
            consulta
              // El RLS deja a admin ver los eliminados: hay que excluirlos aquí.
              .is('eliminado_en', null)
              .is('partidas_pedido.eliminado_en', null)
              .in('estado_general', estados)
              .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
              .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.envios.estado_ponchador', 'enviado')
              .is('partidas_pedido.ubicaciones_partida.disenos_boveda.envios.archivo_produccion_path', null)
              .order('fecha_compromiso')
              .order('id')
              .order('creado_en', { referencedTable: 'partidas_pedido' })
              .order('id', { referencedTable: 'partidas_pedido' })
              .order('id', { referencedTable: 'partidas_pedido.ubicaciones_partida' })
              .order('creado_en', { referencedTable: 'participantes_pedido' })
              .range(desde, hasta)
              .abortSignal(signal)
              .overrideTypes<PedidoPizarron[], { merge: false }>()
          )
        }),
        esOperario ? clientesDelTaller(signal) : null,
      ])
      if (limitado) {
        for (const p of pedidos) {
          Object.assign(p, { clientes: clientes?.[p.id] ?? null, bitacora_actividad: [], solicitudes_cambio: [] })
        }
      }
      // Lo último en entregarse va primero; lo pendiente, en orden de cola.
      return entregados ? pedidos.reverse() : pedidos.sort(compararCola)
    },
  })
}

// --- Filtros de un clic --------------------------------------------------------
const enVerde = (p: PartidaPedido) => p.estado_arte === 'listo' && p.estado_piezas === 'completo_en_taller'

export const conProblema = (p: PedidoPizarron) =>
  p.partidas_pedido.some((x) => x.estado_produccion === 'pausado_con_problema')

/** Ningún producto por hacer. */
export const todoTerminado = (p: { partidas_pedido: Pick<PartidaPedido, 'estado_produccion'>[] }) =>
  p.partidas_pedido.every((x) => x.estado_produccion === 'terminado')

/** Todavía falta diseño (o el ponchador no termina), piezas o nombres en algún producto. */
export const conPendientes = (p: PedidoPizarron) => p.partidas_pedido.some((x) => !enVerde(x) || nombresFaltantes(x) > 0)

/** Pasó su fecha de entrega y sigue pendiente. */
export const vencido = (p: PedidoPizarron) =>
  !sinPrisa(p.estado_general) && p.fecha_compromiso !== null && diasDesde(p.fecha_compromiso) > 0

/** Qué muestra cada opción del filtro "Situación". Sin elegir ninguna: todo lo que sigue en el taller. */
export const SITUACIONES: { valor: string; texto: string; pasa: (p: PedidoPizarron) => boolean }[] = [
  {
    valor: 'libres',
    texto: 'Nadie lo ha tomado',
    pasa: (p) => p.participantes_pedido.length === 0 && !todoTerminado(p),
  },
  {
    valor: 'listos',
    texto: 'Listos para producir',
    // Incluye pedidos ya en producción que tengan otra partida en verde sin iniciar.
    pasa: (p) =>
      p.estado_general === 'listo_para_producir' ||
      p.partidas_pedido.some((x) => enVerde(x) && x.estado_produccion === 'en_espera'),
  },
  {
    valor: 'ponchador',
    texto: 'Esperando ponchador',
    pasa: (p) => p.partidas_pedido.some((x) => x.estado_arte === 'en_ponchador'),
  },
  {
    valor: 'piezas',
    texto: 'Esperando piezas',
    pasa: (p) => p.partidas_pedido.some((x) => x.estado_piezas !== 'completo_en_taller'),
  },
  {
    valor: 'retrasados',
    texto: 'Retrasados',
    pasa: (p) =>
      vencido(p) ||
      p.partidas_pedido.some((x) =>
        x.ubicaciones_partida.some(
          (u) => (diasConPonchador(x.estado_arte, u.disenos_boveda?.envios) ?? 0) > DIAS_PONCHADOR,
        ),
      ),
  },
  {
    valor: 'problemas',
    texto: 'Urgentes o con alerta',
    pasa: (p) => p.prioridad === 'urgente' || p.tiene_cambios_pendientes || conProblema(p),
  },
  { valor: 'sin_fecha', texto: 'Sin fecha de entrega', pasa: (p) => p.fecha_compromiso === null },
  { valor: 'entregados', texto: 'Entregados', pasa: (p) => p.estado_general === 'entregado' },
]

// --- Cambios ---------------------------------------------------------------------
export async function actualizarPedido(
  id: string,
  cambios: Pick<Database['public']['Tables']['pedidos']['Update'], 'prioridad' | 'orden_cola'>,
) {
  const { error } = await supabase.from('pedidos').update(cambios).eq('id', id).select('id').single()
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
