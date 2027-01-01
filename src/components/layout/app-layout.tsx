import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { AvisoVersion } from '@/components/aviso-version'
import { Campana } from '@/components/campana'
import { FranjaLaboratorio } from '@/components/franja-laboratorio'
import { FranjaSinConexion, IndicadorConexion } from '@/components/indicador-conexion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { useCerrarSesion } from '@/hooks/use-cerrar-sesion'
import { useTimbreDeAvisos } from '@/hooks/use-notificaciones'
import { ETIQUETA_ROL } from '@/lib/etiquetas'
import { seccionActiva, seccionesBarra, type Seccion } from '@/lib/secciones'
import { cn } from '@/lib/utils'

const CLAVE_COLAPSADA = 'taller.barra-colapsada'

/** Mientras se captura, ese lugar es de la barra con “Siguiente” y “Confirmar pedido”. */
const sinMenuInferior = (ruta: string) => /^\/pedidos\/(nuevo|[^/]+\/agregar)\/?$/.test(ruta)

export function AppLayout() {
  const perfil = usePerfil()
  useTimbreDeAvisos()
  const secciones = seccionesBarra(perfil.rol)
  const { pathname } = useLocation()
  const activa = seccionActiva(perfil.rol, pathname)
  const { ref: avisos, alto } = useAlto()

  return (
    // Las barras fijas de cada pantalla se acomodan debajo de los avisos que haya.
    <div className="flex min-h-dvh" style={{ '--alto-avisos': `${alto}px` } as CSSProperties}>
      <BarraLateral secciones={secciones} activa={activa} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sin avisos solo cubre la zona del reloj y la cámara del celular. */}
        <div ref={avisos} className="sticky top-0 z-30 bg-fondo pt-[env(safe-area-inset-top)]">
          <FranjaLaboratorio />
          <FranjaSinConexion />
          <AvisoVersion />
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-2 pb-24 lg:p-8">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {!sinMenuInferior(pathname) && <BarraInferior secciones={secciones} activa={activa} />}
    </div>
  )
}

/** Alto actual de un elemento, en píxeles. */
function useAlto() {
  const ref = useRef<HTMLDivElement>(null)
  const [alto, setAlto] = useState(0)
  useLayoutEffect(() => {
    const elemento = ref.current
    if (!elemento) return
    const medir = () => setAlto(elemento.offsetHeight)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])
  return { ref, alto }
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

      <div className="px-3">
        <Campana className={cn('w-full', !colapsada && 'justify-start px-3')} conTexto={!colapsada} />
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
