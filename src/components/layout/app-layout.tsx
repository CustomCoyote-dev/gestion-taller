import { CircleUserRound, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { AvisoVersion } from '@/components/aviso-version'
import { IndicadorConexion } from '@/components/indicador-conexion'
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
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { useCerrarSesion } from '@/hooks/use-cerrar-sesion'
import { ETIQUETA_ROL } from '@/lib/etiquetas'
import { seccionActiva, seccionesBarra, type Seccion } from '@/lib/secciones'
import { cn } from '@/lib/utils'

const CLAVE_COLAPSADA = 'taller.barra-colapsada'

export function AppLayout() {
  const perfil = usePerfil()
  const secciones = seccionesBarra(perfil.rol)
  const activa = seccionActiva(perfil.rol, useLocation().pathname)

  return (
    <div className="flex min-h-dvh">
      <BarraLateral secciones={secciones} activa={activa} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30">
          <EncabezadoMovil />
          <AvisoVersion />
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 lg:p-8">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <BarraInferior secciones={secciones} activa={activa} />
    </div>
  )
}

type PropsBarra = { secciones: Seccion[]; activa: string | undefined }

function BarraLateral({ secciones, activa }: PropsBarra) {
  const perfil = usePerfil()
  const { cerrar, cerrando } = useCerrarSesion()
  const [colapsada, setColapsada] = useState(() => localStorage.getItem(CLAVE_COLAPSADA) === '1')

  function alternar() {
    localStorage.setItem(CLAVE_COLAPSADA, colapsada ? '0' : '1')
    setColapsada(!colapsada)
  }

  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-card lg:flex',
        colapsada ? 'w-18' : 'w-64',
      )}
    >
      <div className={cn('flex items-center gap-3 p-3', colapsada && 'flex-col')}>
        <img src="/icono.svg" alt="" className="size-10 rounded-lg" />
        {!colapsada && (
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">Gestión Taller</p>
            <p className="truncate text-xs text-muted-foreground">Bordado y Láser</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={colapsada ? 'Expandir menú' : 'Colapsar menú'}
          aria-expanded={!colapsada}
          onClick={alternar}
        >
          {colapsada ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
        </Button>
      </div>

      <nav aria-label="Principal" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {secciones.map(({ ruta, etiqueta, icono: Icono }) => (
          <Link
            key={ruta}
            to={ruta}
            title={colapsada ? etiqueta : undefined}
            aria-label={colapsada ? etiqueta : undefined}
            aria-current={ruta === activa ? 'page' : undefined}
            className={cn(
              'flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              ruta === activa ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
              colapsada && 'justify-center px-0',
              // Lo administrativo va aparte, hasta abajo.
              ruta === '/ajustes' && 'mt-auto',
            )}
          >
            <Icono className="size-5 shrink-0" aria-hidden />
            {!colapsada && etiqueta}
          </Link>
        ))}
      </nav>

      <div className={cn('space-y-3 border-t p-3', colapsada && 'flex flex-col items-center')}>
        {!colapsada && (
          <div className="space-y-2">
            <p className="font-medium break-words">{perfil.nombre_completo}</p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{ETIQUETA_ROL[perfil.rol]}</Badge>
              <IndicadorConexion />
            </div>
          </div>
        )}
        {colapsada && <IndicadorConexion compacto />}
        <Button
          variant="outline"
          className={cn('h-11', colapsada ? 'w-11' : 'w-full')}
          aria-label="Cerrar sesión"
          title={colapsada ? 'Cerrar sesión' : undefined}
          disabled={cerrando}
          onClick={cerrar}
        >
          <LogOut aria-hidden />
          {!colapsada && 'Cerrar sesión'}
        </Button>
      </div>
    </aside>
  )
}

function EncabezadoMovil() {
  const perfil = usePerfil()
  const { cerrar, cerrando } = useCerrarSesion()

  return (
    <header className="flex min-h-14 items-center gap-3 border-b bg-card px-4 pt-[env(safe-area-inset-top)] lg:hidden">
      <img src="/icono.svg" alt="" className="size-8 rounded-md" />
      <p className="min-w-0 flex-1 truncate font-semibold">Gestión Taller</p>
      <IndicadorConexion />
      {/* Los demás roles cierran sesión en Ajustes. */}
      {perfil.rol === 'operario' && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="-mr-2 my-1 size-12" aria-label="Menú de usuario">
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
      )}
    </header>
  )
}

function BarraInferior({ secciones, activa }: PropsBarra) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {secciones.map(({ ruta, etiqueta, icono: Icono }) => (
        <Link
          key={ruta}
          to={ruta}
          aria-current={ruta === activa ? 'page' : undefined}
          className={cn(
            'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium outline-none focus-visible:bg-accent',
            ruta === activa ? 'bg-secondary text-primary' : 'text-muted-foreground',
          )}
        >
          <Icono className="size-6" aria-hidden />
          <span className="max-w-full truncate">{etiqueta}</span>
        </Link>
      ))}
    </nav>
  )
}
