/** Para comparar textos sin distinguir acentos ni mayúsculas. */
export function sinAcentos(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Para catálogos (color, talla, hilo): "azul marino " → "AZUL MARINO". Nunca para nombres personalizados. */
export function enMayusculas(texto: string) {
  return texto.trim().toLocaleUpperCase('es-MX')
}

/** Texto de formulario listo para guardar: sin espacios sobrantes, vacío como `null`. */
export function textoONulo(texto: string): string | null {
  return texto.trim() || null
}

const FECHA_HORA = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

export function fechaHora(iso: string) {
  return FECHA_HORA.format(new Date(iso))
}

const FECHA = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export function fecha(iso: string) {
  return FECHA.format(new Date(iso))
}

const FECHA_CORTA = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })

export function fechaCorta(iso: string) {
  return FECHA_CORTA.format(new Date(iso))
}

const PESOS = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

export function pesos(cantidad: number) {
  return PESOS.format(cantidad)
}

/** "1 pieza", "3 piezas". */
export function plural(cantidad: number, singular: string, enPlural = `${singular}s`) {
  return `${cantidad.toLocaleString('es-MX')} ${cantidad === 1 ? singular : enPlural}`
}
