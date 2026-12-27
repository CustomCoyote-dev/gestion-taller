import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { compararCola, ESTADOS_OPERATIVOS } from '@/lib/cola'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type { AvanceTaller, ClaveAvance, Cliente, DisenoBoveda, PartidaPedido, Pedido, UbicacionPartida, VersionDiseno } from '@/types/database'

// PRIVACIDAD: el Modo Taller nunca consulta clientes, clientes_fiscales,
// pedidos_financiero, partidas_precios ni pagos_pedido, sea cual sea el rol.
// Por eso se piden columnas por nombre y no se reutilizan las consultas de Pedidos.

type PedidoTaller = Pick<
  Pedido,
  'id' | 'folio' | 'fecha_compromiso' | 'prioridad' | 'orden_cola' | 'estado_general' | 'tiene_cambios_pendientes' | 'version_orden'
>

const PEDIDO = 'pedidos!inner(id, folio, fecha_compromiso, prioridad, orden_cola, estado_general, tiene_cambios_pendientes, version_orden)' as const

export type TrabajoResumen = Pick<
  PartidaPedido,
  | 'id'
  | 'tipo_producto'
  | 'estacion_asignada'
  | 'cantidad_total_piezas'
  | 'estado_produccion'
  | 'estado_arte'
  | 'estado_piezas'
  | 'operario_asignado_id'
  | 'nombres_esperados'
> & { pedidos: PedidoTaller }

const RESUMEN =
  `id, tipo_producto, estacion_asignada, cantidad_total_piezas, estado_produccion, estado_arte, estado_piezas,
   operario_asignado_id, nombres_esperados, ${PEDIDO}` as const

/**
 * Con `operarioId`, solo los suyos. Con `null`, todos los que siguen en el taller, también sin
 * asignar: es para admin y encargado, porque el RLS limita al operario a los que tiene asignados.
 */
export function useTrabajos(terminados: boolean, operarioId: string | null) {
  return useQuery({
    queryKey: ['taller', 'lista', terminados, operarioId],
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const trabajos = await traerTodo<TrabajoResumen>((desde, hasta) => {
        let consulta = supabase
          .from('partidas_pedido')
          .select(RESUMEN)
          .is('eliminado_en', null)
          .is('pedidos.eliminado_en', null)
          .in('pedidos.estado_general', [...ESTADOS_OPERATIVOS, 'entregado'])
        if (operarioId) consulta = consulta.eq('operario_asignado_id', operarioId)
        consulta = terminados
          ? consulta.eq('estado_produccion', 'terminado')
          : consulta.neq('estado_produccion', 'terminado')
        return consulta
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal)
          .overrideTypes<TrabajoResumen[], { merge: false }>()
      })
      trabajos.sort((a, b) => compararCola(a.pedidos, b.pedidos))
      // De lo terminado interesa primero lo último.
      return terminados ? trabajos.reverse() : trabajos
    },
  })
}

/** Trabajos del operario en un pedido, para abrirlos desde el QR impreso. */
export function useMisTrabajosDePedido(pedidoId: string, operarioId: string) {
  return useQuery({
    queryKey: ['taller', 'qr', pedidoId, operarioId],
    // Decide una redirección: nunca con una respuesta guardada de antes.
    gcTime: 0,
    queryFn: async ({ signal }): Promise<TrabajoResumen[]> => {
      if (!/^[0-9a-f-]{36}$/i.test(pedidoId)) return []
      const { data, error } = await supabase
        .from('partidas_pedido')
        .select(RESUMEN)
        .eq('pedido_id', pedidoId)
        .eq('operario_asignado_id', operarioId)
        .is('eliminado_en', null)
        .is('pedidos.eliminado_en', null)
        .order('creado_en')
        .order('id')
        .abortSignal(signal)
        .overrideTypes<TrabajoResumen[], { merge: false }>()
      if (error) throw error
      return data
    },
  })
}

export type UbicacionTrabajo = UbicacionPartida & {
  disenos_boveda:
    | (Pick<DisenoBoveda, 'nombre_diseno' | 'imagen_referencia_path'> & {
        vigentes: Pick<
          VersionDiseno,
          | 'id'
          | 'numero_version'
          | 'archivo_produccion_path'
          | 'archivo_produccion_nombre'
          | 'vista_previa_path'
          | 'conteo_puntadas'
          | 'secuencia_hilos'
          | 'perfil_material_parametros'
          | 'notas_tecnicas'
        >[]
      })
    | null
}

export type Trabajo = PartidaPedido & { pedidos: PedidoTaller; ubicaciones_partida: UbicacionTrabajo[] }

export function useTrabajo(id: string) {
  return useQuery({
    queryKey: ['taller', 'trabajo', id],
    refetchInterval: 60_000,
    queryFn: async ({ signal }): Promise<Trabajo | null> => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null
      const { data, error } = await supabase
        .from('partidas_pedido')
        .select(
          `*, ${PEDIDO},
           ubicaciones_partida(*,
             disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
               vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(id, numero_version, archivo_produccion_path,
                 archivo_produccion_nombre, vista_previa_path, conteo_puntadas, secuencia_hilos,
                 perfil_material_parametros, notas_tecnicas)))`,
        )
        .eq('id', id)
        .is('eliminado_en', null)
        .is('pedidos.eliminado_en', null)
        .eq('ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
        .order('id', { referencedTable: 'ubicaciones_partida' })
        .abortSignal(signal)
        .maybeSingle()
        .overrideTypes<Trabajo, { merge: false }>()
      if (error) throw error
      return data
    },
  })
}

type ClienteTrabajo = Pick<Cliente, 'nombre_contacto' | 'nombre_empresa'>

/**
 * Nombre y empresa por pedido, únicamente con la RPC. Solo responde al operario;
 * admin y encargado consultan el cliente en el pedido.
 */
export function useClientesDeMisPartidas() {
  const { rol } = usePerfil()
  return useQuery({
    queryKey: ['taller', 'clientes'],
    enabled: rol === 'operario',
    queryFn: async ({ signal }): Promise<Record<string, ClienteTrabajo>> => {
      const { data, error } = await supabase.rpc('clientes_de_mis_partidas').abortSignal(signal)
      if (error) throw error
      return Object.fromEntries(data.map((c) => [c.pedido_id, c]))
    },
  })
}

function useRefrescarTrabajo() {
  const queryClient = useQueryClient()
  // Admin y encargado también tienen abiertas las pantallas de pedidos.
  return () =>
    Promise.all(
      ['taller', 'pizarron', 'pedido', 'bitacora'].map((clave) => queryClient.invalidateQueries({ queryKey: [clave] })),
    )
}

/** Solo las columnas que `trg_seguridad_partidas` permite al operario. */
type Avance = Partial<
  Pick<PartidaPedido, 'estado_produccion' | 'primera_pieza_verificada' | 'merma_piezas' | 'notas_merma'>
>

export function useAvance(partidaId: string) {
  const refrescar = useRefrescarTrabajo()
  return useMutation({
    mutationFn: async ({ cambios }: { cambios: Avance; aviso: string }) => {
      const { error } = await supabase.from('partidas_pedido').update(cambios).eq('id', partidaId).select('id').single()
      if (error) throw error
    },
    onSuccess: (_, { aviso }) => toast.success(aviso),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: refrescar,
  })
}

/** Marca o desmarca bordados y nombres. Se ve al instante: los nombres se marcan muy seguido. */
export function useMarcarAvance(partidaId: string) {
  const queryClient = useQueryClient()
  const refrescar = useRefrescarTrabajo()
  const clave = ['taller', 'trabajo', partidaId]
  const mutationKey = ['avance-taller', partidaId]
  return useMutation({
    mutationKey,
    // En fila: marcar y desmarcar el mismo renglón llega en ese orden.
    scope: { id: `avance-${partidaId}` },
    mutationFn: async (cambios: Record<string, true | null>) => {
      const { error } = await supabase.rpc('guardar_avance_taller', { p_partida_id: partidaId, p_cambios: cambios })
      if (error) throw error
    },
    onMutate: async (cambios) => {
      await queryClient.cancelQueries({ queryKey: clave })
      queryClient.setQueryData<Trabajo | null>(clave, (t) => {
        if (!t) return t
        const avance: AvanceTaller = { ...t.avance_taller }
        for (const [clave, valor] of Object.entries(cambios) as [ClaveAvance, true | null][]) {
          if (valor) avance[clave] = valor
          else delete avance[clave]
        }
        return { ...t, avance_taller: avance }
      })
    },
    onError: (error) => toast.error(mensajeError(error)),
    // Solo tras el último toque: si no, la respuesta de uno borraría por un momento el siguiente.
    onSettled: () => (queryClient.isMutating({ mutationKey }) === 1 ? refrescar() : undefined),
  })
}

export function useContarPiezas(partidaId: string) {
  const refrescar = useRefrescarTrabajo()
  return useMutation({
    mutationFn: async (faltan: Record<string, number>) => {
      const { error } = await supabase.rpc('contar_piezas_taller', { p_partida_id: partidaId, p_faltan: faltan })
      if (error) throw error
    },
    onSuccess: (_, faltan) =>
      toast.success(Object.keys(faltan).length > 0 ? 'Se guardó lo que falta. El encargado ya puede verlo' : 'Piezas completas'),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: refrescar,
  })
}

export function useReportarProblema(partidaId: string) {
  const refrescar = useRefrescarTrabajo()
  return useMutation({
    mutationFn: async (motivo: string) => {
      const { error } = await supabase.rpc('reportar_problema_partida', { p_partida_id: partidaId, p_motivo: motivo })
      if (error) throw error
    },
    onSuccess: () => toast.success('Se avisó al encargado. El trabajo quedó en pausa'),
    onSettled: refrescar,
  })
}
