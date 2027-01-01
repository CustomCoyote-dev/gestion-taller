import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Participante } from '@/hooks/use-participantes'
import type { EntregaConSucursal } from '@/lib/entrega'
import { ErrorUsuario } from '@/lib/errores'
import type { EnvioPonchador } from '@/lib/retraso'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type {
  BitacoraActividad,
  Cliente,
  Database,
  EstadoGeneral,
  PagoPedido,
  PartidaPedido,
  PartidaPrecio,
  Pedido,
  PedidoFinanciero,
  UbicacionPartida,
  UbicacionPrecio,
  VersionDiseno,
} from '@/types/database'

export type PedidoResumen = Pedido & {
  /** `null` si el cliente fue eliminado y el usuario no es admin (RLS). */
  clientes: Pick<Cliente, 'nombre_contacto' | 'nombre_empresa' | 'credito_autorizado'> | null
  partidas_pedido: Pick<
    PartidaPedido,
    | 'id'
    | 'tipo_producto'
    | 'marca'
    | 'modelo'
    | 'servicio'
    | 'cantidad_total_piezas'
    | 'estado_arte'
    | 'estado_piezas'
    | 'nombres_esperados'
    | 'estado_produccion'
  >[]
  participantes_pedido: Participante[]
  pedidos_financiero: Pick<PedidoFinanciero, 'total' | 'saldo_pendiente' | 'anticipo_requerido' | 'anticipo_pagado'> | null
}

export function usePedidos(activa = true) {
  return useQuery({
    queryKey: ['pedidos'],
    enabled: activa,
    // Suele quedarse abierta en el taller y en el mostrador.
    refetchInterval: 60_000,
    queryFn: ({ signal }) =>
      traerTodo<PedidoResumen>((desde, hasta) =>
        supabase
          .from('pedidos')
          .select(
            `*,
             clientes(nombre_contacto, nombre_empresa, credito_autorizado),
             participantes_pedido(usuario_id, perfiles_usuarios(nombre_completo)),
             partidas_pedido(id, tipo_producto, marca, modelo, servicio, cantidad_total_piezas, estado_arte, estado_piezas, nombres_esperados, estado_produccion),
             pedidos_financiero(total, saldo_pendiente, anticipo_requerido, anticipo_pagado)`,
          )
          // El RLS deja a admin ver los eliminados: hay que excluirlos aquí.
          .is('eliminado_en', null)
          .is('partidas_pedido.eliminado_en', null)
          .order('creado_en', { ascending: false })
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal),
      ),
  })
}

type VersionArchivos = Pick<
  VersionDiseno,
  'id' | 'numero_version' | 'archivo_produccion_path' | 'archivo_produccion_nombre' | 'vista_previa_path' | 'estado_ponchador'
>

export type UbicacionDetalle = UbicacionPartida & {
  /** `null`: sin precio capturado. */
  ubicaciones_precios: Pick<UbicacionPrecio, 'precio'> | null
  /** `null` si no se eligió, o si se eliminó de la bóveda y el usuario no es admin. */
  disenos_boveda: {
    nombre_diseno: string
    imagen_referencia_path: string | null
    /** La vigente de hoy: puede ser más nueva que la ligada al levantar el pedido. */
    vigentes: VersionArchivos[]
    /** Las que siguen con el ponchador, sin archivo todavía. */
    envios: EnvioPonchador[]
  } | null
  versiones_diseno: Pick<VersionDiseno, 'id' | 'numero_version'> | null
}

export type PartidaDetalle = PartidaPedido & {
  partidas_precios: PartidaPrecio | null
  ubicaciones_partida: UbicacionDetalle[]
}

export type PedidoDetalle = Pedido & {
  clientes: Pick<
    Cliente,
    'nombre_contacto' | 'nombre_empresa' | 'telefono' | 'direccion_entrega' | 'credito_autorizado'
  > | null
  /** `null`: pedido anterior a la entrega por pedido. */
  pedidos_entrega: EntregaConSucursal | null
  pedidos_financiero: PedidoFinanciero | null
  partidas_pedido: PartidaDetalle[]
  participantes_pedido: Participante[]
}

const ARCHIVOS = 'id, numero_version, archivo_produccion_path, archivo_produccion_nombre, vista_previa_path, estado_ponchador' as const

export function usePedido(id: string) {
  return useQuery({
    queryKey: ['pedido', id],
    // En una PC fija puede quedarse abierto horas.
    refetchInterval: 30_000,
    queryFn: async ({ signal }): Promise<PedidoDetalle | null> => {
      // Una dirección mal escrita no es un error de servidor: el pedido no existe.
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null
      const { data, error } = await supabase
        .from('pedidos')
        .select(
          `*,
           clientes(nombre_contacto, nombre_empresa, telefono, direccion_entrega, credito_autorizado),
           pedidos_entrega(*, sucursales(nombre, direccion)),
           pedidos_financiero(*),
           participantes_pedido(usuario_id, perfiles_usuarios(nombre_completo)),
           partidas_pedido(*,
             partidas_precios(*),
             ubicaciones_partida(*,
               ubicaciones_precios(precio),
               versiones_diseno(id, numero_version),
               disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
                 vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(${ARCHIVOS}),
                 envios:versiones_diseno!versiones_diseno_diseno_id_fkey(fecha_envio_ponchador))))`,
        )
        .eq('id', id)
        .is('eliminado_en', null)
        .is('partidas_pedido.eliminado_en', null)
        .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
        .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.envios.estado_ponchador', 'enviado')
        .is('partidas_pedido.ubicaciones_partida.disenos_boveda.envios.archivo_produccion_path', null)
        .order('creado_en', { referencedTable: 'partidas_pedido' })
        .order('id', { referencedTable: 'partidas_pedido' })
        .order('id', { referencedTable: 'partidas_pedido.ubicaciones_partida' })
        .order('creado_en', { referencedTable: 'participantes_pedido' })
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      return data as PedidoDetalle | null
    },
  })
}

export type PagoConAutor = PagoPedido & { perfiles_usuarios: { nombre_completo: string } | null }

/** Solo admin y tienda: el RLS bloquea esta tabla a los demás. */
export function usePagos(pedidoId: string) {
  return useQuery({
    queryKey: ['pagos', pedidoId],
    refetchInterval: 60_000,
    queryFn: async ({ signal }): Promise<PagoConAutor[]> => {
      const { data, error } = await supabase
        .from('pagos_pedido')
        .select('*, perfiles_usuarios(nombre_completo)')
        .eq('pedido_id', pedidoId)
        .order('creado_en', { ascending: false })
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

export type EventoConAutor = BitacoraActividad & { perfiles_usuarios: { nombre_completo: string } | null }

export function useBitacora(pedidoId: string) {
  return useQuery({
    queryKey: ['bitacora', pedidoId],
    refetchInterval: 60_000,
    queryFn: ({ signal }) =>
      traerTodo<EventoConAutor>((desde, hasta) =>
        supabase
          .from('bitacora_actividad')
          .select('*, perfiles_usuarios(nombre_completo)')
          .eq('pedido_id', pedidoId)
          .order('creado_en', { ascending: false })
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal),
      ),
  })
}

export function useRefrescarPedido() {
  const queryClient = useQueryClient()
  return (id: string) =>
    Promise.all([
      ...['pedidos', 'taller'].map((clave) => queryClient.invalidateQueries({ queryKey: [clave] })),
      ...['pedido', 'pagos', 'bitacora', 'solicitudes'].map((clave) => queryClient.invalidateQueries({ queryKey: [clave, id] })),
    ])
}

/** Lo registra la propia base en la bitácora. */
export async function entregarPedido(id: string) {
  const { error } = await supabase.rpc('entregar_pedido', { p_pedido_id: id })
  if (error) throw error
}

type EventoNuevo = Database['public']['Tables']['bitacora_actividad']['Insert'] & {
  pedido_id: string
  usuario_id: string
}

/** La lee encargado_taller: nunca incluir abonos ni datos fiscales. */
export async function registrarEvento(evento: EventoNuevo) {
  const { error } = await supabase.from('bitacora_actividad').insert(evento)
  if (error) throw error
}

/**
 * Cambia el estado solo si nadie lo cambió antes y devuelve el que quedó: al
 * salir de cotización, la base puede promoverlo a `listo_para_producir`.
 */
export async function cambiarEstado(
  pedido: Pick<Pedido, 'id' | 'estado_general'>,
  cambios: Database['public']['Tables']['pedidos']['Update'],
): Promise<EstadoGeneral> {
  const { data, error } = await supabase
    .from('pedidos')
    .update(cambios)
    .eq('id', pedido.id)
    .eq('estado_general', pedido.estado_general)
    .select('estado_general')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new ErrorUsuario('El pedido cambió mientras lo veías. Revisa su estado actual e inténtalo de nuevo')
  return data.estado_general
}
