import { ExternalLink, SearchX, TriangleAlert } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { DiagramaProducto } from '@/components/diagrama-producto'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaCompromiso, InsigniaPrioridad, InsigniaProduccion } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { NombreColor } from '@/components/muestra-color'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useClientesDeMisPartidas, useTrabajo, type Trabajo } from '@/hooks/use-taller'
import { ESTADOS_OPERATIVOS } from '@/lib/cola'
import { ETIQUETA_ESTACION, ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { PasosTrabajo } from '@/pages/taller/pasos'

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
  const colores = Array.isArray(t.matriz_tallas_colores)
    ? [...new Set(t.matriz_tallas_colores.map((fila) => String(fila.color ?? '')).filter(Boolean))]
    : []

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

      <Card className="grid gap-4 p-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center gap-4">
            <p className="shrink-0 text-center">
              <span className="block text-6xl leading-none font-bold tabular-nums">{t.cantidad_total_piezas}</span>
              <span className="text-sm font-medium">{t.cantidad_total_piezas === 1 ? 'pieza' : 'piezas'}</span>
            </p>
            <div className="min-w-0 border-l pl-4">
              <p className="text-lg font-medium break-words">{t.tipo_producto}</p>
              {t.marca && <p className="text-2xl font-bold break-words">{t.marca}</p>}
            </div>
          </div>
          {colores.length > 0 && (
            <ul aria-label="Colores" className="flex flex-wrap gap-x-4 gap-y-1 text-lg font-medium">
              {colores.map((color) => (
                <li key={color} className="min-w-0">
                  <NombreColor color={color} />
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <FechaCompromiso
              corta
              iso={pedido.fecha_compromiso}
              cumplido={t.estado_produccion === 'terminado'}
              className="text-base"
            />
            <Badge variant="secondary">{ETIQUETA_ESTACION[t.estacion_asignada]}</Badge>
          </div>
          {esOperario ? (
            <p className="break-words">
              {cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando cliente…' : 'Cliente no disponible'}
            </p>
          ) : (
            !t.operario_asignado_id && <p className="font-semibold">Sin asignar</p>
          )}
          <p className="text-sm text-muted-foreground">
            Orden v{pedido.version_orden}. Si tu hoja impresa dice otra, pide una nueva.
          </p>
        </div>
        <DiagramaProducto tipo={t.tipo_producto} ubicaciones={t.ubicaciones_partida} className="mx-auto max-w-56 border-0 p-0 sm:max-w-72" />
      </Card>

      {!enOperacion && (
        <p className="rounded-md bg-secondary p-4 text-lg text-secondary-foreground">
          El pedido está en “{ETIQUETA_ESTADO[pedido.estado_general]}”. No hay trabajo que hacer aquí.
        </p>
      )}

      <PasosTrabajo trabajo={t} enOperacion={enOperacion} />
    </div>
  )
}
