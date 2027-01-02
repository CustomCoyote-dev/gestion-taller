import { queryOptions, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/** Una sola fila. La lee cualquier usuario activo; solo admin la cambia. */
export async function leerConfiguracion() {
  const { data, error } = await supabase.from('configuracion_negocio').select('*').single()
  if (error) throw error
  return data
}

export const consultaConfiguracion = queryOptions({ queryKey: ['configuracion-negocio'], queryFn: leerConfiguracion })

export function useConfiguracion() {
  return useQuery(consultaConfiguracion)
}
