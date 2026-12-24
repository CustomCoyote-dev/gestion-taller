import { queryOptions, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export const consultaSucursales = queryOptions({
  queryKey: ['sucursales'],
  queryFn: async ({ signal }) => {
    const { data, error } = await supabase
      .from('sucursales')
      .select('*')
      .order('creado_en')
      .abortSignal(signal)
    if (error) throw error
    return data
  },
})

/**
 * Regla multi-sucursal: mientras exista una sola sucursal activa, los
 * formularios ocultan el selector y usan `porDefecto`.
 */
export function useSucursales() {
  const consulta = useQuery(consultaSucursales)
  const todas = consulta.data ?? []
  const activas = todas.filter((s) => s.activa)
  return {
    ...consulta,
    todas,
    activas,
    porDefecto: activas.length === 1 ? activas[0] : null,
  }
}
