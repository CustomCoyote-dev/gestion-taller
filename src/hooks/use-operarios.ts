import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/** Operarios activos. El RLS solo deja leerlos a admin, encargado_taller y tienda. */
export function useOperarios(habilitado: boolean) {
  return useQuery({
    queryKey: ['operarios'],
    enabled: habilitado,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('perfiles_usuarios')
        .select('id, nombre_completo, estacion_principal')
        .eq('rol', 'operario')
        .eq('activo', true)
        .order('nombre_completo')
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
}
