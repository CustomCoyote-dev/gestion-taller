/** Para comparar textos sin distinguir acentos ni mayúsculas. */
export function sinAcentos(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Texto de formulario listo para guardar: sin espacios sobrantes, vacío como `null`. */
export function textoONulo(texto: string): string | null {
  return texto.trim() || null
}

const FECHA_HORA = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

export function fechaHora(iso: string) {
  return FECHA_HORA.format(new Date(iso))
}
