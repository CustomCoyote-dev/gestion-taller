import { ExternalLink, SearchX, TriangleAlert } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaCompromiso, InsigniaPrioridad, InsigniaProduccion } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useClientesDeMisPartidas, useTrabajo, type Trabajo } from '@/hooks/use-taller'
import { ESTADOS_OPERATIVOS } from '@/lib/cola'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { GuiaTrabajo } from '@/pages/taller/guia-trabajo'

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
            <Link to="/taller">Ver mis trabajos</Link>
          </Button>
        }
      >
        Puede haberse asignado a otra persona o eliminado.
      </PantallaMensaje>
    )
  }
  return <DetalleTrabajo key={id} trabajo={trabajo.data} />
}

function DetalleTrabajo({ trabajo: t }: { trabajo: Trabajo }) {
  const esOperario = usePerfil().rol === 'operario'
  const clientes = useClientesDeMisPartidas()
  const pedido = t.pedidos
  const cliente = clientes.data?.[pedido.id]
  const enOperacion = (ESTADOS_OPERATIVOS as readonly string[]).includes(pedido.estado_general)

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <EncabezadoDetalle
        volverA="/taller"
        textoVolver="Volver a trabajos"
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

      {pedido.tiene_cambios_pendientes && (
        <p className="flex items-start gap-3 rounded-md bg-destructive p-4 text-lg text-white">
          <TriangleAlert className="mt-1 size-6 shrink-0" aria-hidden />
          <span className="min-w-0">
            <span className="font-bold">MODIFICADO.</span> Tienda pidió un cambio en este pedido. Pregunta al encargado antes de
            seguir.
          </span>
        </p>
      )}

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
        {esOperario ? (
          <p className="break-words">
            {cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando cliente…' : 'Cliente no disponible'}
          </p>
        ) : (
          !t.operario_asignado_id && <p className="font-semibold">Sin asignar</p>
        )}
      </div>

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
