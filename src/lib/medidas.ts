import type { UnidadMedida } from '@/types/database'

/** "10 × 5 cm", o "10 cm de ancho × proporcional" si solo se capturó un lado. `null` sin medidas. */
export function textoMedidas(ancho: number | null, alto: number | null, unidad: UnidadMedida | null): string | null {
  const con = (n: number) => (unidad ? `${n} ${unidad}` : String(n))
  if (ancho !== null && alto !== null) return `${ancho} × ${con(alto)}`
  if (ancho !== null) return `${con(ancho)} de ancho × proporcional`
  if (alto !== null) return `${con(alto)} de alto × proporcional`
  return null
}

/** Aclaración que solo hace falta cuando están los dos lados. */
export function ordenMedidas(ancho: number | null, alto: number | null): string {
  return ancho !== null && alto !== null ? ' (ancho × alto)' : ''
}

/** El otro lado con un decimal. `factor` es alto/ancho para obtener el alto, o al revés. Vacío si no hay medida válida. */
export function ladoProporcional(lado: string, factor: number): string {
  const n = Number(lado)
  return n > 0 ? String(Math.max(0.1, Math.round(n * factor * 10) / 10)) : ''
}
