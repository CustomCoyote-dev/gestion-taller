import { usePerfil } from '@/contexts/auth-context'
import { usePedidos } from '@/hooks/use-pedidos'
import { useCargaPorPreparar, useColaTaller } from '@/hooks/use-taller'
import { cargaPorDia } from '@/lib/carga'

/** Lo agendado por día, con los pedidos que cada rol ya carga. Taller nunca usa la consulta con clientes y precios. */
export function useCargaPorDia() {
  const esOperario = usePerfil().rol === 'operario'
  const cola = useColaTaller(esOperario)
  const porPreparar = useCargaPorPreparar(esOperario)
  const pedidos = usePedidos(!esOperario)
  if (!esOperario) return { carga: pedidos.data && cargaPorDia(pedidos.data), isError: pedidos.isError }
  return {
    // Con solo una de las dos, un día ocupado podría salir “libre”.
    carga: cola.data && porPreparar.data && cargaPorDia([...cola.data, ...porPreparar.data]),
    isError: cola.isError || porPreparar.isError,
  }
}
