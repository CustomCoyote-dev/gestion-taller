import { ChevronRight, UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import { IconoServicio } from '@/components/icono-servicio'
import { FechaCompromiso, InsigniaEstado, InsigniaPrioridad, SemaforoPedido } from '@/components/insignias-pedido'
import { Badge } from '@/components/ui/badge'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { nombreParticipante } from '@/hooks/use-participantes'
import type { PedidoResumen } from '@/hooks/use-pedidos'
import type { PedidoDelTaller } from '@/hooks/use-taller'
import { conProblema } from '@/lib/cola'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Solo lo que se busca de un vistazo. Todo lo demás está a un toque. */
export function TarjetaTaller({
  pedido: p,
  a = `/pedidos/${p.id}`,
  conEstado = false,
}: {
  /** Con `PedidoDelTaller` no lleva cliente: así lo ve el operario. */
  pedido: PedidoDelTaller & { clientes?: PedidoResumen['clientes'] }
  /** Por defecto, el pedido completo. */
  a?: string
  conEstado?: boolean
}) {
  const yo = usePerfil()
  const problema = conProblema(p)
  const terminados = p.partidas_pedido.filter((x) => x.estado_produccion === 'terminado').length
  const servicios = [...new Set(p.partidas_pedido.map((x) => x.servicio))]
  const piezas = p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0)
  return (
    <Link
      to={a}
      className={cn(
        'flex size-full items-center gap-2 rounded-xl border bg-card p-4 text-left shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
        (problema || p.tiene_cambios_pendientes) && 'border-red-400',
      )}
    >
      <span className="block min-w-0 flex-1 space-y-2 self-start">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-2xl font-bold">{p.folio}</span>
          {conEstado && <InsigniaEstado estado={p.estado_general} />}
          {problema && <Badge variant="destructive">PROBLEMA</Badge>}
          {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          {(p.prioridad === 'urgente' || p.prioridad === 'alta') && <InsigniaPrioridad prioridad={p.prioridad} />}
        </span>
        {p.clientes && <span className="block font-medium break-words">{nombreCliente(p.clientes)}</span>}
        <FechaCompromiso corta pendiente iso={p.fecha_compromiso} cumplido={p.estado_general === 'entregado'} />
        <span className="flex flex-wrap items-center gap-2">
          {servicios.map((s) => (
            <IconoServicio key={s} servicio={s} />
          ))}
          <span className="text-sm font-medium">{plural(piezas, 'pieza')}</span>
          <SemaforoPedido partidas={p.partidas_pedido} />
          {p.partidas_pedido.some((x) => x.nombres_esperados !== null) && (
            <Badge variant="outline" className="border-red-300 bg-red-50 text-red-800">
              Faltan nombres
            </Badge>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {terminados > 0 && terminados === p.partidas_pedido.length ? (
            <span className="font-medium text-emerald-800">Terminado</span>
          ) : (
            p.partidas_pedido.length > 1 && (
              <span className="tabular-nums">
                {terminados} de {p.partidas_pedido.length} productos terminados
              </span>
            )
          )}
          {p.participantes_pedido.length > 0 && (
            <span className="flex min-w-0 items-center gap-1.5">
              <UsersRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="sr-only">Trabajan:</span>
              <span className="min-w-0 break-words">
                {p.participantes_pedido.map((x) => (x.usuario_id === yo.id ? 'Tú' : nombreParticipante(x))).join(', ')}
              </span>
            </span>
          )}
        </span>
      </span>
      <ChevronRight className="size-7 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}
