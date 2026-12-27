import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { FechaCompromiso, InsigniaPrioridad, InsigniaProduccion, InsigniasPendientes } from '@/components/insignias-pedido'
import { Badge } from '@/components/ui/badge'
import type { TrabajoResumen } from '@/hooks/use-taller'
import { ETIQUETA_ESTACION } from '@/lib/etiquetas'
import { plural } from '@/lib/texto'

export function TarjetaTrabajo({
  trabajo: t,
  cliente,
  operario,
}: {
  trabajo: TrabajoResumen
  cliente?: string
  /** Nombre, o `null` si nadie lo tiene. Sin definir, no se muestra. */
  operario?: string | null
}) {
  return (
    <Link
      to={`/taller/${t.id}`}
      className="flex h-full items-center gap-3 rounded-xl border bg-card p-4 shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-bold">{t.pedidos.folio}</h2>
          <InsigniaProduccion estado={t.estado_produccion} />
          {t.pedidos.prioridad !== 'normal' && <InsigniaPrioridad prioridad={t.pedidos.prioridad} />}
          {t.pedidos.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
        </div>
        {cliente && <p className="font-medium break-words">{cliente}</p>}
        <p className="flex flex-wrap items-center gap-2 text-lg">
          {t.tipo_producto} · {plural(t.cantidad_total_piezas, 'pieza')}
          <Badge variant="secondary">{ETIQUETA_ESTACION[t.estacion_asignada]}</Badge>
        </p>
        {operario !== undefined && (
          <p className={operario ? 'text-sm' : 'text-sm font-semibold'}>
            {operario ? `Operario: ${operario}` : 'Sin asignar'}
          </p>
        )}
        {t.estado_produccion !== 'terminado' && <InsigniasPendientes partidas={[t]} />}
        <FechaCompromiso
          iso={t.pedidos.fecha_compromiso}
          cumplido={t.estado_produccion === 'terminado'}
          className="text-base"
        />
      </div>
      <ChevronRight className="size-8 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}
