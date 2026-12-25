import { CircleUserRound, LogOut } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePerfil } from '@/contexts/auth-context'
import { useCerrarSesion } from '@/hooks/use-cerrar-sesion'
import { ETIQUETA_ROL } from '@/lib/etiquetas'

/** Solo para el operario en celular: los demás roles cierran sesión en Ajustes. */
export function MenuUsuario() {
  const perfil = usePerfil()
  const { cerrar, cerrando } = useCerrarSesion()
  if (perfil.rol !== 'operario') return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="-mr-2 size-12 lg:hidden" aria-label="Menú de usuario">
          <CircleUserRound className="size-6" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="space-y-1">
          <p className="break-words">{perfil.nombre_completo}</p>
          <Badge variant="secondary">{ETIQUETA_ROL[perfil.rol]}</Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-12 text-base" disabled={cerrando} onSelect={cerrar}>
          <LogOut aria-hidden />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
