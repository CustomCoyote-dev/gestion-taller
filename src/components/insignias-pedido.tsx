import { CalendarClock, CalendarX2, Check, Clock, Tag, X, type LucideIcon } from 'lucide-react'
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
import { fecha, fechaCorta, plural } from '@/lib/texto'
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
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

export function InsigniaEstado({
  estado,
  esperaAnticipo = false,
}: {
  estado: EstadoGeneral
  /** Cotización ya guardada a la que le falta cubrir el anticipo. */
  esperaAnticipo?: boolean
}) {
  if (esperaAnticipo) {
    return (
      <Badge variant="outline" className={AMARILLO}>
        Espera anticipo
      </Badge>
    )
  }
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

/** Solo aparece si el cliente todavía no manda todos los nombres. */
export function InsigniaNombres({ partida }: { partida: Parameters<typeof nombresFaltantes>[0] }) {
  const faltan = nombresFaltantes(partida)
  if (faltan <= 0) return null
  return (
    <Badge variant="outline" className={ESTILO_LUZ.amarillo.caja}>
      {textoFaltantes(faltan)}
    </Badge>
  )
}

export function SemaforoDual({ arte, piezas }: { arte: EstadoArte; piezas: EstadoPiezas }) {
  return (
    <div className="flex flex-wrap gap-2">
      <InsigniaLuz luz={LUZ_ARTE[arte]} texto={`Diseño: ${ETIQUETA_ARTE[arte]}`} />
      <InsigniaLuz luz={LUZ_PIEZAS[piezas]} texto={`Piezas: ${ETIQUETA_PIEZAS[piezas]}`} />
    </div>
  )
}

const ICONO_LUZ: Record<Luz, LucideIcon> = { rojo: X, amarillo: Clock, verde: Check }
const PEOR: Luz[] = ['rojo', 'amarillo', 'verde']

/** Todo el pedido en dos luces: manda el producto más atrasado. El ícono evita depender solo del color. */
export function SemaforoPedido({ partidas }: { partidas: { estado_arte: EstadoArte; estado_piezas: EstadoPiezas }[] }) {
  if (partidas.length === 0) return null
  const peor = (luces: Luz[]) => PEOR.find((l) => luces.includes(l))!
  const luces = [
    { nombre: 'Diseño', luz: peor(partidas.map((p) => LUZ_ARTE[p.estado_arte])) },
    { nombre: 'Piezas', luz: peor(partidas.map((p) => LUZ_PIEZAS[p.estado_piezas])) },
  ]
  return (
    <span className="flex flex-wrap gap-2">
      {luces.map(({ nombre, luz }) => {
        const Icono = ICONO_LUZ[luz]
        return (
          <Badge key={nombre} variant="outline" className={cn('gap-1.5 py-1', ESTILO_LUZ[luz].caja)}>
            <span className={cn('flex size-4 items-center justify-center rounded-full text-white', ESTILO_LUZ[luz].punto)}>
              <Icono className="size-3" strokeWidth={3} aria-hidden />
            </span>
            {nombre}
            <span className="sr-only">: {luz === 'verde' ? 'listo' : luz === 'amarillo' ? 'en camino' : 'falta'}</span>
          </Badge>
        )
      })}
    </span>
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

/** Fecha de entrega, resaltada si ya venció o vence hoy. */
export function FechaCompromiso({
  iso,
  cumplido = false,
  corta = false,
  className,
}: {
  /** `null`: se define al confirmar el anticipo. */
  iso: string | null
  /** Ya no corre prisa (entregado o terminado): sin alerta. */
  cumplido?: boolean
  /** Para tarjetas: cabe en un renglón. */
  corta?: boolean
  className?: string
}) {
  if (!iso) {
    return (
      <span className={cn('flex w-fit items-center gap-1.5 text-sm text-muted-foreground', className)}>
        <CalendarClock className="size-4 shrink-0" aria-hidden />
        Fecha de entrega por definir
      </span>
    )
  }
  const dia = diaLocal(iso)
  const vencida = !cumplido && dia < hoy()
  const venceHoy = !cumplido && dia === hoy()
  const Icono = vencida || venceHoy ? CalendarX2 : CalendarClock
  return (
    // `span`: también va dentro de tarjetas que son botones.
    <span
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
        {corta
          ? `${vencida ? 'Venció ' : venceHoy ? 'Hoy, ' : ''}${fechaCorta(iso)}`
          : `${vencida ? `Vencido hace ${plural(diasDesde(iso), 'día')}: ` : venceHoy ? 'Vence hoy: ' : 'Fecha de entrega: '}${fecha(iso)}`}
      </span>
    </span>
  )
}

/** Que no se olvide: no lleva diseño ni archivo que la recuerde. */
export function InsigniaEtiqueta({ className }: { className?: string }) {
  return (
    <Badge variant="outline" className={cn('border-amber-500 bg-amber-100 font-bold text-amber-950', className)}>
      <Tag aria-hidden />
      ETIQUETA COSIDA
    </Badge>
  )
}
