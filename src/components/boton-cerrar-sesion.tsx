import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCerrarSesion } from '@/hooks/use-cerrar-sesion'

export function BotonCerrarSesion({ className }: { className?: string }) {
  const { cerrar, cerrando } = useCerrarSesion()
  return (
    <Button variant="outline" className={className ?? 'h-12 px-6'} disabled={cerrando} onClick={cerrar}>
      <LogOut aria-hidden />
      Cerrar sesión
    </Button>
  )
}
