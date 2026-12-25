import { CalendarClock, CalendarX2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  ETIQUETA_ARTE,
  ETIQUETA_ESTADO,
  ETIQUETA_PIEZAS,
  ETIQUETA_PRIORIDAD,
  ETIQUETA_PRODUCCION,
} from '@/lib/etiquetas'
import { diaLocal, hoy } from '@/lib/pedidos'
import { diasDesde } from '@/lib/retraso'
import { fecha, plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import type { EstadoArte, EstadoGeneral, EstadoPiezas, EstadoProduccion, Prioridad } from '@/types/database'

const GRIS = 'border-slate-300 bg-slate-100 text-slate-700'
const AZUL = 'border-sky-300 bg-sky-50 text-sky-800'
const AMARILLO = 'border-amber-300 bg-amber-50 text-amber-900'
const VERDE = 'border-emerald-300 bg-emerald-50 text-emerald-800'
const ROJO = 'border-red-300 bg-red-50 text-red-800'

const COLOR_ESTADO: Record<EstadoGeneral, string> = {
  cotizacion: GRIS,
  en_preparacion: AMARILLO,
  listo_para_producir: VERDE,
  en_produccion: AZUL,
  control_calidad: AZUL,
  listo_entrega: VERDE,
  entregado: GRIS,
  cancelado: ROJO,
}

const COLOR_PRIORIDAD: Record<Prioridad, string> = { baja: GRIS, normal: GRIS, alta: AMARILLO, urgente: ROJO }

type Luz = 'rojo' | 'amarillo' | 'verde'

const ESTILO_LUZ: Record<Luz, { caja: string; punto: string }> = {
  rojo: { caja: ROJO, punto: 'bg-red-600' },
  amarillo: { caja: AMARILLO, punto: 'bg-amber-500' },
  verde: { caja: VERDE, punto: 'bg-emerald-600' },
}

const LUZ_ARTE: Record<EstadoArte, Luz> = {
  pendiente: 'rojo',
  en_ponchador: 'amarillo',
  por_revisar: 'amarillo',
  listo: 'verde',
}

const LUZ_PIEZAS: Record<EstadoPiezas, Luz> = {
  por_pedir: 'rojo',
  pedido_en_camino: 'rojo',
  esperando_cliente: 'rojo',
  recibido_parcial: 'amarillo',
  completo_en_taller: 'verde',
}

const COLOR_PRODUCCION: Record<EstadoProduccion, string> = {
  en_espera: GRIS,
  en_proceso: AZUL,
  pausado_con_problema: ROJO,
  terminado: VERDE,
}

export function InsigniaEstado({ estado }: { estado: EstadoGeneral }) {
  return (
    <Badge variant="outline" className={COLOR_ESTADO[estado]}>
      {ETIQUETA_ESTADO[estado]}
    </Badge>
  )
}

export function InsigniaPrioridad({ prioridad }: { prioridad: Prioridad }) {
  return (
    <Badge variant="outline" className={COLOR_PRIORIDAD[prioridad]}>
      Prioridad: {ETIQUETA_PRIORIDAD[prioridad]}
    </Badge>
  )
}

export function InsigniaProduccion({ estado }: { estado: EstadoProduccion }) {
  return (
    <Badge variant="outline" className={COLOR_PRODUCCION[estado]}>
      {ETIQUETA_PRODUCCION[estado]}
    </Badge>
  )
}

export function SemaforoDual({ arte, piezas }: { arte: EstadoArte; piezas: EstadoPiezas }) {
  return (
    <div className="flex flex-wrap gap-2">
      <InsigniaLuz luz={LUZ_ARTE[arte]} texto={`Arte: ${ETIQUETA_ARTE[arte]}`} />
      <InsigniaLuz luz={LUZ_PIEZAS[piezas]} texto={`Piezas: ${ETIQUETA_PIEZAS[piezas]}`} />
    </div>
  )
}

function InsigniaLuz({ luz, texto }: { luz: Luz; texto: string }) {
  return (
    <Badge variant="outline" className={cn('gap-1.5', ESTILO_LUZ[luz].caja)}>
      <span className={cn('size-3 rounded-full', ESTILO_LUZ[luz].punto)} aria-hidden />
      {texto}
    </Badge>
  )
}

/** Fecha compromiso, resaltada si ya venció o vence hoy. */
export function FechaCompromiso({
  iso,
  cumplido = false,
  className,
}: {
  iso: string
  /** Ya no corre prisa (entregado o terminado): sin alerta. */
  cumplido?: boolean
  className?: string
}) {
  const dia = diaLocal(iso)
  const vencida = !cumplido && dia < hoy()
  const venceHoy = !cumplido && dia === hoy()
  const Icono = vencida || venceHoy ? CalendarX2 : CalendarClock
  return (
    <p
      className={cn(
        'flex w-fit items-center gap-1.5 text-sm',
        (vencida || venceHoy) && 'rounded-md border px-2 py-1 font-semibold',
        vencida && ROJO,
        venceHoy && AMARILLO,
        className,
      )}
    >
      <Icono className="size-4 shrink-0" aria-hidden />
      <span>
        {vencida ? `Vencido hace ${plural(diasDesde(iso), 'día')}: ` : venceHoy ? 'Vence hoy: ' : 'Compromiso: '}
        {fecha(iso)}
      </span>
    </p>
  )
}
