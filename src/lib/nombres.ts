import { enMayusculas } from '@/lib/texto'
import type { MatrizTallasColores, NombreLista } from '@/types/database'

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

export type NombresBorrador = {
  /** Los nombres solo cuentan si está marcada: al desmarcarla no se pierde lo escrito. */
  conNombres: boolean
  nombres: FilaNombre[]
  /** Lista pegada que todavía no se agrega. */
  nombresPegados: string
}

/** Si corrigen un color, los nombres que ya lo tenían lo siguen. */
export function seguirColor(
  nombres: FilaNombre[],
  antes: { id: string; color: string }[],
  ahora: { id: string; color: string }[] = antes,
): FilaNombre[] {
  const cambio = ahora
    .map((f) => ({ antes: enMayusculas(antes.find((x) => x.id === f.id)?.color ?? f.color), ahora: enMayusculas(f.color) }))
    .find((c) => c.antes !== c.ahora)
  if (!cambio) return nombres
  return nombres.map((n) => (n.talla && enMayusculas(n.color) === cambio.antes ? { ...n, color: cambio.ahora } : n))
}

/** Las piezas de una talla y color que se capturaron. */
export type GrupoPiezas = { talla: string; color: string; piezas: number }

/** Vacío si el producto se capturó como cantidad única. */
export function gruposDe(matriz: MatrizTallasColores | null): GrupoPiezas[] {
  if (!Array.isArray(matriz)) return []
  return matriz.flatMap(({ color, ...tallas }) =>
    Object.entries(tallas)
      .filter(([, n]) => Number(n) > 0)
      .map(([talla, n]) => ({ talla, color: enMayusculas(String(color ?? '')), piezas: Number(n) })),
  )
}

export const esDelGrupo = (f: FilaNombre, g: GrupoPiezas) => enMayusculas(f.talla) === g.talla && enMayusculas(f.color) === g.color

/** Quien pega solo la talla no tiene que repetir el color si solo hay uno en esa talla. */
export function completarColor(filas: FilaNombre[], grupos: GrupoPiezas[]): FilaNombre[] {
  return filas.map((f) => {
    if (!f.talla || f.color) return f
    const posibles = grupos.filter((g) => g.talla === enMayusculas(f.talla))
    return posibles.length === 1 ? { ...f, talla: posibles[0].talla, color: posibles[0].color } : f
  })
}

/** Lo que conviene revisar antes de guardar. No impide hacerlo. */
export function avisosNombres(filas: FilaNombre[], grupos: GrupoPiezas[], piezas: number): string[] {
  const usadas = filasUsadas(filas)
  const avisos: string[] = []
  if (usadas.length > piezas) avisos.push('Hay más nombres que piezas. Revisa la lista o la cantidad del producto.')
  if (grupos.length === 0) return avisos
  const excedidos = grupos.filter((g) => usadas.filter((f) => esDelGrupo(f, g)).length > g.piezas)
  if (excedidos.length > 0) avisos.push(`Más nombres que piezas en: ${excedidos.map((g) => textoGrupo(g, grupos)).join(', ')}.`)
  const sinTalla = usadas.filter((f) => !grupos.some((g) => esDelGrupo(f, g))).length
  if (sinTalla > 0) avisos.push(`${sinTalla === 1 ? 'Falta elegir la talla de 1 nombre' : `Falta elegir la talla de ${sinTalla} nombres`}.`)
  return avisos
}

/** El color solo se menciona si hay más de uno. */
export function textoGrupo(g: GrupoPiezas, grupos: GrupoPiezas[]) {
  return grupos.some((x) => x.color !== g.color) ? `${g.talla} · ${g.color}` : g.talla
}

/** Como se guarda. El nombre va tal cual se escribió. */
export function listaNombres(filas: FilaNombre[]): NombreLista[] {
  return filasUsadas(filas).map((f) => ({
    texto: f.texto.trim(),
    talla: enMayusculas(f.talla) || null,
    color: enMayusculas(f.color) || null,
  }))
}

/** Los renglones totalmente vacíos no cuentan. */
export function filasUsadas(filas: FilaNombre[]) {
  return filas.filter((f) => f.texto.trim() || f.talla.trim() || f.color.trim())
}

export function problemaNombres(b: NombresBorrador): string | null {
  if (!b.conNombres) return null
  if (b.nombresPegados.trim()) return 'todavía no agregas la lista que pegaste. Presiona “Agregar a la lista” o bórrala'
  const usadas = filasUsadas(b.nombres)
  if (usadas.length === 0) return 'escribe al menos un nombre, o desmarca la casilla'
  if (usadas.some((f) => !f.texto.trim())) return 'hay un renglón con talla o color, pero sin nombre'
  if (usadas.some((f) => f.texto.length > 80 || f.talla.length > 20 || f.color.length > 40)) {
    return 'hay un renglón demasiado largo (nombre: 80 letras, talla: 20, color: 40)'
  }
  return usadas.length > 2000 ? 'la lista admite hasta 2000 nombres' : null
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
