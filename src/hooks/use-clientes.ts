import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { sinAcentos } from '@/lib/texto'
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

/** Busca por contacto, empresa o teléfono. */
export function coincideCliente(cliente: Cliente, busqueda: string): boolean {
  const buscado = sinAcentos(busqueda.trim())
  if ([cliente.nombre_contacto, cliente.nombre_empresa].some((t) => t && sinAcentos(t).includes(buscado))) return true
  // Teléfono: "5512" encuentra "55 1234 5678", se haya escrito como sea.
  const digitos = buscado.replace(/[\s()+.-]/g, '')
  return /^\d+$/.test(digitos) && (cliente.telefono ?? '').replace(/\D/g, '').includes(digitos)
}
