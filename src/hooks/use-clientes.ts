import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type { Cliente } from '@/types/database'

export function useClientes() {
  return useQuery({
    queryKey: ['clientes'],
    queryFn: ({ signal }) =>
      traerTodo<Cliente>((desde, hasta) =>
        supabase
          .from('clientes')
          .select('*')
          // El RLS deja a admin ver los eliminados: hay que excluirlos aquí.
          .is('eliminado_en', null)
          .order('nombre_contacto')
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal),
      ),
  })
}

/** "Empresa — Contacto", o solo el contacto si no hay empresa. */
export function nombreCliente(c: Pick<Cliente, 'nombre_contacto' | 'nombre_empresa'>) {
  return c.nombre_empresa ? `${c.nombre_empresa} — ${c.nombre_contacto}` : c.nombre_contacto
}
