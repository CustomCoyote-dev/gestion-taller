import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { IconoServicio } from '@/components/icono-servicio'
import { FechaCompromiso, InsigniaPrioridad, SemaforoPedido } from '@/components/insignias-pedido'
import { Badge } from '@/components/ui/badge'
import { nombreCliente } from '@/hooks/use-clientes'
import { conProblema, type PedidoPizarron } from '@/hooks/use-pizarron'
import { nombresFaltantes } from '@/lib/nombres'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Solo lo que se busca de un vistazo. Todo lo demás está a un toque. */
export function TarjetaPizarron({
  pedido: p,
  onAbrir,
}: {
  pedido: PedidoPizarron
  /** Sin definir: el toque lleva al pedido completo. */
  onAbrir?: () => void
}) {
  const problema = conProblema(p)
  const servicios = [...new Set(p.partidas_pedido.map((x) => x.servicio))]
  const piezas = p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0)
  const estilo = cn(
    'flex size-full items-center gap-2 rounded-xl border bg-card p-4 text-left shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
    (problema || p.tiene_cambios_pendientes) && 'border-red-400',
  )
  const contenido = (
    <>
      <span className="block min-w-0 flex-1 space-y-2 self-start">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-2xl font-bold">{p.folio}</span>
          {problema && <Badge variant="destructive">PROBLEMA</Badge>}
          {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          {(p.prioridad === 'urgente' || p.prioridad === 'alta') && <InsigniaPrioridad prioridad={p.prioridad} />}
        </span>
        <span className="block font-medium break-words">
          {p.clientes ? nombreCliente(p.clientes) : 'Cliente no disponible'}
        </span>
        <FechaCompromiso corta iso={p.fecha_compromiso} cumplido={p.estado_general === 'entregado'} />
        <span className="flex flex-wrap items-center gap-2">
          {servicios.map((s) => (
            <IconoServicio key={s} servicio={s} />
          ))}
          <span className="text-sm font-medium">{plural(piezas, 'pieza')}</span>
          <SemaforoPedido partidas={p.partidas_pedido} />
          {p.partidas_pedido.some((x) => nombresFaltantes(x) > 0) && (
            <Badge variant="outline" className="border-red-300 bg-red-50 text-red-800">
              Faltan nombres
            </Badge>
          )}
        </span>
      </span>
      <ChevronRight className="size-7 shrink-0 text-muted-foreground" aria-hidden />
    </>
  )
  return onAbrir ? (
    <button type="button" className={estilo} onClick={onAbrir}>
      {contenido}
    </button>
  ) : (
    <Link to={`/pedidos/${p.id}`} className={estilo}>
      {contenido}
    </Link>
  )
}
