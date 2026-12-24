import { Badge } from '@/components/ui/badge'
import { ETIQUETA_ARTE, ETIQUETA_ESTADO, ETIQUETA_PIEZAS, ETIQUETA_PRIORIDAD } from '@/lib/etiquetas'
import { cn } from '@/lib/utils'
import type { EstadoArte, EstadoGeneral, EstadoPiezas, Prioridad } from '@/types/database'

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

const COLOR_ARTE: Record<EstadoArte, string> = {
  pendiente: ROJO,
  en_ponchador: AMARILLO,
  por_revisar: AMARILLO,
  listo: VERDE,
}

const COLOR_PIEZAS: Record<EstadoPiezas, string> = {
  por_pedir: ROJO,
  esperando_cliente: ROJO,
  pedido_en_camino: AMARILLO,
  recibido_parcial: AMARILLO,
  completo_en_taller: VERDE,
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

export function SemaforoDual({ arte, piezas }: { arte: EstadoArte; piezas: EstadoPiezas }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Luz color={COLOR_ARTE[arte]} texto={`Arte: ${ETIQUETA_ARTE[arte]}`} />
      <Luz color={COLOR_PIEZAS[piezas]} texto={`Piezas: ${ETIQUETA_PIEZAS[piezas]}`} />
    </div>
  )
}

function Luz({ color, texto }: { color: string; texto: string }) {
  return (
    <Badge variant="outline" className={cn('gap-1.5', color)}>
      <span className="size-2 rounded-full bg-current" aria-hidden />
      {texto}
    </Badge>
  )
}
