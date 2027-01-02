import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SearchX } from 'lucide-react'
import { lazy, type ReactElement } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AppLayout } from '@/components/layout/app-layout'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { RutaProtegida } from '@/components/ruta-protegida'
import { Button } from '@/components/ui/button'
import { AuthProvider } from '@/contexts/auth-context'
import { RUTA_INICIAL, SECCIONES, type RutaSeccion } from '@/lib/secciones'
import { PaginaLogin } from '@/pages/login'
import type { Rol } from '@/types/database'

const PaginaClientes = lazy(() => import('@/pages/clientes'))
const PaginaPedidos = lazy(() => import('@/pages/pedidos'))
const PaginaNuevoPedido = lazy(() => import('@/pages/pedidos/nuevo'))
const PaginaAgregarProducto = lazy(() => import('@/pages/pedidos/agregar-producto'))
const PaginaDetallePedido = lazy(() => import('@/pages/pedidos/detalle'))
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
const PaginaNegocio = lazy(() => import('@/pages/admin/negocio'))
const PaginaSucursales = lazy(() => import('@/pages/admin/sucursales'))

const queryClient = new QueryClient()

const PAGINAS: Record<RutaSeccion, ReactElement> = {
  '/pedidos': <PaginaPedidos />,
  '/clientes': <PaginaClientes />,
  '/boveda': <PaginaBoveda />,
  '/catalogo-fotos': <PaginaCatalogoFotos />,
  '/admin/usuarios': <PaginaUsuarios />,
  '/admin/negocio': <PaginaNegocio />,
  '/admin/marcas': <PaginaMarcas />,
  '/admin/sucursales': <PaginaSucursales />,
  '/ajustes': <PaginaAjustes />,
  '/diagnostico': <PaginaDiagnostico />,
}

/** Lleva clientes, precios y bitácora: el operario abre los pedidos en la guía. */
const CON_PRECIOS: readonly Rol[] = ['admin', 'tienda', 'encargado_taller']
const HACE_EL_TRABAJO: readonly Rol[] = ['admin', 'encargado_taller', 'operario']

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
              <Route index element={<Navigate to={RUTA_INICIAL} replace />} />
              <Route element={<AppLayout />}>
                {SECCIONES.map(({ ruta, roles }) => (
                  <Route key={ruta} element={<RutaProtegida roles={roles} />}>
                    <Route path={ruta} element={PAGINAS[ruta]} />
                  </Route>
                ))}
                <Route element={<RutaProtegida roles={CON_PRECIOS} />}>
                  <Route path="/pedidos/nuevo" element={<PaginaNuevoPedido />} />
                  <Route path="/pedidos/:id/agregar" element={<PaginaAgregarProducto />} />
                  <Route path="/pedidos/:id" element={<PaginaDetallePedido />} />
                </Route>
                <Route element={<RutaProtegida roles={HACE_EL_TRABAJO} />}>
                  <Route path="/taller/pedido/:id" element={<PaginaPedidoTaller />} />
                  <Route path="/taller/:id" element={<PaginaTrabajo />} />
                </Route>
                {/* Ahora son parte de Pedidos: los enlaces guardados siguen sirviendo. */}
                <Route path="/pizarron" element={<Navigate to="/pedidos" replace />} />
                <Route path="/taller" element={<Navigate to="/pedidos" replace />} />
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
