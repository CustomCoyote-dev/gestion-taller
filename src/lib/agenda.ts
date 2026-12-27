import { diaLocal, hoy } from '@/lib/pedidos'

/** Mediodía: un cambio de horario no mueve el día. */
const aFecha = (dia: string) => new Date(`${dia}T12:00:00`)

export function sumarDias(dia: string, dias: number): string {
  const f = aFecha(dia)
  f.setDate(f.getDate() + dias)
  return diaLocal(f.toISOString())
}

const TRAMOS = [
  { clave: 'vencidos', titulo: 'Vencidos' },
  { clave: 'hoy', titulo: 'Hoy' },
  { clave: 'manana', titulo: 'Mañana' },
  { clave: 'semana', titulo: 'Esta semana' },
  { clave: 'proximos', titulo: 'Próximos' },
  { clave: 'sin_fecha', titulo: 'Sin fecha de entrega' },
] as const

export type Tramo = (typeof TRAMOS)[number]['clave']

/** La semana va de domingo a sábado, como en los calendarios de México. */
function tramoDe(iso: string | null): Tramo {
  if (!iso) return 'sin_fecha'
  const dia = diaLocal(iso)
  const actual = hoy()
  if (dia < actual) return 'vencidos'
  if (dia === actual) return 'hoy'
  if (dia === sumarDias(actual, 1)) return 'manana'
  return dia <= sumarDias(actual, 6 - aFecha(actual).getDay()) ? 'semana' : 'proximos'
}

/** Reparte por fecha de entrega y omite los tramos vacíos. Conserva el orden recibido. */
export function porTramos<T extends { fecha_compromiso: string | null }>(elementos: T[]) {
  return TRAMOS.map((t) => ({
    ...t,
    elementos: elementos.filter((e) => tramoDe(e.fecha_compromiso) === t.clave),
  })).filter((t) => t.elementos.length > 0)
}

/** Días del mes `AAAA-MM`, con huecos antes del día 1 para alinear con el domingo. */
export function cuadriculaMes(mes: string): (string | null)[] {
  const primero = aFecha(`${mes}-01`)
  const total = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate()
  return [
    ...Array<null>(primero.getDay()).fill(null),
    ...Array.from({ length: total }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`),
  ]
}

export function sumarMeses(mes: string, meses: number): string {
  const f = aFecha(`${mes}-01`)
  f.setMonth(f.getMonth() + meses)
  return diaLocal(f.toISOString()).slice(0, 7)
}

const MES = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' })
const DIA = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
const conMayuscula = (texto: string) => texto.charAt(0).toLocaleUpperCase('es-MX') + texto.slice(1)

export const nombreMes = (mes: string) => conMayuscula(MES.format(aFecha(`${mes}-01`)).replace(' de ', ' '))
export const nombreDia = (dia: string) => conMayuscula(DIA.format(aFecha(dia)))
