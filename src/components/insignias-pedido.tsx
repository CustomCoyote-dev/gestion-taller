import { CalendarClock, CalendarX2, Check, FileX2, ImageOff, MousePointerClick, Tag, X, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  ETIQUETA_ARTE,
  ETIQUETA_ESTADO,
  ETIQUETA_PIEZAS,
  ETIQUETA_PRODUCCION,
  FALTA_ARCHIVO,
} from '@/lib/etiquetas'
import { diaLocal, esUrgente, hoy } from '@/lib/pedidos'
import { diasDesde } from '@/lib/retraso'
import { fecha, fechaCorta, plural } from '@/lib/texto'
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { cn } from '@/lib/utils'
import type { EstadoArte, EstadoGeneral, EstadoPiezas, EstadoProduccion, Prioridad, Servicio } from '@/types/database'

const GRIS = 'border-slate-300 bg-slate-100 text-slate-700'
const AZUL = 'border-sky-300 bg-sky-50 text-sky-800'
const AMARILLO = 'border-amber-300 bg-amber-50 text-amber-900'
const VERDE = 'border-emerald-300 bg-emerald-50 text-emerald-800'
const ROJO = 'border-red-300 bg-red-50 text-red-800'

// El rojo se reserva para lo pendiente, urgente o con problema: un estado del pedido nunca lo usa.
const COLOR_ESTADO: Record<EstadoGeneral, string> = {
  cotizacion: GRIS,
  en_preparacion: AMARILLO,
  listo_para_producir: AZUL,
  en_produccion: AZUL,
  control_calidad: AZUL,
  listo_entrega: VERDE,
  entregado: GRIS,
  cancelado: GRIS,
}

/** Rojo mientras falte algo, aunque ya venga en camino: el texto dice en qué va. */
type Luz = 'rojo' | 'verde'

const ESTILO_LUZ: Record<Luz, { caja: string; punto: string }> = {
  rojo: { caja: ROJO, punto: 'bg-red-600' },
  verde: { caja: VERDE, punto: 'bg-emerald-600' },
}

const luzArte = (estado: EstadoArte): Luz => (estado === 'listo' ? 'verde' : 'rojo')
const luzPiezas = (estado: EstadoPiezas): Luz => (estado === 'completo_en_taller' ? 'verde' : 'rojo')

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
      <Badge variant="outline" className={ROJO}>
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

/** Solo aparece si corre prisa. */
export function InsigniaUrgente({ pedido }: { pedido: { prioridad: Prioridad } }) {
  if (!esUrgente(pedido)) return null
  return (
    <Badge variant="outline" className={ROJO}>
      Urgente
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
    <Badge variant="outline" className={ROJO}>
      {textoFaltantes(faltan)}
    </Badge>
  )
}

type Pendiente = { estado_arte: EstadoArte; estado_piezas: EstadoPiezas; nombres_esperados: number | null }

/** Lo que falta, en rojo. Si no falta nada, no ocupa lugar. */
export function InsigniasPendientes({ partidas }: { partidas: Pendiente[] }) {
  const pendientes = [
    partidas.some((p) => p.estado_arte === 'pendiente')
      ? 'Falta diseño'
      : partidas.some((p) => p.estado_arte !== 'listo') && 'Falta archivo del diseño',
    partidas.some((p) => p.estado_piezas !== 'completo_en_taller') && 'Faltan piezas',
    partidas.some((p) => p.nombres_esperados !== null) && 'Faltan nombres',
  ].filter((x) => x !== false)
  if (pendientes.length === 0) return null
  return (
    <span className="flex flex-wrap gap-2">
      {pendientes.map((texto) => (
        <Badge key={texto} variant="outline" className={ROJO}>
          {texto}
        </Badge>
      ))}
    </span>
  )
}

/** “Falta diseño” ya dice de qué se trata. */
export function InsigniaDiseno({ estado }: { estado: EstadoArte }) {
  return <InsigniaLuz luz={luzArte(estado)} texto={estado === 'pendiente' ? ETIQUETA_ARTE[estado] : `Diseño: ${ETIQUETA_ARTE[estado]}`} />
}

/** `logo`: el cliente no lo ha mandado. `archivo`: ya está en la bóveda, sin su archivo de producción. */
export type FaltaDiseno = 'logo' | 'archivo' | 'elegir' | 'nada'

/** Qué le falta a un diseño mientras se captura el pedido. Cada caso tiene su texto, su ícono y su color. */
export function InsigniaFaltaDiseno({ falta, servicio }: { falta: FaltaDiseno; servicio: Servicio }) {
  const { texto, icono: Icono, color } = {
    logo: { texto: 'Falta el logo del cliente', icono: ImageOff, color: ROJO },
    archivo: { texto: FALTA_ARCHIVO[servicio], icono: FileX2, color: AMARILLO },
    elegir: { texto: 'Falta elegir el diseño', icono: MousePointerClick, color: GRIS },
    nada: { texto: 'Diseño listo', icono: Check, color: VERDE },
  }[falta]
  return (
    <Badge variant="outline" className={cn('gap-1.5', color)}>
      <Icono aria-hidden />
      {texto}
    </Badge>
  )
}

export function SemaforoDual({ arte, piezas }: { arte: EstadoArte; piezas: EstadoPiezas }) {
  return (
    <div className="flex flex-wrap gap-2">
      <InsigniaDiseno estado={arte} />
      <InsigniaLuz luz={luzPiezas(piezas)} texto={`Piezas: ${ETIQUETA_PIEZAS[piezas]}`} />
    </div>
  )
}

const ICONO_LUZ: Record<Luz, LucideIcon> = { rojo: X, verde: Check }

/** Todo el pedido en dos luces: manda el producto más atrasado. El ícono evita depender solo del color. */
export function SemaforoPedido({ partidas }: { partidas: { estado_arte: EstadoArte; estado_piezas: EstadoPiezas }[] }) {
  if (partidas.length === 0) return null
  const peor = (luces: Luz[]): Luz => (luces.includes('rojo') ? 'rojo' : 'verde')
  const luces = [
    { nombre: 'Diseño', luz: peor(partidas.map((p) => luzArte(p.estado_arte))) },
    { nombre: 'Piezas', luz: peor(partidas.map((p) => luzPiezas(p.estado_piezas))) },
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
            <span className="sr-only">: {luz === 'verde' ? 'listo' : 'falta'}</span>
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
  pendiente = false,
  className,
}: {
  /** `null`: por definir. */
  iso: string | null
  /** Ya no corre prisa (entregado o terminado): sin alerta. */
  cumplido?: boolean
  /** Para tarjetas: cabe en un renglón. */
  corta?: boolean
  /** Ya está en el taller: si le falta la fecha, hay que ponerla. */
  pendiente?: boolean
  className?: string
}) {
  if (!iso) {
    return (
      <span className={cn('flex w-fit items-center gap-1.5 text-sm', pendiente ? 'font-medium text-red-800' : 'text-muted-foreground', className)}>
        <CalendarClock className="size-4 shrink-0" aria-hidden />
        {pendiente ? 'Falta la fecha de entrega' : 'Fecha de entrega por definir'}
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
    <Badge variant="outline" className={cn('border-slate-800 bg-slate-800 font-bold text-white', className)}>
      <Tag aria-hidden />
      ETIQUETA COSIDA
    </Badge>
  )
}
