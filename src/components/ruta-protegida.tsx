import { CloudOff, RefreshCw, ShieldAlert, UserX } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { BotonCerrarSesion } from '@/components/boton-cerrar-sesion'
import { PantallaCargando, PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/auth-context'
import { rutaLogin } from '@/lib/ruta-siguiente'
import { rutaInicial } from '@/lib/secciones'
import type { Rol } from '@/types/database'

/**
 * Exige sesión y cuenta activa. Con `roles`, además exige uno de esos roles.
 * Solo redirige cuando no hay sesión; en los demás casos muestra un mensaje,
 * de modo que no puede haber ciclos de redirección.
 */
export function RutaProtegida({ roles }: { roles?: readonly Rol[] }) {
  const auth = useAuth()
  const { pathname, search } = useLocation()

  switch (auth.estado) {
    case 'cargando':
      return <PantallaCargando />
    case 'sin_sesion':
      // Quien cierra sesión no deja su pantalla al siguiente usuario del equipo.
      return <Navigate to={auth.salioPorBoton ? '/login' : rutaLogin(pathname + search)} replace />
    case 'sin_perfil_o_inactivo':
      return (
        <PantallaMensaje
          completa
          icono={UserX}
          titulo="Tu cuenta no está activa"
          acciones={<BotonCerrarSesion />}
        >
          Está desactivada o pendiente de configurar. Pide a un administrador que la active.
        </PantallaMensaje>
      )
    case 'error':
      return (
        <PantallaMensaje
          completa
          icono={CloudOff}
          titulo="No se pudo cargar tu cuenta"
          acciones={
            <>
              <Button className="h-12 px-6" onClick={auth.reintentar}>
                <RefreshCw aria-hidden />
                Reintentar
              </Button>
              <BotonCerrarSesion />
            </>
          }
        >
          Revisa tu conexión a internet e inténtalo de nuevo.
        </PantallaMensaje>
      )
  }

  if (roles && !roles.includes(auth.perfil.rol)) {
    return (
      <PantallaMensaje
        icono={ShieldAlert}
        titulo="Acceso restringido"
        acciones={
          <Button asChild className="h-12 px-6">
            <Link to={rutaInicial(auth.perfil.rol)}>Volver a mi pantalla principal</Link>
          </Button>
        }
      >
        Tu rol no tiene permiso para abrir esta sección.
      </PantallaMensaje>
    )
  }

  return <Outlet />
}
