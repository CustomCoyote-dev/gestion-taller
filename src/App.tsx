import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SearchX } from 'lucide-react'
import { lazy, type ReactElement } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AppLayout } from '@/components/layout/app-layout'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { RutaProtegida } from '@/components/ruta-protegida'
import { Button } from '@/components/ui/button'
import { AuthProvider, usePerfil } from '@/contexts/auth-context'
import { rutaInicial, SECCIONES, type RutaSeccion } from '@/lib/secciones'
import { PaginaLogin } from '@/pages/login'
import { PaginaPlaceholder } from '@/pages/placeholder'

const PaginaClientes = lazy(() => import('@/pages/clientes'))
const PaginaBoveda = lazy(() => import('@/pages/boveda'))
// Solo admin las usa: se descargan al abrirlas.
const PaginaDiagnostico = lazy(() => import('@/pages/diagnostico'))
const PaginaUsuarios = lazy(() => import('@/pages/admin/usuarios'))
const PaginaSucursales = lazy(() => import('@/pages/admin/sucursales'))

const queryClient = new QueryClient()

const PAGINAS: Record<RutaSeccion, ReactElement> = {
  '/pedidos': (
    <PaginaPlaceholder titulo="Pedidos" hito="1D">
      Aquí levantarás pedidos nuevos y consultarás los existentes.
    </PaginaPlaceholder>
  ),
  '/pizarron': (
    <PaginaPlaceholder titulo="Pizarrón" hito="1E">
      Aquí verás la producción ordenada por fecha compromiso, con el semáforo de arte y piezas.
    </PaginaPlaceholder>
  ),
  '/taller': (
    <PaginaPlaceholder titulo="Taller" hito="1E">
      Aquí aparecerán los trabajos asignados, listos para iniciar y reportar avance.
    </PaginaPlaceholder>
  ),
  '/clientes': <PaginaClientes />,
  '/boveda': <PaginaBoveda />,
  '/admin/usuarios': <PaginaUsuarios />,
  '/admin/sucursales': <PaginaSucursales />,
  '/diagnostico': <PaginaDiagnostico />,
}

function Inicio() {
  return <Navigate to={rutaInicial(usePerfil().rol)} replace />
}

function NoEncontrada() {
  return (
    <PantallaMensaje
      icono={SearchX}
      titulo="Página no encontrada"
      acciones={
        <Button asChild className="h-12 px-6">
          <Link to="/">Volver a mi pantalla principal</Link>
        </Button>
      }
    />
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<PaginaLogin />} />
            <Route element={<RutaProtegida />}>
              <Route index element={<Inicio />} />
              <Route element={<AppLayout />}>
                {SECCIONES.map(({ ruta, roles }) => (
                  <Route key={ruta} element={<RutaProtegida roles={roles} />}>
                    <Route path={ruta} element={PAGINAS[ruta]} />
                  </Route>
                ))}
                <Route path="*" element={<NoEncontrada />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </QueryClientProvider>
  )
}
