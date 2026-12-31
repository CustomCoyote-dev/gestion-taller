import { ChevronRight, Package } from 'lucide-react'
import { Link } from 'react-router'
import { FechaCompromiso, InsigniaEstado, InsigniaUrgente, InsigniasPendientes } from '@/components/insignias-pedido'
import { NombreCliente } from '@/components/nombre-cliente'
import { Badge } from '@/components/ui/badge'
import type { PedidoResumen } from '@/hooks/use-pedidos'
import { faltasDe, porCompletar } from '@/lib/completo'
import { anticipoEnEspera } from '@/lib/pedidos'
import { sinPrisa } from '@/lib/retraso'
import { pesos, plural } from '@/lib/texto'
import type { EstadoGeneral } from '@/types/database'

const EN_PROCESO: EstadoGeneral[] = ['listo_para_producir', 'en_produccion']

/** Para el mostrador: estado, cliente y dinero. */
export function TarjetaPedido({ pedido: p }: { pedido: PedidoResumen }) {
  const faltas = faltasDe(p)
  const piezas = p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0)
  const productos = [...new Set(p.partidas_pedido.map((x) => x.tipo_producto))].join(', ')
  return (
    <Link
      to={`/pedidos/${p.id}`}
      className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 basis-64 space-y-2 max-sm:w-full">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{p.folio}</h2>
            <InsigniaEstado estado={p.estado_general} esperaAnticipo={anticipoEnEspera(p) > 0} />
            <InsigniaUrgente pedido={p} />
            {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
            {p.partidas_pedido.some((x) => x.estado_produccion === 'pausado_con_problema') && (
              <Badge variant="destructive">PENDIENTE</Badge>
            )}
          </div>
          <NombreCliente cliente={p.clientes} />
          {/* Incompleto no está agendado, aunque ya tuviera fecha. */}
          {!porCompletar(p) && <FechaCompromiso corta pendiente={!sinPrisa(p.estado_general)} iso={p.fecha_compromiso} cumplido={sinPrisa(p.estado_general)} />}
          {porCompletar(p) && (
            <p className="text-sm font-medium break-words text-red-800">
              Falta: {faltas.length > 0 ? faltas.join(', ') : 'fecha de entrega'}
            </p>
          )}
          {/* Antes de aprobarse, lo pendiente es el anticipo; ya terminado, no falta nada. */}
          {EN_PROCESO.includes(p.estado_general) && <InsigniasPendientes partidas={p.partidas_pedido} />}
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Package className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">
              {plural(piezas, 'pieza')}
              {productos && ` · ${productos}`}
            </span>
          </p>
        </div>
        {p.pedidos_financiero ? (
          <dl className="flex flex-wrap gap-x-4 text-sm sm:grid sm:grid-cols-[auto_auto]">
            <div className="flex gap-1.5 sm:contents">
              <dt className="text-muted-foreground">Total</dt>
              <dd className="font-medium sm:text-right">{pesos(p.pedidos_financiero.total)}</dd>
            </div>
            <div className="flex gap-1.5 sm:contents">
              <dt className="text-muted-foreground">Saldo</dt>
              <dd className="font-medium sm:text-right">{pesos(p.pedidos_financiero.saldo_pendiente)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Precios sin capturar</p>
        )}
      </div>
      <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}
