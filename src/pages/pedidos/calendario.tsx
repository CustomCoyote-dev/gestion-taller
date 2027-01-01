import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { PedidoResumen } from '@/hooks/use-pedidos'
import { cuadriculaMes, nombreDia, nombreMes, sumarMeses } from '@/lib/agenda'
import { cargaPorDia, piezasDe, SIN_CARGA, textoCarga } from '@/lib/carga'
import { conPendientes, conProblema, vencido } from '@/lib/cola'
import { porCompletar } from '@/lib/completo'
import { diaLocal, esUrgente, hoy } from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

/** De lo más a lo menos urgente: el día toma el primero que tenga alguno de sus pedidos. Texto y fondo cumplen AA. */
const TONOS = [
  { clave: 'rojo', color: 'bg-red-600 text-white hover:bg-red-700', texto: 'Urgente, vencido, modificado o en pausa' },
  { clave: 'ambar', color: 'bg-amber-400 text-amber-950 hover:bg-amber-500', texto: 'Falta diseño, ponchado, piezas, nombres o anticipo' },
  { clave: 'azul', color: 'bg-sky-700 text-white hover:bg-sky-800', texto: 'En el taller, sin pendientes' },
  { clave: 'verde', color: 'bg-emerald-700 text-white hover:bg-emerald-800', texto: 'Listo para entregar o entregado' },
] as const

function tonoDe(p: PedidoResumen): (typeof TONOS)[number]['clave'] {
  if (p.estado_general === 'entregado') return 'verde'
  if (esUrgente(p) || p.tiene_cambios_pendientes || conProblema(p) || vencido(p)) return 'rojo'
  if (p.estado_general === 'listo_entrega') return 'verde'
  return conPendientes(p) || porCompletar(p) ? 'ambar' : 'azul'
}

/** Mes con cada día del color de su pedido más urgente. Al tocar un día, sus pedidos aparecen debajo. */
export function Calendario({
  pedidos,
  tarjetas,
}: {
  pedidos: PedidoResumen[]
  tarjetas: (pedidos: PedidoResumen[]) => ReactNode
}) {
  const actual = hoy()
  const [mes, setMes] = useState(actual.slice(0, 7))
  const [elegido, setElegido] = useState<string>(actual)
  const vencidos = pedidos.filter(vencido)
  const sinFecha = pedidos.filter((p) => p.fecha_compromiso === null)
  const carga = cargaPorDia(pedidos)
  const porDia = new Map<string, PedidoResumen[]>()
  for (const p of pedidos) {
    if (!p.fecha_compromiso) continue
    const dia = diaLocal(p.fecha_compromiso)
    porDia.set(dia, [...(porDia.get(dia) ?? []), p])
  }
  // Si el último de los de arriba se resuelve, se vuelve al día de hoy.
  const aparte: Record<string, PedidoResumen[]> = { vencidos, sin_fecha: sinFecha }
  const seleccion = aparte[elegido]?.length === 0 ? actual : elegido
  const visibles = aparte[seleccion] ?? porDia.get(seleccion) ?? []

  return (
    <div className="space-y-4">
      {vencidos.length > 0 && (
        <Aparte
          elegido={seleccion === 'vencidos'}
          className="bg-destructive text-white hover:bg-destructive/90"
          onElegir={() => setElegido('vencidos')}
        >
          {plural(vencidos.length, 'vencido')} — ver
        </Aparte>
      )}
      {sinFecha.length > 0 && (
        <Aparte
          elegido={seleccion === 'sin_fecha'}
          className="border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
          onElegir={() => setElegido('sin_fecha')}
        >
          {sinFecha.length} sin fecha de entrega — ver
        </Aparte>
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
        <div className="grid grid-cols-7 gap-1.5">
          {cuadriculaMes(mes).map((dia, i) => {
            if (!dia) return <span key={`hueco-${i}`} />
            const delDia = porDia.get(dia) ?? []
            const suma = carga.get(dia) ?? SIN_CARGA
            const claves = delDia.map(tonoDe)
            const tono = TONOS.find((t) => claves.includes(t.clave))
            return (
              <button
                key={dia}
                type="button"
                aria-label={`${nombreDia(dia)}: ${tono ? `${textoCarga(suma)}. ${tono.texto}` : 'sin pedidos'}`}
                aria-pressed={dia === seleccion}
                aria-current={dia === actual ? 'date' : undefined}
                className={cn(
                  'relative flex min-h-14 min-w-0 flex-col items-center justify-center rounded-md text-base leading-tight tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:min-h-16',
                  tono ? cn('font-semibold', tono.color) : 'hover:bg-accent',
                  dia === actual && 'font-bold underline decoration-2 underline-offset-4',
                  // Por fuera, para no tapar el color del día.
                  dia === seleccion && 'outline-2 outline-offset-1 outline-primary',
                )}
                onClick={() => setElegido(dia)}
              >
                {Number(dia.slice(8))}
                {delDia.length > 1 && <span className="text-xs font-medium sm:absolute sm:top-0.5 sm:right-1">×{delDia.length}</span>}
                {suma.pedidos > 0 && (
                  <span className="text-xs font-medium whitespace-nowrap">
                    {suma.piezas.toLocaleString('es-MX')}
                    <span className="max-sm:sr-only"> pzas</span>
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="mt-3 px-1 text-sm text-muted-foreground">Debajo de cada día, sus piezas. Con más de un pedido, ×2, ×3…</p>
        <ul aria-label="Colores" className="mt-3 grid gap-x-4 gap-y-1.5 border-t px-1 pt-3 text-sm sm:grid-cols-2">
          {TONOS.map((t) => (
            <li key={t.clave} className="flex items-center gap-2">
              <span className={cn('size-5 shrink-0 rounded', t.color)} aria-hidden />
              {t.texto}
            </li>
          ))}
        </ul>
      </section>

      <section aria-live="polite" className="space-y-3">
        <h2 className="text-lg font-semibold">
          {seleccion === 'vencidos' ? 'Vencidos' : seleccion === 'sin_fecha' ? 'Sin fecha de entrega' : nombreDia(seleccion)}
          {visibles.length > 0 && (
            <span className="text-muted-foreground">
              {' '}
              ({plural(visibles.length, 'pedido')} · {plural(visibles.reduce((suma, p) => suma + piezasDe(p), 0), 'pieza')})
            </span>
          )}
        </h2>
        {visibles.length > 0 ? tarjetas(visibles) : <p className="text-muted-foreground">Sin pedidos este día.</p>}
      </section>
    </div>
  )
}

/** Los que no se encuentran buscando un día. */
function Aparte({
  elegido,
  className,
  onElegir,
  children,
}: {
  elegido: boolean
  className: string
  onElegir: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={elegido}
      className={cn(
        'flex min-h-12 w-full items-center gap-2 rounded-lg px-4 py-2 text-left font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
      onClick={onElegir}
    >
      <TriangleAlert className="size-5 shrink-0" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-5 shrink-0" aria-hidden />
    </button>
  )
}
