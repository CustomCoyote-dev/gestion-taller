import { useQuery } from '@tanstack/react-query'
import { cambiarEstado, registrarEvento } from '@/hooks/use-pedidos'
import { SOLICITUD, type SolicitudConAutores } from '@/hooks/use-solicitudes'
import { compararCola, ESTADOS_OPERATIVOS, exigeTodoTerminado } from '@/lib/cola'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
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
  | 'ubicacion'
  | 'diseno_id'
  | 'ancho_solicitado'
  | 'alto_solicitado'
  | 'unidad_medida'
  | 'instrucciones_especificas'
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
  operario: { nombre_completo: string } | null
  ubicaciones_partida: UbicacionPizarron[]
}

export type PedidoPizarron = Pedido & {
  clientes: Pick<Cliente, 'nombre_contacto' | 'nombre_empresa'> | null
  partidas_pedido: PartidaPizarron[]
  /** Solo eventos `alerta_problema`, del más reciente al más antiguo. */
  bitacora_actividad: Pick<BitacoraActividad, 'mensaje' | 'datos_nuevos' | 'creado_en'>[]
  /** Solo las que faltan por revisar. */
  solicitudes_cambio: SolicitudConAutores[]
}

/** Sin datos económicos. Se actualiza solo: el tablero suele quedarse abierto en el taller. */
export function usePizarron(conEntregados: boolean) {
  return useQuery({
    queryKey: ['pizarron', conEntregados],
    refetchInterval: 30_000,
    queryFn: async ({ signal }) => {
      const estados: EstadoGeneral[] = [...ESTADOS_OPERATIVOS, ...(conEntregados ? (['entregado'] as const) : [])]
      const pedidos = await traerTodo<PedidoPizarron>((desde, hasta) =>
        supabase
          .from('pedidos')
          .select(
            `*,
             clientes(nombre_contacto, nombre_empresa),
             bitacora_actividad(mensaje, datos_nuevos, creado_en),
             solicitudes_cambio(${SOLICITUD}),
             partidas_pedido(*,
               operario:perfiles_usuarios!partidas_pedido_operario_asignado_id_fkey(nombre_completo),
               ubicaciones_partida(id, ubicacion, diseno_id, ancho_solicitado, alto_solicitado, unidad_medida, instrucciones_especificas,
                 disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
                   vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(numero_version, archivo_produccion_path),
                   envios:versiones_diseno!versiones_diseno_diseno_id_fkey(fecha_envio_ponchador))))`,
          )
          // El RLS deja a admin ver los eliminados: hay que excluirlos aquí.
          .is('eliminado_en', null)
          .is('partidas_pedido.eliminado_en', null)
          .in('estado_general', estados)
          .eq('bitacora_actividad.tipo_evento', 'alerta_problema')
          .eq('solicitudes_cambio.estado', 'pendiente_revisar')
          .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
          .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.envios.estado_ponchador', 'enviado')
          .is('partidas_pedido.ubicaciones_partida.disenos_boveda.envios.archivo_produccion_path', null)
          .order('fecha_compromiso')
          .order('id')
          .order('creado_en', { referencedTable: 'bitacora_actividad', ascending: false })
          .order('creado_en', { referencedTable: 'solicitudes_cambio' })
          .order('creado_en', { referencedTable: 'partidas_pedido' })
          .order('id', { referencedTable: 'partidas_pedido' })
          .order('id', { referencedTable: 'partidas_pedido.ubicaciones_partida' })
          .range(desde, hasta)
          .abortSignal(signal)
          .overrideTypes<PedidoPizarron[], { merge: false }>(),
      )
      return pedidos.sort(compararCola)
    },
  })
}

// --- Filtros de un clic --------------------------------------------------------
const enVerde = (p: PartidaPedido) => p.estado_arte === 'listo' && p.estado_piezas === 'completo_en_taller'

export const FILTROS = [
  { clave: 'todos', texto: 'Todos', pasa: () => true },
  {
    clave: 'listos',
    texto: 'Listos para producir',
    // Incluye pedidos ya en producción que tengan otra partida en verde sin iniciar.
    pasa: (p: PedidoPizarron) =>
      p.estado_general === 'listo_para_producir' ||
      p.partidas_pedido.some((x) => enVerde(x) && x.estado_produccion === 'en_espera'),
  },
  {
    clave: 'ponchador',
    texto: 'Esperando ponchador',
    pasa: (p: PedidoPizarron) => p.partidas_pedido.some((x) => x.estado_arte === 'en_ponchador'),
  },
  {
    clave: 'piezas',
    texto: 'Esperando piezas',
    pasa: (p: PedidoPizarron) => p.partidas_pedido.some((x) => x.estado_piezas !== 'completo_en_taller'),
  },
  {
    clave: 'retrasados',
    texto: 'Retrasados',
    pasa: (p: PedidoPizarron) =>
      (!sinPrisa(p.estado_general) && diasDesde(p.fecha_compromiso) > 0) ||
      (p.estado_general !== 'entregado' &&
        p.partidas_pedido.some((x) =>
          x.ubicaciones_partida.some(
            (u) => (diasConPonchador(x.estado_arte, u.disenos_boveda?.envios) ?? 0) > DIAS_PONCHADOR,
          ),
        )),
  },
  {
    clave: 'bordado',
    texto: 'Bordado',
    pasa: (p: PedidoPizarron) => p.partidas_pedido.some((x) => x.estacion_asignada === 'bordado'),
  },
  {
    clave: 'laser',
    texto: 'Láser',
    pasa: (p: PedidoPizarron) => p.partidas_pedido.some((x) => x.estacion_asignada === 'laser'),
  },
  {
    clave: 'vinil',
    texto: 'Corte de vinil',
    pasa: (p: PedidoPizarron) => p.partidas_pedido.some((x) => x.estacion_asignada === 'vinil'),
  },
  {
    clave: 'problemas',
    texto: 'Urgentes / Con alerta',
    pasa: (p: PedidoPizarron) =>
      p.prioridad === 'urgente' ||
      p.tiene_cambios_pendientes ||
      p.partidas_pedido.some((x) => x.estado_produccion === 'pausado_con_problema'),
  },
] as const

export type ClaveFiltro = (typeof FILTROS)[number]['clave']

// --- Cambios ---------------------------------------------------------------------
export async function actualizarPedido(
  id: string,
  cambios: Pick<Database['public']['Tables']['pedidos']['Update'], 'prioridad' | 'orden_cola'>,
) {
  const { error } = await supabase.from('pedidos').update(cambios).eq('id', id).select('id').single()
  if (error) throw error
}

export async function asignarOperario(partidaId: string, operarioId: string | null) {
  const { error } = await supabase
    .from('partidas_pedido')
    .update({ operario_asignado_id: operarioId })
    .eq('id', partidaId)
    .select('id')
    .single()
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
      mensaje: `Arte y piezas en verde. El pedido pasó a “${ETIQUETA_ESTADO[estado]}”.`,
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
