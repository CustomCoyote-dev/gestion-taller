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

const PaginaClientes = lazy(() => import('@/pages/clientes'))
const PaginaPedidos = lazy(() => import('@/pages/pedidos'))
const PaginaNuevoPedido = lazy(() => import('@/pages/pedidos/nuevo'))
const PaginaDetallePedido = lazy(() => import('@/pages/pedidos/detalle'))
const PaginaPizarron = lazy(() => import('@/pages/pizarron'))
const PaginaTaller = lazy(() => import('@/pages/taller'))
const PaginaPedidoTaller = lazy(() => import('@/pages/taller/pedido'))
const PaginaTrabajo = lazy(() => import('@/pages/taller/trabajo'))
const PaginaQrPedido = lazy(() => import('@/pages/qr-pedido'))
const PaginaBoveda = lazy(() => import('@/pages/boveda'))
const PaginaCatalogoFotos = lazy(() => import('@/pages/catalogo-fotos'))
const PaginaAjustes = lazy(() => import('@/pages/ajustes'))
// Solo admin las usa: se descargan al abrirlas.
const PaginaDiagnostico = lazy(() => import('@/pages/diagnostico'))
const PaginaUsuarios = lazy(() => import('@/pages/admin/usuarios'))
const PaginaMarcas = lazy(() => import('@/pages/admin/marcas'))
const PaginaSucursales = lazy(() => import('@/pages/admin/sucursales'))

const queryClient = new QueryClient()

const PAGINAS: Record<RutaSeccion, ReactElement> = {
  '/pedidos': <PaginaPedidos />,
  '/pizarron': <PaginaPizarron />,
  '/taller': <PaginaTaller />,
  '/clientes': <PaginaClientes />,
  '/boveda': <PaginaBoveda />,
  '/catalogo-fotos': <PaginaCatalogoFotos />,
  '/admin/usuarios': <PaginaUsuarios />,
  '/admin/marcas': <PaginaMarcas />,
  '/admin/sucursales': <PaginaSucursales />,
  '/ajustes': <PaginaAjustes />,
  '/diagnostico': <PaginaDiagnostico />,
}

/** Pantallas dentro de una sección: heredan sus roles. */
const SUBRUTAS: Partial<Record<RutaSeccion, ReactElement>> = {
  '/pedidos': (
    <>
      <Route path="/pedidos/nuevo" element={<PaginaNuevoPedido />} />
      <Route path="/pedidos/:id" element={<PaginaDetallePedido />} />
    </>
  ),
  '/taller': (
    <>
      <Route path="/taller/pedido/:id" element={<PaginaPedidoTaller />} />
      <Route path="/taller/:id" element={<PaginaTrabajo />} />
    </>
  ),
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
                    {SUBRUTAS[ruta]}
                  </Route>
                ))}
                {/* Destino del QR impreso: cualquier rol; la página decide a dónde llevarlo. */}
                <Route path="/qr/pedido/:id" element={<PaginaQrPedido />} />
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
