import { ChevronRight, UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import { IconoServicio } from '@/components/icono-servicio'
import { FechaCompromiso, InsigniaEstado, InsigniaPausa, InsigniasPendientes, InsigniaUrgente } from '@/components/insignias-pedido'
import { NombreCliente } from '@/components/nombre-cliente'
import { Badge } from '@/components/ui/badge'
import { usePerfil } from '@/contexts/auth-context'
import { nombreParticipante } from '@/hooks/use-participantes'
import type { PedidoResumen } from '@/hooks/use-pedidos'
import type { PedidoDelTaller } from '@/hooks/use-taller'
import { conProblema } from '@/lib/cola'
import { textoProducto } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Más productos que estos se resumen en “y 2 más”. */
const PRINCIPALES = 2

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
          {problema && <InsigniaPausa />}
          {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          <InsigniaUrgente pedido={p} />
        </span>
        <span className="block leading-snug font-semibold break-words">
          {p.partidas_pedido.slice(0, PRINCIPALES).map((x) => (
            <span key={x.id} className="block">
              {textoProducto(x)}
            </span>
          ))}
          {p.partidas_pedido.length > PRINCIPALES && (
            <span className="block text-sm font-medium text-muted-foreground">
              y {plural(p.partidas_pedido.length - PRINCIPALES, 'producto')} más
            </span>
          )}
        </span>
        {p.clientes && <NombreCliente cliente={p.clientes} />}
        <FechaCompromiso corta pendiente iso={p.fecha_compromiso} cumplido={p.estado_general === 'entregado'} />
        <span className="flex flex-wrap items-center gap-2">
          {servicios.map((s) => (
            <IconoServicio key={s} servicio={s} />
          ))}
          {p.partidas_pedido.length > 1 && <span className="text-sm font-medium">{plural(piezas, 'pieza')} en total</span>}
          <InsigniasPendientes partidas={p.partidas_pedido} />
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm empty:hidden">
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
