import { ArrowRight, ExternalLink, SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaCompromiso, InsigniaPrioridad, InsigniaProduccion } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Participantes } from '@/components/participantes'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { todoTerminado } from '@/hooks/use-pizarron'
import { useClientesDelTaller, useTrabajo, type PedidoDelTaller, type Trabajo } from '@/hooks/use-taller'
import { ESTADOS_OPERATIVOS } from '@/lib/cola'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { GuiaTrabajo } from '@/pages/taller/guia-trabajo'
import { AvisoModificado } from '@/pages/taller/pedido'

const VOLVER: Record<string, string> = { '/taller': 'Volver a trabajos', '/pizarron': 'Volver al Pizarrón' }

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
            <Link to="/pizarron">Ver el Pizarrón</Link>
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
  const volverA =
    otros.length > 0
      ? `/taller/pedido/${pedido.id}`
      : esOperario && !pedido.participantes_pedido.some((x) => x.usuario_id === yo.id)
        ? '/pizarron'
        : '/taller'
  const enOperacion = (ESTADOS_OPERATIVOS as readonly string[]).includes(pedido.estado_general)

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <EncabezadoDetalle
        volverA={volverA}
        textoVolver={VOLVER[volverA] ?? 'Volver al pedido completo'}
        titulo={pedido.folio}
        insignias={
          <>
            <InsigniaProduccion estado={t.estado_produccion} />
            {pedido.prioridad !== 'normal' && <InsigniaPrioridad prioridad={pedido.prioridad} />}
            {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </>
        }
        accion={
          esOperario ? (
            <MenuUsuario />
          ) : (
            <Button asChild variant="outline" className="h-12 bg-card">
              <Link to={`/pedidos/${pedido.id}`}>
                <ExternalLink aria-hidden />
                Pedido
              </Link>
            </Button>
          )
        }
      />

      {pedido.tiene_cambios_pendientes && <AvisoModificado />}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="text-2xl font-bold break-words sm:text-3xl">
          {t.cantidad_total_piezas} × {t.tipo_producto}
          {t.marca && ` ${t.marca}`}
        </p>
        <FechaCompromiso
          corta
          iso={pedido.fecha_compromiso}
          cumplido={t.estado_produccion === 'terminado'}
          className="text-base"
        />
        {esOperario && (
          <p className="break-words">
            {cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando cliente…' : 'Cliente no disponible'}
          </p>
        )}
      </div>

      {otros.length > 0 && <OtrosProductos pedido={pedido} otros={otros} terminado={t.estado_produccion === 'terminado'} />}
      <Participantes pedidoId={pedido.id} participantes={pedido.participantes_pedido} terminado={todoTerminado(pedido)} />

      {!enOperacion && (
        <p className="rounded-md bg-secondary p-4 text-lg text-secondary-foreground">
          El pedido está en “{ETIQUETA_ESTADO[pedido.estado_general]}”. No hay trabajo que hacer aquí.
        </p>
      )}

      <GuiaTrabajo trabajo={t} enOperacion={enOperacion} />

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
