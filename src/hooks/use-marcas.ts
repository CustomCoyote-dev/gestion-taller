import { queryOptions, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export const consultaMarcas = queryOptions({
  queryKey: ['marcas'],
  queryFn: async ({ signal }) => {
    const { data, error } = await supabase.from('marcas').select('*').order('nombre').abortSignal(signal)
    if (error) throw error
    return data
  },
})

export function useMarcas() {
  return useQuery(consultaMarcas)
}
