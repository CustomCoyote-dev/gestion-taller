import type { NombreLista } from '@/types/database'

/** Un renglón en pantalla. Vacío es texto vacío, no `null`. */
export type FilaNombre = { id: string; texto: string; talla: string; color: string }

export function filaNombre(n?: Partial<NombreLista>): FilaNombre {
  return { id: crypto.randomUUID(), texto: n?.texto ?? '', talla: n?.talla ?? '', color: n?.color ?? '' }
}

/** Una persona por renglón: "Nombre, talla, color", o tres columnas copiadas de Excel. */
export function leerPegado(texto: string): FilaNombre[] {
  return texto
    .split(/\r?\n/)
    .filter((linea) => linea.trim())
    .map((linea) => {
      const [nombre = '', talla = '', color = ''] = linea.split(linea.includes('\t') ? '\t' : ',').map((x) => x.trim())
      return filaNombre({ texto: nombre, talla, color })
    })
}

/** Los renglones totalmente vacíos no cuentan. */
export function filasUsadas(filas: FilaNombre[]) {
  return filas.filter((f) => f.texto.trim() || f.talla.trim() || f.color.trim())
}

export function problemaNombres(filas: FilaNombre[]): string | null {
  const usadas = filasUsadas(filas)
  if (usadas.some((f) => !f.texto.trim())) return 'Hay un renglón con talla o color, pero sin nombre'
  if (usadas.some((f) => f.texto.length > 80 || f.talla.length > 20 || f.color.length > 40)) {
    return 'Hay un renglón demasiado largo (nombre: 80 letras, talla: 20, color: 40)'
  }
  return usadas.length > 2000 ? 'La lista admite hasta 2000 nombres' : null
}

/** Encabezados y renglones, sin las columnas que nadie llenó. */
export function tablaNombres(lista: NombreLista[]) {
  const conTalla = lista.some((n) => n.talla)
  const conColor = lista.some((n) => n.color)
  return {
    columnas: ['#', 'Nombre o texto', ...(conTalla ? ['Talla'] : []), ...(conColor ? ['Color'] : [])],
    filas: lista.map((n, i) => [
      String(i + 1),
      n.texto,
      ...(conTalla ? [n.talla ?? '—'] : []),
      ...(conColor ? [n.color ?? '—'] : []),
    ]),
  }
}
