import { useQuery } from '@tanstack/react-query'
import { Campo } from '@/components/campo'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { supabase } from '@/lib/supabase'

/** Quién del equipo registra la aprobación. Vacío: quien tiene la sesión abierta. */
export function SelectorAprobador({ valor, onCambiar }: { valor: string; onCambiar: (nombre: string) => void }) {
  const yo = usePerfil()
  const usuarios = useQuery({
    queryKey: ['usuarios-activos'],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('perfiles_usuarios')
        .select('id, nombre_completo')
        .eq('activo', true)
        .order('nombre_completo')
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })
  // Sin conexión, al menos se puede elegir a uno mismo.
  const nombres = [...new Set([yo.nombre_completo, ...(usuarios.data ?? []).map((u) => u.nombre_completo)])]
  return (
    <Campo etiqueta="¿Quién aprobó?" ayuda="La persona del equipo que confirmó el pedido con el cliente.">
      {(a) => (
        <NativeSelect {...a} className="h-11" value={valor || yo.nombre_completo} onChange={(e) => onCambiar(e.target.value)}>
          {nombres.map((n) => (
            <NativeSelectOption key={n} value={n}>
              {n === yo.nombre_completo ? `${n} (yo)` : n}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </Campo>
  )
}
