import { CalendarClock, CalendarX2, Check, FileX2, Hourglass, ImageOff, MousePointerClick, Tag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  ETIQUETA_ESTADO,
  ETIQUETA_PIEZAS,
  ETIQUETA_PRODUCCION,
  etiquetasArte,
  FALTA_ARCHIVO,
} from '@/lib/etiquetas'
import { diaLocal, esUrgente, hoy } from '@/lib/pedidos'
import { diasDesde } from '@/lib/retraso'
import { fecha, fechaCorta, plural } from '@/lib/texto'
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { cn } from '@/lib/utils'
import type { EstadoArte, EstadoGeneral, EstadoPiezas, EstadoProduccion, PartidaPedido, Prioridad, Servicio } from '@/types/database'

const GRIS = 'border-slate-300 bg-slate-100 text-slate-700'
const AZUL = 'border-sky-300 bg-sky-50 text-sky-800'
const AMARILLO = 'border-amber-300 bg-amber-50 text-amber-900'
const VERDE = 'border-emerald-300 bg-emerald-50 text-emerald-800'
const ROJO = 'border-red-300 bg-red-50 text-red-800'

// El rojo es solo para lo urgente, vencido, en pausa o modificado. Lo que falta preparar va en ámbar.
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

/** Ámbar mientras falte algo: el texto dice en qué va. */
type Luz = 'ambar' | 'verde'

const ESTILO_LUZ: Record<Luz, { caja: string; punto: string }> = {
  ambar: { caja: AMARILLO, punto: 'bg-amber-500' },
  verde: { caja: VERDE, punto: 'bg-emerald-600' },
}

const luzArte = (estado: EstadoArte): Luz => (estado === 'listo' ? 'verde' : 'ambar')
const luzPiezas = (estado: EstadoPiezas): Luz => (estado === 'completo_en_taller' ? 'verde' : 'ambar')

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

/** El pedido tiene algún producto detenido por un problema. */
export function InsigniaPausa() {
  return <Badge variant="destructive">{ETIQUETA_PRODUCCION.pausado_con_problema}</Badge>
}

/** Solo aparece si el cliente todavía no manda todos los nombres. */
export function InsigniaNombres({ partida }: { partida: Parameters<typeof nombresFaltantes>[0] }) {
  const faltan = nombresFaltantes(partida)
  if (faltan <= 0) return null
  return (
    <Badge variant="outline" className={AMARILLO}>
      {textoFaltantes(faltan, partida.lista_personalizacion?.length ?? 0)}
    </Badge>
  )
}

type Pendiente = Pick<PartidaPedido, 'servicio' | 'estado_arte' | 'estado_piezas' | 'nombres_esperados' | 'estado_produccion'>

/** Lo que falta en lo que no se ha terminado. Si no falta nada, no ocupa lugar. */
export function InsigniasPendientes({ partidas: todas }: { partidas: Pendiente[] }) {
  const partidas = todas.filter((p) => p.estado_produccion !== 'terminado')
  const pendientes = [
    partidas.some((p) => p.estado_arte === 'pendiente') && 'Falta diseño',
    ...new Set(
      partidas.filter((p) => p.estado_arte !== 'pendiente' && p.estado_arte !== 'listo').map((p) => FALTA_ARCHIVO[p.servicio]),
    ),
    partidas.some((p) => p.estado_piezas !== 'completo_en_taller') && 'Piezas por llegar',
    partidas.some((p) => p.nombres_esperados !== null) && 'Faltan nombres',
  ].filter((x) => x !== false)
  if (pendientes.length === 0) return null
  return (
    <span className="flex flex-wrap gap-2">
      {pendientes.map((texto) => (
        <Badge key={texto} variant="outline" className={AMARILLO}>
          {texto}
        </Badge>
      ))}
    </span>
  )
}

/** “Falta diseño” y “Falta ponchado” ya dicen de qué se trata. */
export function InsigniaDiseno({ estado, servicio }: { estado: EstadoArte; servicio: Servicio }) {
  const texto = etiquetasArte(servicio)[estado]
  return <InsigniaLuz luz={luzArte(estado)} texto={estado === 'pendiente' || estado === 'por_revisar' ? texto : `Diseño: ${texto}`} />
}

/** `logo`: el cliente no lo ha mandado. `archivo`: ya está en la bóveda, sin su archivo de producción. */
export type FaltaDiseno = 'logo' | 'archivo' | 'prueba' | 'elegir' | 'nada'

/** Qué le falta a un diseño mientras se captura el pedido. Cada caso tiene su texto, su ícono y su color. */
export function InsigniaFaltaDiseno({ falta, servicio }: { falta: FaltaDiseno; servicio: Servicio }) {
  const { texto, icono: Icono, color } = {
    logo: { texto: 'Falta el logo del cliente', icono: ImageOff, color: AMARILLO },
    archivo: { texto: FALTA_ARCHIVO[servicio], icono: FileX2, color: AMARILLO },
    prueba: { texto: 'Falta aprobar su prueba', icono: Hourglass, color: AMARILLO },
    elegir: { texto: 'Falta elegir el diseño', icono: MousePointerClick, color: AMARILLO },
    nada: { texto: 'Diseño listo', icono: Check, color: VERDE },
  }[falta]
  return (
    <Badge variant="outline" className={cn('gap-1.5', color)}>
      <Icono aria-hidden />
      {texto}
    </Badge>
  )
}

export function SemaforoDual({ arte, piezas, servicio }: { arte: EstadoArte; piezas: EstadoPiezas; servicio: Servicio }) {
  return (
    <div className="flex flex-wrap gap-2">
      <InsigniaDiseno estado={arte} servicio={servicio} />
      <InsigniaLuz luz={luzPiezas(piezas)} texto={`Piezas: ${ETIQUETA_PIEZAS[piezas]}`} />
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
      <span className={cn('flex w-fit items-center gap-1.5 text-sm', pendiente ? 'font-medium text-amber-900' : 'text-muted-foreground', className)}>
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
