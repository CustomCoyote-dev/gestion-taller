import { useQuery } from '@tanstack/react-query'
import { porNombreCliente } from '@/lib/clientes'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type { Cliente } from '@/types/database'

/** Por orden alfabético del nombre visible. */
export function useClientes() {
  return useQuery({
    queryKey: ['clientes'],
    queryFn: async ({ signal }) => {
      const clientes = await traerTodo<Cliente>((desde, hasta) =>
        supabase
          .from('clientes')
          .select('*')
          // El RLS deja a admin ver los eliminados: hay que excluirlos aquí.
          .is('eliminado_en', null)
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal),
      )
      return clientes.sort(porNombreCliente)
    },
  })
}

export type ClienteBoveda = Pick<Cliente, 'id' | 'nombre_contacto' | 'nombre_empresa' | 'es_taller'>

export async function clientesDeBoveda(signal: AbortSignal): Promise<ClienteBoveda[]> {
  const { data, error } = await supabase.rpc('clientes_de_boveda').abortSignal(signal)
  if (error) throw error
  return data.sort(porNombreCliente)
}

/** Nombres para buscar y filtrar en la bóveda, con cualquier rol y sin leer la tabla `clientes`. */
export function useClientesDeBoveda() {
  return useQuery({ queryKey: ['clientes', 'boveda'], queryFn: ({ signal }) => clientesDeBoveda(signal) })
}
