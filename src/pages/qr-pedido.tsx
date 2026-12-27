import { Navigate, useParams } from 'react-router'
import { usePerfil } from '@/contexts/auth-context'

/** Destino del QR de la Hoja de Producción: lleva a cada rol a su pantalla del pedido. */
export default function PaginaQrPedido() {
  const { id = '' } = useParams()
  return <Navigate to={usePerfil().rol === 'operario' ? `/taller/pedido/${id}` : `/pedidos/${id}`} replace />
}
