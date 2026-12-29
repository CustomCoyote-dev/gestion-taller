import { usePerfil } from '@/contexts/auth-context'
import { PedidosGestion } from '@/pages/pedidos/lista-gestion'
import { PedidosOperario } from '@/pages/taller/lista-operario'

/**
 * La misma sección para todos, con lo que cada quien necesita. El operario tiene su propia
 * pantalla y su propia consulta: nunca pide clientes, precios, pagos ni bitácora.
 */
export default function PaginaPedidos() {
  return usePerfil().rol === 'operario' ? <PedidosOperario /> : <PedidosGestion />
}
