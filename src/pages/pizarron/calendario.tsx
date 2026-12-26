import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { conProblema, vencido, type PedidoPizarron } from '@/hooks/use-pizarron'
import { cuadriculaMes, nombreDia, nombreMes, sumarMeses } from '@/lib/agenda'
import { diaLocal, hoy } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

const PUNTOS = [
  { clave: 'rojo', color: 'bg-red-600', texto: 'Urgente, con problema o vencido' },
  { clave: 'azul', color: 'bg-sky-600', texto: 'En el taller' },
  { clave: 'verde', color: 'bg-emerald-600', texto: 'Listo para entregar' },
] as const

function puntoDe(p: PedidoPizarron): (typeof PUNTOS)[number]['clave'] {
  if (p.estado_general === 'entregado') return 'verde'
  if (p.prioridad === 'urgente' || p.tiene_cambios_pendientes || conProblema(p) || vencido(p)) return 'rojo'
  return p.estado_general === 'listo_entrega' ? 'verde' : 'azul'
}

/** Mes con puntos por día. Al tocar un día, sus pedidos aparecen debajo. */
export function Calendario({
  pedidos,
  tarjetas,
}: {
  pedidos: PedidoPizarron[]
  tarjetas: (pedidos: PedidoPizarron[]) => ReactNode
}) {
  const actual = hoy()
  const [mes, setMes] = useState(actual.slice(0, 7))
  const [elegido, setElegido] = useState<string>(actual)
  const vencidos = pedidos.filter(vencido)
  const porDia = new Map<string, PedidoPizarron[]>()
  for (const p of pedidos) {
    if (!p.fecha_compromiso) continue
    const dia = diaLocal(p.fecha_compromiso)
    porDia.set(dia, [...(porDia.get(dia) ?? []), p])
  }
  // Si el último vencido se resuelve, se vuelve al día de hoy.
  const seleccion = elegido === 'vencidos' && vencidos.length === 0 ? actual : elegido
  const visibles = seleccion === 'vencidos' ? vencidos : (porDia.get(seleccion) ?? [])

  return (
    <div className="space-y-4">
      {vencidos.length > 0 && (
        <button
          type="button"
          aria-pressed={seleccion === 'vencidos'}
          className="flex min-h-12 w-full items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-left font-semibold text-white outline-none hover:bg-destructive/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={() => setElegido('vencidos')}
        >
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          <span className="flex-1">{plural(vencidos.length, 'vencido')} — ver</span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </button>
      )}

      <section aria-label="Calendario" className="rounded-xl border bg-card p-2 shadow-sm sm:p-4">
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="size-11" aria-label="Mes anterior" onClick={() => setMes(sumarMeses(mes, -1))}>
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <h2 className="min-w-0 flex-1 text-center font-semibold" aria-live="polite">
            {nombreMes(mes)}
          </h2>
          <Button
            variant="ghost"
            className="size-11"
            aria-label="Mes siguiente"
            onClick={() => setMes(sumarMeses(mes, 1))}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
          <Button
            variant="outline"
            className="h-11"
            onClick={() => {
              setMes(actual.slice(0, 7))
              setElegido(actual)
            }}
          >
            Hoy
          </Button>
        </div>
        <div className="mt-2 grid grid-cols-7 text-center text-xs font-medium text-muted-foreground" aria-hidden>
          {DIAS.map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cuadriculaMes(mes).map((dia, i) => {
            if (!dia) return <span key={`hueco-${i}`} />
            const delDia = porDia.get(dia) ?? []
            const colores = new Set(delDia.map(puntoDe))
            return (
              <button
                key={dia}
                type="button"
                aria-label={`${nombreDia(dia)}: ${delDia.length === 0 ? 'sin pedidos' : plural(delDia.length, 'pedido')}${colores.has('rojo') ? ', con atención' : ''}`}
                aria-pressed={dia === seleccion}
                aria-current={dia === actual ? 'date' : undefined}
                className={cn(
                  'flex min-h-12 flex-col items-center justify-center gap-1 rounded-md border border-transparent text-sm tabular-nums outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  dia === actual && 'border-primary font-bold',
                  dia === seleccion && 'bg-secondary font-bold text-primary',
                )}
                onClick={() => setElegido(dia)}
              >
                {Number(dia.slice(8))}
                <span className="flex h-2 gap-1">
                  {PUNTOS.filter((p) => colores.has(p.clave)).map((p) => (
                    <span key={p.clave} className={cn('size-2 rounded-full', p.color)} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t px-1 pt-3 text-xs text-muted-foreground">
          {PUNTOS.map((p) => (
            <li key={p.clave} className="flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', p.color)} aria-hidden />
              {p.texto}
            </li>
          ))}
        </ul>
      </section>

      <section aria-live="polite" className="space-y-3">
        <h2 className="text-lg font-semibold">
          {seleccion === 'vencidos' ? 'Vencidos' : nombreDia(seleccion)}
          {visibles.length > 0 && <span className="text-muted-foreground"> ({visibles.length})</span>}
        </h2>
        {visibles.length > 0 ? tarjetas(visibles) : <p className="text-muted-foreground">Sin pedidos este día.</p>}
      </section>
    </div>
  )
}
