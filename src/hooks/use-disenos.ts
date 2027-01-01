import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { clientesDeBoveda } from '@/hooks/use-clientes'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type { Cliente, DisenoBoveda, VersionDiseno } from '@/types/database'

type VersionResumen = Pick<
  VersionDiseno,
    | 'id'
  | 'numero_version'
  | 'es_vigente'
  | 'archivo_produccion_path'
  | 'archivo_produccion_nombre'
  | 'vista_previa_path'
  | 'estado_ponchador'
  | 'ancho_valor'
  | 'alto_valor'
>

export type DisenoConDetalle = DisenoBoveda & {
  clientes: Pick<Cliente, 'id' | 'nombre_contacto' | 'nombre_empresa' | 'es_taller'>
  versiones_diseno: VersionResumen[]
}

/** Lo necesario para subirle una versión, sin su cliente. */
export type DisenoSinCliente = Omit<DisenoConDetalle, 'clientes'>

export type VersionConAutor = VersionDiseno & { perfiles_usuarios: { nombre_completo: string } | null }

const VERSIONES =
  'versiones_diseno!versiones_diseno_diseno_id_fkey(id, numero_version, es_vigente, archivo_produccion_path, archivo_produccion_nombre, vista_previa_path, estado_ponchador, ancho_valor, alto_valor)' as const
const DETALLE = `*, clientes!inner(id, nombre_contacto, nombre_empresa, es_taller), ${VERSIONES}` as const

/**
 * PRIVACIDAD: el operario no consulta la tabla `clientes`, ni siquiera anidada.
 * Los nombres salen de la RPC `clientes_de_boveda`.
 */
async function disenosDeOperario(signal: AbortSignal): Promise<DisenoConDetalle[]> {
  const [clientes, disenos] = await Promise.all([
    clientesDeBoveda(signal),
    traerTodo<DisenoSinCliente>((desde, hasta) =>
      supabase
        .from('disenos_boveda')
        .select(`*, ${VERSIONES}`)
        .is('eliminado_en', null)
        .order('nombre_diseno')
        .order('id')
        .range(desde, hasta)
        .abortSignal(signal),
    ),
  ])
  const porId = new Map(clientes.map((c) => [c.id, c]))
  // Sin cliente activo solo puede ser de un trabajo asignado: se abre desde Taller.
  return disenos.flatMap((d) => {
    const cliente = porId.get(d.cliente_id)
    return cliente ? [{ ...d, clientes: cliente }] : []
  })
}

export function useDisenos() {
  const esOperario = usePerfil().rol === 'operario'
  return useQuery({
    queryKey: ['disenos'],
    queryFn: ({ signal }) =>
      esOperario ? disenosDeOperario(signal) :
      traerTodo<DisenoConDetalle>((desde, hasta) =>
        supabase
          .from('disenos_boveda')
          .select(DETALLE)
          // El RLS deja a admin ver los eliminados: hay que excluirlos aquí.
          .is('eliminado_en', null)
          .is('clientes.eliminado_en', null)
          .is('versiones_diseno.eliminado_en', null)
          .order('nombre_diseno')
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal),
      ),
  })
}

/** Los que detienen un pedido aprobado, en el orden en que urgen. Taller no lee esos pedidos: solo sabe cuáles son. */
export function usePorPonchar() {
  return useQuery({
    queryKey: ['disenos', 'por-ponchar'],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.rpc('disenos_por_ponchar').abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

/** Un solo diseño, para abrirlo desde un pedido. `null` si se eliminó. */
export function useDiseno(id: string) {
  return useQuery({
    queryKey: ['disenos', id],
    queryFn: async ({ signal }): Promise<DisenoConDetalle | null> => {
      const { data, error } = await supabase
        .from('disenos_boveda')
        .select(DETALLE)
        .eq('id', id)
        .is('eliminado_en', null)
        .is('versiones_diseno.eliminado_en', null)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

/** Como `useDiseno`, pero también para Taller: no consulta `clientes`. */
export function useDisenoParaSubir(id: string) {
  return useQuery({
    queryKey: ['disenos', id, 'para-subir'],
    queryFn: async ({ signal }): Promise<DisenoSinCliente | null> => {
      const { data, error } = await supabase
        .from('disenos_boveda')
        .select(`*, ${VERSIONES}`)
        .eq('id', id)
        .is('eliminado_en', null)
        .is('versiones_diseno.eliminado_en', null)
        .abortSignal(signal)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export function useVersiones(disenoId: string) {
  return useQuery({
    queryKey: ['versiones', disenoId],
    queryFn: async ({ signal }): Promise<VersionConAutor[]> => {
      const { data, error } = await supabase
        .from('versiones_diseno')
        .select('*, perfiles_usuarios(nombre_completo)')
        .eq('diseno_id', disenoId)
        .is('eliminado_en', null)
        .order('numero_version', { ascending: false })
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}

export function useRefrescarBoveda() {
  const queryClient = useQueryClient()
  // Un archivo nuevo pone el diseño en “Listo” y puede avanzar los pedidos que lo usan.
  return () =>
    Promise.all(
      ['disenos', 'versiones', 'pedidos', 'pedido', 'bitacora', 'taller'].map((clave) =>
        queryClient.invalidateQueries({ queryKey: [clave] }),
      ),
    )
}

/** Único camino para cambiar la vigente: la RPC desmarca la anterior en la misma transacción. */
export async function marcarVersionVigente(versionId: string) {
  const { error } = await supabase.rpc('marcar_version_vigente', { p_version_id: versionId })
  if (error) throw error
}

export function useMarcarVigente() {
  const refrescar = useRefrescarBoveda()
  return useMutation({
    mutationFn: (version: Pick<VersionDiseno, 'id' | 'numero_version'>) => marcarVersionVigente(version.id),
    onSuccess: (_, version) => {
      toast.success(`La versión ${version.numero_version} quedó vigente`)
      return refrescar()
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
}

/** Taller aprueba lo que probó; Tienda, lo que se le preguntó al cliente. La base revisa a quién le toca. */
export function useAprobarPrueba() {
  const refrescar = useRefrescarBoveda()
  return useMutation({
    mutationFn: async (versionId: string) => {
      const { error } = await supabase.rpc('aprobar_prueba_ponchado', { p_version_id: versionId })
      if (error) throw error
    },
    onSuccess: () => toast.success('Prueba aprobada. El diseño quedó listo'),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: refrescar,
  })
}

export function usePedirAprobacion() {
  const refrescar = useRefrescarBoveda()
  return useMutation({
    mutationFn: async ({ versionId, nota }: { versionId: string; nota: string }) => {
      const { error } = await supabase.rpc('pedir_aprobacion_prueba', { p_version_id: versionId, p_nota: nota })
      if (error) throw error
    },
    onSuccess: () => toast.success('Se avisó a tienda para que el cliente apruebe'),
    onSettled: refrescar,
  })
}

export function useEliminarVersion() {
  const refrescar = useRefrescarBoveda()
  return useMutation({
    mutationFn: async (version: Pick<VersionDiseno, 'id' | 'numero_version'>) => {
      const { error } = await supabase.rpc('eliminar_version_diseno', { p_version_id: version.id })
      if (error) throw error
    },
    onSuccess: (_, version) => toast.success(`Se eliminó la versión ${version.numero_version}`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: refrescar,
  })
}
