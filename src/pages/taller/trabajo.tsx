import { ArrowRight, SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { BotonFicha } from '@/components/boton-ficha'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaCompromiso, InsigniaUrgente, InsigniaProduccion } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { NombreCliente } from '@/components/nombre-cliente'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Participantes } from '@/components/participantes'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { useClientesDelTaller, useTrabajo, type PedidoDelTaller, type Trabajo } from '@/hooks/use-taller'
import { enTaller, todoTerminado } from '@/lib/cola'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { textoProducto } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { GuiaTrabajo } from '@/pages/taller/guia-trabajo'
import { AvisoModificado } from '@/pages/taller/pedido'

export default function PaginaTrabajo() {
  const { id = '' } = useParams()
  const trabajo = useTrabajo(id)

  if (trabajo.data === undefined) {
    return trabajo.isError ? (
      <ListaError error={trabajo.error} reintentar={() => void trabajo.refetch()} />
    ) : (
      <ListaCargando />
    )
  }
  if (trabajo.data === null) {
    return (
      <PantallaMensaje
        icono={SearchX}
        titulo="Este trabajo no está disponible"
        acciones={
          <Button asChild className="h-12 px-6">
            <Link to="/pedidos">Ver los pedidos</Link>
          </Button>
        }
      >
        Puede haberse eliminado, o el pedido ya no está en el taller.
      </PantallaMensaje>
    )
  }
  return <DetalleTrabajo key={id} trabajo={trabajo.data} />
}

function DetalleTrabajo({ trabajo: t }: { trabajo: Trabajo }) {
  const yo = usePerfil()
  const esOperario = yo.rol === 'operario'
  const clientes = useClientesDelTaller()
  const pedido = t.pedidos
  const cliente = clientes.data?.[pedido.id]
  const otros = pedido.partidas_pedido.filter((x) => x.id !== t.id)
  // Taller y el administrador, a la lista o al pedido completo; el encargado, a la ficha de donde vino.
  const volverA = yo.rol === 'encargado_taller' ? `/pedidos/${pedido.id}` : otros.length > 0 ? `/taller/pedido/${pedido.id}` : '/pedidos'
  const enOperacion = enTaller(pedido)
  // Mientras se trabaja, lo que toca hacer va antes. Quien no se ha anotado ve arriba cómo ayudar.
  const trabajoPrimero =
    t.estado_produccion === 'en_proceso' && (!esOperario || pedido.participantes_pedido.some((x) => x.usuario_id === yo.id))
  const delPedido = (
    <div className="grid items-start gap-4 empty:hidden lg:grid-flow-col lg:auto-cols-fr">
      {otros.length > 0 && <OtrosProductos pedido={pedido} otros={otros} terminado={t.estado_produccion === 'terminado'} />}
      <Participantes pedidoId={pedido.id} participantes={pedido.participantes_pedido} terminado={todoTerminado(pedido)} />
    </div>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-4 lg:max-w-none">
      <EncabezadoDetalle
        volverA={volverA}
        textoVolver={volverA === '/pedidos' ? 'Volver a pedidos' : 'Volver al pedido completo'}
        titulo={pedido.folio}
        insignias={
          <>
            <InsigniaProduccion estado={t.estado_produccion} />
            <InsigniaUrgente pedido={pedido} />
            {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </>
        }
        accion={
          esOperario && <MenuUsuario />
        }
      />

      {yo.rol === 'admin' && <BotonFicha pedidoId={pedido.id} />}
      {pedido.tiene_cambios_pendientes && <AvisoModificado />}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="text-2xl font-bold break-words sm:text-3xl">
          {textoProducto(t)}
        </p>
        <FechaCompromiso
          corta
          iso={pedido.fecha_compromiso}
          cumplido={t.estado_produccion === 'terminado'}
          className="text-base"
        />
        {esOperario && (clientes.isPending ? <p>Cargando cliente…</p> : <NombreCliente cliente={cliente} />)}
      </div>

      {!trabajoPrimero && delPedido}

      {!enOperacion && (
        <p className="rounded-md bg-secondary p-4 text-lg text-secondary-foreground">
          El pedido está en “{ETIQUETA_ESTADO[pedido.estado_general]}”. No hay trabajo que hacer aquí.
        </p>
      )}

      <GuiaTrabajo trabajo={t} enOperacion={enOperacion} />
      {trabajoPrimero && delPedido}

      <p className="text-sm text-muted-foreground">
        Orden v{pedido.version_orden}. Si tu hoja impresa dice otra, pide una nueva.
      </p>
    </div>
  )
}

/** El pedido no acaba con este producto. Al terminarlo, lleva al que sigue. */
function OtrosProductos({
  pedido,
  otros,
  terminado,
}: {
  pedido: PedidoDelTaller
  otros: PedidoDelTaller['partidas_pedido']
  terminado: boolean
}) {
  const pendientes = otros.filter((x) => x.estado_produccion !== 'terminado')
  const sigue = terminado ? pendientes[0] : undefined
  return (
    <div className={cn('space-y-3 rounded-xl border p-4', sigue ? 'border-2 border-primary bg-card' : 'bg-secondary')}>
      <p className={cn('font-medium', sigue && 'text-lg')}>
        {pendientes.length === 0
          ? 'Los demás productos de este pedido ya están terminados.'
          : `${sigue ? 'Todavía falta' : 'Este pedido también lleva'}: ${pendientes
              .map((x) => `${plural(x.cantidad_total_piezas, 'pieza')} de ${x.tipo_producto}`)
              .join(', ')}.`}
      </p>
      <Button asChild variant={sigue ? 'default' : 'outline'} className={sigue ? 'h-14 w-full text-lg' : 'h-12 bg-card'}>
        <Link to={sigue ? `/taller/${sigue.id}` : `/taller/pedido/${pedido.id}`}>
          {sigue ? `Seguir con ${sigue.tipo_producto}` : 'Ver el pedido completo'}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  )
}
