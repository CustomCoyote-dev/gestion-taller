import { ReceiptText } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** De la vista de taller a la ficha completa. Solo para el administrador. */
export function BotonFicha({ pedidoId }: { pedidoId: string }) {
  return (
    <Button asChild variant="outline" className="h-12 w-full sm:w-auto">
      <Link to={`/pedidos/${pedidoId}`}>
        <ReceiptText aria-hidden />
        Ver ficha y cobros
      </Link>
    </Button>
  )
}
