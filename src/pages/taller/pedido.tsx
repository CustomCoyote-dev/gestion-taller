import { ChevronRight, SearchX, TriangleAlert } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { BotonFicha } from '@/components/boton-ficha'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { IconoServicio } from '@/components/icono-servicio'
import { FechaCompromiso, InsigniaUrgente, InsigniaProduccion, InsigniasPendientes } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { NombreCliente } from '@/components/nombre-cliente'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Participantes } from '@/components/participantes'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { useClientesDelTaller, usePedidoTaller, type PedidoDelTaller } from '@/hooks/use-taller'
import { enTaller } from '@/lib/cola'
import { textoProducto } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { BotonEmpezar } from '@/pages/taller/boton-empezar'

/** El pedido completo en el taller: todos sus productos y quién trabaja en él. También lo abre el QR. */
export default function PaginaPedidoTaller() {
  const { id = '' } = useParams()
  const pedido = usePedidoTaller(id)

  if (pedido.data === undefined) {
    return pedido.isError ? (
      <ListaError error={pedido.error} reintentar={() => void pedido.refetch()} />
    ) : (
      <ListaCargando />
    )
  }
  if (pedido.data === null || pedido.data.partidas_pedido.length === 0) {
    return (
      <PantallaMensaje
        icono={SearchX}
        titulo="Este pedido no está en el taller"
        acciones={
          <Button asChild className="h-14 px-6 text-base">
            <Link to="/pedidos">Ver los pedidos</Link>
          </Button>
        }
      >
        Puede que todavía le falte algo, o que se haya cancelado.
      </PantallaMensaje>
    )
  }
  // Con un solo producto no hay qué elegir: ahí mismo está todo.
  if (pedido.data.partidas_pedido.length === 1) return <Navigate to={`/taller/${pedido.data.partidas_pedido[0].id}`} replace />
  return <Detalle pedido={pedido.data} />
}

function Detalle({ pedido: p }: { pedido: PedidoDelTaller }) {
  const yo = usePerfil()
  const esOperario = yo.rol === 'operario'
  // El administrador llega desde la lista, como Taller; a la ficha va con su botón.
  const aLaLista = esOperario || yo.rol === 'admin'
  const navegar = useNavigate()
  const cliente = useClientesDelTaller().data?.[p.id]
  const terminados = p.partidas_pedido.filter((x) => x.estado_produccion === 'terminado').length
  const terminado = terminados === p.partidas_pedido.length

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <EncabezadoDetalle
        volverA={aLaLista ? '/pedidos' : `/pedidos/${p.id}`}
        textoVolver={aLaLista ? 'Volver a pedidos' : 'Volver al pedido'}
        titulo={p.folio}
        insignias={
          <>
            <InsigniaUrgente pedido={p} />
            {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </>
        }
        accion={
          esOperario && <MenuUsuario />
        }
      />
      {yo.rol === 'admin' && <BotonFicha pedidoId={p.id} />}
      {p.tiene_cambios_pendientes && <AvisoModificado />}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <FechaCompromiso pendiente iso={p.fecha_compromiso} cumplido={terminado} className="text-base" />
        {cliente && <NombreCliente cliente={cliente} />}
      </div>

      <Participantes pedidoId={p.id} participantes={p.participantes_pedido} terminado={terminado} />

      <section aria-label="Productos" className="space-y-3">
        <h2 className="text-xl font-semibold">
          {terminado ? 'Todo está terminado' : `${terminados} de ${p.partidas_pedido.length} productos terminados`}
        </h2>
        <ul className="space-y-3">
          {p.partidas_pedido.map((x) => (
            <li key={x.id} className="rounded-xl border bg-card shadow-sm">
              <Link
                to={`/taller/${x.id}`}
                className="flex items-center gap-3 rounded-xl p-4 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="min-w-0 flex-1 space-y-2">
                  <span className="block text-lg font-semibold break-words">
                    {textoProducto(x)}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <IconoServicio servicio={x.servicio} />
                    <InsigniaProduccion estado={x.estado_produccion} />
                  </span>
                  {x.estado_produccion !== 'terminado' && <InsigniasPendientes partidas={[x]} />}
                </span>
                <ChevronRight className="size-8 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
              {enTaller(p) && (x.estado_produccion === 'en_espera' || x.estado_produccion === 'pausado_con_problema') && (
                <div className="px-4 pb-4">
                  <BotonEmpezar
                    partidaId={x.id}
                    producto={x.tipo_producto}
                    pausado={x.estado_produccion === 'pausado_con_problema'}
                    onEmpezado={() => void navegar(`/taller/${x.id}`)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-muted-foreground">
        Son {plural(p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0), 'pieza')} en total. El pedido se
        entrega completo.
      </p>
    </div>
  )
}

export function AvisoModificado() {
  return (
    <p className="flex items-start gap-3 rounded-md bg-destructive p-4 text-lg text-white">
      <TriangleAlert className="mt-1 size-6 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="font-bold">MODIFICADO.</span> Tienda pidió un cambio en este pedido. Pregunta a un administrador antes de seguir.
      </span>
    </p>
  )
}
