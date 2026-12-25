import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { traerTodo } from '@/lib/traer-todo'
import type { FotoCatalogo } from '@/types/database'

export function useCatalogoFotos() {
  return useQuery({
    queryKey: ['catalogo-fotos'],
    queryFn: ({ signal }) =>
      traerTodo<FotoCatalogo>((desde, hasta) =>
        supabase
          .from('catalogo_fotos')
          .select('*')
          // El RLS deja a admin ver las eliminadas: hay que excluirlas aquí.
          .is('eliminado_en', null)
          .order('tipo_producto')
          .order('nombre')
          .order('id')
          .range(desde, hasta)
          .abortSignal(signal),
      ),
  })
}
