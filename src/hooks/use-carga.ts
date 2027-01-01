import { usePerfil } from '@/contexts/auth-context'
import { usePedidos } from '@/hooks/use-pedidos'
import { useColaTaller } from '@/hooks/use-taller'
import { cargaPorDia } from '@/lib/carga'

/** Lo agendado por día, con los pedidos que cada rol ya carga. Taller nunca usa la consulta con clientes y precios. */
export function useCargaPorDia() {
  const esOperario = usePerfil().rol === 'operario'
  const cola = useColaTaller(esOperario)
  const pedidos = usePedidos(!esOperario)
  const { data, isError } = esOperario ? cola : pedidos
  return { carga: data && cargaPorDia(data), isError }
}
