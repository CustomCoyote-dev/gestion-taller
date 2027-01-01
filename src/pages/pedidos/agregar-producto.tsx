import { useMutation } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { BarraCaptura } from '@/components/barra-captura'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ErroresDeCaptura, ZonaError } from '@/components/zona-error'
import { usePerfil } from '@/contexts/auth-context'
import { useClientes } from '@/hooks/use-clientes'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { usePedido, useRefrescarPedido, type PedidoDetalle } from '@/hooks/use-pedidos'
import { subirFotoPartida } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { borradorNuevo, CAMPO, cotizableDe, importePartida, puedeCambiarProductos, puedeCobrar, validarPaso, type Borrador, type Problema } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { EditorPrecios } from '@/pages/pedidos/editor-precios'
import { filaPartida, filasUbicacion, idsEnOrden } from '@/pages/pedidos/guardar-pedido'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { PasoProductos } from '@/pages/pedidos/paso-productos'

/** Un producto más en un pedido que nadie ha empezado. Mismos campos que al levantarlo. */
export default function PaginaAgregarProducto() {
  const { id = '' } = useParams()
  const { rol } = usePerfil()
  const pedido = usePedido(id)
  const disenos = useDisenos()
  const falla = [pedido, disenos].find((q) => q.isError && q.data === undefined)
  if (falla) return <ListaError error={falla.error} reintentar={() => void falla.refetch()} />
  if (pedido.data === undefined || !disenos.data) return <ListaCargando />
  // Al volver a esta dirección cuando ya no se puede, el pedido explica en qué va.
  if (!pedido.data || !puedeCambiarProductos(rol, pedido.data)) return <Navigate to={`/pedidos/${id}`} replace />
  return <Formulario pedido={pedido.data} disenos={disenos.data} />
}

function Formulario({ pedido, disenos }: { pedido: PedidoDetalle; disenos: DisenoConDetalle[] }) {
  const cobra = puedeCobrar(usePerfil().rol)
  const cliente = useClientes().data?.find((c) => c.id === pedido.cliente_id) ?? null
  const navigate = useNavigate()
  const refrescar = useRefrescarPedido()
  const [capturado, setCapturado] = useState<Borrador>(() => {
    // Los que ya lleva el pedido quedan a un toque.
    const ids = new Set(pedido.partidas_pedido.flatMap((x) => x.ubicaciones_partida.map((u) => u.diseno_id)))
    return { ...borradorNuevo(null), disenosPrevios: disenos.filter((d) => ids.has(d.id)).map((d) => d.id) }
  })
  // Fijo: reintentar tras perder la conexión no lo agrega dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [problema, setProblema] = useState<Problema | null>(null)
  const b = { ...capturado, cliente }
  const p = b.partidas[0]

  const guardar = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const nuevos = idsEnOrden(p.ubicaciones.length)
      const ids = new Map(p.ubicaciones.map((u, i) => [u.id, nuevos[i]]))
      const foto = p.foto ? await subirFotoPartida(pedido.id, id, p.foto) : p.fotoCatalogo
      const { prenda, nombre, ponchado, bordados } = importePartida(cotizableDe(p, disenos), p.precios)
      const { error } = await supabase.rpc('agregar_producto', {
        p_pedido_id: pedido.id,
        p_partida: filaPartida(p, id, foto, disenos),
        p_ubicaciones: filasUbicacion(p, ids, disenos),
        ...(cobra && {
          p_precios: { prenda, nombre, ponchado, ubicaciones: bordados.map((u) => ({ id: ids.get(u.id)!, precio: u.precio })) },
        }),
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(`Se agregó ${p.tipo} a ${pedido.folio}`)
      void navigate(`/pedidos/${pedido.id}?ver=productos`, { replace: true })
    },
    onSettled: () => refrescar(pedido.id),
  })

  const props: PropsPaso = {
    b,
    cambiar: (cambios) => {
      setProblema(null)
      setCapturado((actual) => ({ ...actual, ...cambios }))
    },
  }

  function enviar() {
    const encontrado = validarPaso(2, b, true)
    // Aquí hay un solo producto: su número sobra.
    const texto = encontrado?.motivo.replace(/^Producto 1( \([^)]*\))?: /, '')
    setProblema(encontrado && texto ? { ...encontrado, motivo: texto[0].toUpperCase() + texto.slice(1) } : null)
    if (!encontrado) guardar.mutate()
  }

  return (
    <div className="space-y-4">
      <EncabezadoDetalle volverA={`/pedidos/${pedido.id}?ver=productos`} textoVolver="Volver al pedido" titulo={`Agregar a ${pedido.folio}`} />
      <ErroresDeCaptura problema={problema}>
        <fieldset disabled={guardar.isPending} className="min-w-0 space-y-4">
          <PasoProductos {...props} unico />
          {cobra ? (
            <Card className="gap-4 p-4">
              <h2 className="font-semibold">Precio</h2>
              <ZonaError campo={CAMPO.precios(p.id)}>
                <EditorPrecios
                  titulo={p.tipo}
                  cotizable={cotizableDe(p, disenos)}
                  valor={p.precios}
                  onCambiar={(precios) => props.cambiar({ partidas: [{ ...p, precios }] })}
                />
              </ZonaError>
            </Card>
          ) : (
            <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
              El precio lo captura Tienda o un Administrador.
            </p>
          )}
        </fieldset>
      </ErroresDeCaptura>
      <BarraCaptura>
        <MensajeError mensaje={guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null} />
        <div className="flex gap-2">
          <Button asChild variant="outline" className="h-12 px-4 sm:ml-auto sm:px-6">
            <Link to={`/pedidos/${pedido.id}?ver=productos`}>Cancelar</Link>
          </Button>
          <Button className="h-12 flex-1 px-4 sm:flex-none sm:px-6" disabled={guardar.isPending} onClick={enviar}>
            <Plus aria-hidden />
            {guardar.isPending ? 'Guardando…' : 'Agregar producto'}
          </Button>
        </div>
      </BarraCaptura>
    </div>
  )
}
