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

/** Los clientes con movimiento más reciente primero: su último pedido o, si no tienen, su alta. */
export function useClientesRecientes(clientes: Cliente[] | undefined) {
  const pedidos = useQuery({
    // Dentro de `pedidos`: se actualiza al guardar uno.
    queryKey: ['pedidos', 'recientes'],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('pedidos')
        .select('cliente_id, creado_en')
        .is('eliminado_en', null)
        .order('creado_en', { ascending: false })
        .limit(100)
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
  const ultimo = new Map<string, number>()
  for (const p of pedidos.data ?? []) {
    ultimo.set(p.cliente_id, Math.max(ultimo.get(p.cliente_id) ?? 0, Date.parse(p.creado_en)))
  }
  const movimiento = (c: Cliente) => Math.max(ultimo.get(c.id) ?? 0, Date.parse(c.creado_en))
  return {
    // Sin los pedidos (error o sin internet) basta con la fecha de alta.
    cargando: pedidos.isLoading,
    recientes: [...(clientes ?? [])].sort((a, b) => movimiento(b) - movimiento(a)),
  }
}

export type ClienteBoveda = Pick<Cliente, 'id' | 'nombre_contacto' | 'nombre_empresa' | 'es_taller'>

export async function clientesDeBoveda(signal: AbortSignal): Promise<ClienteBoveda[]> {
  const { data, error } = await supabase.rpc('clientes_de_boveda').abortSignal(signal)
  if (error) throw error
  return data
}

/** Nombres para buscar y filtrar en la bóveda, con cualquier rol y sin leer la tabla `clientes`. */
export function useClientesDeBoveda() {
  return useQuery({ queryKey: ['clientes', 'boveda'], queryFn: ({ signal }) => clientesDeBoveda(signal) })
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
