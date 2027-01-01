import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { PARTICIPANTES, type Participante } from '@/hooks/use-participantes'
import type { NombresCliente } from '@/lib/clientes'
import { compararCola, ESTADOS_OPERATIVOS } from '@/lib/cola'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type { AvanceTaller, ClaveAvance, Database, DisenoBoveda, PartidaPedido, Pedido, UbicacionPartida, VersionDiseno } from '@/types/database'

// PRIVACIDAD: lo que usa el operario nunca consulta clientes, clientes_fiscales,
// pedidos_financiero, partidas_precios ni pagos_pedido, sea cual sea el rol.
// Por eso se piden columnas por nombre y no se reutilizan las consultas de Pedidos.

type PedidoTaller = Pick<
  Pedido,
  'id' | 'folio' | 'fecha_compromiso' | 'prioridad' | 'estado_general' | 'tiene_cambios_pendientes' | 'version_orden'
>

const COLUMNAS = 'id, folio, fecha_compromiso, prioridad, estado_general, tiene_cambios_pendientes, version_orden' as const

const PRODUCTOS =
  'partidas_pedido(id, tipo_producto, marca, modelo, servicio, cantidad_total_piezas, estado_produccion, estado_arte, estado_piezas, nombres_esperados)' as const

/** Con todos sus productos: que nadie crea que un pedido es solo el que tiene enfrente. */
export type PedidoDelTaller = PedidoTaller & {
  participantes_pedido: Participante[]
  partidas_pedido: (Pick<
    PartidaPedido,
    | 'id'
    | 'tipo_producto'
    | 'servicio'
    | 'cantidad_total_piezas'
    | 'estado_produccion'
    | 'estado_arte'
    | 'estado_piezas'
    | 'nombres_esperados'
  > & { marca?: string | null; modelo?: string | null })[]
}

/** Todos los pedidos del taller, en orden de entrega. Es la lista del operario. */
export function useColaTaller(activa = true) {
  return useQuery({
    queryKey: ['taller', 'cola'],
    enabled: activa,
    refetchInterval: 30_000,
    queryFn: async ({ signal }) => {
      const pedidos = await traerTodo<PedidoDelTaller>((desde, hasta) =>
        supabase
          .from('pedidos')
          .select(`${COLUMNAS}, ${PARTICIPANTES}, ${PRODUCTOS}`)
          .is('eliminado_en', null)
          .is('partidas_pedido.eliminado_en', null)
          .in('estado_general', ESTADOS_OPERATIVOS)
          .order('fecha_compromiso')
          .order('id')
          .order('creado_en', { referencedTable: 'partidas_pedido' })
          .order('id', { referencedTable: 'partidas_pedido' })
          .order('creado_en', { referencedTable: 'participantes_pedido' })
          .range(desde, hasta)
          .abortSignal(signal)
          .overrideTypes<PedidoDelTaller[], { merge: false }>(),
      )
      return pedidos.filter((p) => p.partidas_pedido.length > 0).sort(compararCola)
    },
  })
}

export type PedidoPorPreparar = Database['public']['Functions']['pedidos_por_preparar']['Returns'][number]

/** Por RPC: Taller no lee los pedidos por completar, solo lo que puede adelantar de ellos. */
export function usePorPreparar(activa: boolean) {
  return useQuery({
    queryKey: ['taller', 'por-preparar'],
    enabled: activa,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.rpc('pedidos_por_preparar').abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

/** Lo agendado que todavía no llega al taller, con la forma que usa `cargaPorDia`. */
export function useCargaPorPreparar(activa: boolean) {
  return useQuery({
    queryKey: ['taller', 'carga-por-preparar'],
    enabled: activa,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.rpc('carga_por_preparar').abortSignal(signal)
      if (error) throw error
      return data.map((x) => ({
        fecha_compromiso: x.fecha_compromiso,
        estado_general: 'en_preparacion' as const,
        partidas_pedido: [{ cantidad_total_piezas: x.piezas }],
      }))
    },
  })
}

export function usePedidoTaller(id: string) {
  return useQuery({
    queryKey: ['taller', 'pedido', id],
    // Varias personas pueden trabajar el mismo pedido a la vez.
    refetchInterval: 20_000,
    queryFn: async ({ signal }): Promise<PedidoDelTaller | null> => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null
      const { data, error } = await supabase
        .from('pedidos')
        .select(`${COLUMNAS}, ${PARTICIPANTES}, ${PRODUCTOS}`)
        .eq('id', id)
        .is('eliminado_en', null)
        .not('estado_general', 'in', '(cotizacion,cancelado)')
        .is('partidas_pedido.eliminado_en', null)
        .order('creado_en', { referencedTable: 'partidas_pedido' })
        .order('id', { referencedTable: 'partidas_pedido' })
        .order('creado_en', { referencedTable: 'participantes_pedido' })
        .abortSignal(signal)
        .maybeSingle()
        .overrideTypes<PedidoDelTaller, { merge: false }>()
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
          | 'estado_ponchador'
          | 'conteo_puntadas'
          | 'secuencia_hilos'
          | 'perfil_material_parametros'
          | 'notas_tecnicas'
        >[]
      })
    | null
}

export type Trabajo = PartidaPedido & { pedidos: PedidoDelTaller; ubicaciones_partida: UbicacionTrabajo[] }

export function useTrabajo(id: string) {
  return useQuery({
    queryKey: ['taller', 'trabajo', id],
    refetchInterval: 20_000,
    queryFn: async ({ signal }): Promise<Trabajo | null> => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null
      const { data, error } = await supabase
        .from('partidas_pedido')
        .select(
          `*, pedidos!inner(${COLUMNAS}, ${PARTICIPANTES}, ${PRODUCTOS}),
           ubicaciones_partida(*,
             disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
               vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(id, numero_version, archivo_produccion_path,
                 archivo_produccion_nombre, vista_previa_path, estado_ponchador, conteo_puntadas, secuencia_hilos,
                 perfil_material_parametros, notas_tecnicas)))`,
        )
        .eq('id', id)
        .is('eliminado_en', null)
        .is('pedidos.eliminado_en', null)
        .is('pedidos.partidas_pedido.eliminado_en', null)
        .eq('ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
        .order('id', { referencedTable: 'ubicaciones_partida' })
        .order('creado_en', { referencedTable: 'pedidos.partidas_pedido' })
        .order('id', { referencedTable: 'pedidos.partidas_pedido' })
        .order('creado_en', { referencedTable: 'pedidos.participantes_pedido' })
        .abortSignal(signal)
        .maybeSingle()
        .overrideTypes<Trabajo, { merge: false }>()
      if (error) throw error
      return data
    },
  })
}

/** Nombre y empresa por pedido, únicamente con la RPC: el operario no lee la tabla de clientes. */
export async function clientesDelTaller(signal: AbortSignal): Promise<Record<string, NombresCliente>> {
  const filas = await traerTodo((desde, hasta) =>
    supabase.rpc('clientes_de_mis_partidas').order('pedido_id').range(desde, hasta).abortSignal(signal),
  )
  return Object.fromEntries(filas.map((c) => [c.pedido_id, c]))
}

/** Solo responde al operario; admin y encargado consultan el cliente en el pedido. */
export function useClientesDelTaller() {
  const { rol } = usePerfil()
  return useQuery({
    queryKey: ['taller', 'clientes'],
    enabled: rol === 'operario',
    queryFn: ({ signal }) => clientesDelTaller(signal),
  })
}

/** Por RPC: el operario no lee la bitácora. Solo llega el último “Pendiente por…”. */
export function useMotivoPausa(partidaId: string, enPausa: boolean) {
  return useQuery({
    queryKey: ['taller', 'motivo', partidaId],
    enabled: enPausa,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.rpc('motivo_pausa', { p_partida_id: partidaId }).abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

function useRefrescarTrabajo() {
  const queryClient = useQueryClient()
  // Admin y encargado también tienen abiertas las pantallas de pedidos.
  return () =>
    Promise.all(
      ['taller', 'pedidos', 'pedido', 'bitacora'].map((clave) => queryClient.invalidateQueries({ queryKey: [clave] })),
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
      toast.success(Object.keys(faltan).length > 0 ? 'Se guardó lo que falta' : 'Piezas completas'),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: refrescar,
  })
}

export function usePendientePor(partidaId: string) {
  const refrescar = useRefrescarTrabajo()
  return useMutation({
    mutationFn: async ({ motivo, pausar }: { motivo: string; pausar: boolean }) => {
      const { error } = await supabase.rpc('pendiente_por', { p_partida_id: partidaId, p_motivo: motivo, p_pausar: pausar })
      if (error) throw error
    },
    onSuccess: (_, { pausar }) =>
      toast.success(pausar ? 'Se avisó a tienda. El trabajo quedó en pausa' : 'Se avisó a tienda. Puedes seguir'),
    onSettled: refrescar,
  })
}

/** Empieza o continúa. Con una pantalla atrasada no reabre lo que alguien ya terminó. */
export function useEmpezar(partidaId: string) {
  const refrescar = useRefrescarTrabajo()
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from('partidas_pedido')
        .update({ estado_produccion: 'en_proceso' })
        .eq('id', partidaId)
        .in('estado_produccion', ['en_espera', 'pausado_con_problema'])
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new ErrorUsuario('Alguien más ya cambió este trabajo. Revisa cómo va')
    },
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: refrescar,
  })
}

export function useCompletarCodigo(partidaId: string) {
  const queryClient = useQueryClient()
  const refrescar = useRefrescarTrabajo()
  return useMutation({
    mutationFn: async (h: { versionId: string; orden: number; color: string; codigo: string }) => {
      const { error } = await supabase.rpc('completar_codigo_madeira', {
        p_partida_id: partidaId,
        p_version_id: h.versionId,
        p_orden: h.orden,
        p_color: h.color,
        p_codigo: h.codigo,
      })
      if (error) throw error
    },
    onSuccess: (_, h) => toast.success(`Código ${h.codigo} guardado en ${h.color}`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => Promise.all([refrescar(), queryClient.invalidateQueries({ queryKey: ['versiones'] })]),
  })
}
