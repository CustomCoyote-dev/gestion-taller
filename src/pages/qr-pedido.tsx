import { Scissors } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { useMisTrabajosDePedido } from '@/hooks/use-taller'
import { TarjetaTrabajo } from '@/pages/taller/tarjeta-trabajo'

/** Destino del QR de la Hoja de Producción: lleva a cada rol a su pantalla del pedido. */
export default function PaginaQrPedido() {
  const { id = '' } = useParams()
  const yo = usePerfil()
  if (yo.rol !== 'operario') return <Navigate to={`/pedidos/${id}`} replace />
  return <TrabajosDelPedido pedidoId={id} operarioId={yo.id} />
}

// PRIVACIDAD: solo partidas propias. Nada de clientes, precios ni pagos.
function TrabajosDelPedido({ pedidoId, operarioId }: { pedidoId: string; operarioId: string }) {
  const trabajos = useMisTrabajosDePedido(pedidoId, operarioId)

  if (trabajos.data === undefined) {
    return trabajos.isError ? (
      <ListaError error={trabajos.error} reintentar={() => void trabajos.refetch()} />
    ) : (
      <ListaCargando />
    )
  }
  if (trabajos.data.length === 0) {
    return (
      <PantallaMensaje
        icono={Scissors}
        titulo="Este pedido no tiene trabajos asignados a tu usuario"
        acciones={
          <Button asChild className="h-14 px-6 text-base">
            <Link to="/taller">Ir a mis trabajos</Link>
          </Button>
        }
      >
        Si crees que debería ser tuyo, avisa al encargado.
      </PantallaMensaje>
    )
  }
  if (trabajos.data.length === 1) return <Navigate to={`/taller/${trabajos.data[0].id}`} replace />

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={`Tus trabajos de ${trabajos.data[0].pedidos.folio}`}
        descripcion="Toca el que vas a trabajar."
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {trabajos.data.map((t) => (
          <li key={t.id} className="min-w-0">
            <TarjetaTrabajo trabajo={t} />
          </li>
        ))}
      </ul>
    </div>
  )
}
