import { UNITALLA } from '@/lib/tallas'
import { enMayusculas } from '@/lib/texto'
import type { EstadoPiezas, MatrizTallasColores, NombreLista } from '@/types/database'

/** Un renglón en pantalla. Vacío es texto vacío, no `null`. */
export type FilaNombre = {
  id: string
  texto: string
  talla: string
  color: string
  falta: boolean
  /** Vacía: va donde los demás. */
  ubicacion: string
}

export function filaNombre(n?: Partial<NombreLista>): FilaNombre {
  return {
    id: crypto.randomUUID(),
    texto: n?.texto ?? '',
    talla: n?.talla ?? '',
    color: n?.color ?? '',
    falta: n?.falta ?? false,
    ubicacion: n?.ubicacion ?? '',
  }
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

/** Solo cuenta si el producto tiene una ubicación de nombres: al quitarla no se pierde lo escrito. */
export type NombresBorrador = {
  nombres: FilaNombre[]
  /** El cliente manda la lista después. */
  listaPendiente: boolean
  /** Cuántas piezas llevarán nombre, si la lista está pendiente. */
  nombresEsperados: string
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
  const grupos: GrupoPiezas[] = []
  for (const { color: texto, ...tallas } of matriz) {
    const color = enMayusculas(String(texto ?? ''))
    for (const [talla, n] of Object.entries(tallas)) {
      if (!(Number(n) > 0)) continue
      // El mismo color en dos renglones es un solo grupo de piezas.
      const igual = grupos.find((g) => g.talla === talla && g.color === color)
      if (igual) igual.piezas += Number(n)
      else grupos.push({ talla, color, piezas: Number(n) })
    }
  }
  return grupos
}

/** Gorras: las piezas se distinguen por color, no por talla. */
export const soloColores = (grupos: GrupoPiezas[]) => grupos.length > 0 && grupos.every((g) => g.talla === UNITALLA)

export const esDelGrupo = (f: FilaNombre, g: GrupoPiezas) => enMayusculas(f.talla) === g.talla && enMayusculas(f.color) === g.color

/** Quien pega solo la talla no tiene que repetir el color si solo hay uno en esa talla. */
export function completarColor(filas: FilaNombre[], grupos: GrupoPiezas[]): FilaNombre[] {
  if (soloColores(grupos)) {
    return filas.map((f) => {
      // “Ana, Negro”: sin tallas, lo segundo es el color.
      const color = enMayusculas(f.color || f.talla)
      const g = grupos.length === 1 && !color ? grupos[0] : grupos.find((x) => x.color === color)
      return { ...f, talla: g ? g.talla : '', color: g ? g.color : color }
    })
  }
  return filas.map((f) => {
    if (!f.talla || f.color) return f
    const posibles = grupos.filter((g) => g.talla === enMayusculas(f.talla))
    return posibles.length === 1 ? { ...f, talla: posibles[0].talla, color: posibles[0].color } : f
  })
}

const libresDe = (g: GrupoPiezas, filas: FilaNombre[]) => g.piezas - filas.filter((f) => esDelGrupo(f, g)).length

/** Renglón nuevo. Si solo queda una talla con piezas libres, ya viene elegida. */
export function filaSiguiente(grupos: GrupoPiezas[], filas: FilaNombre[]): FilaNombre {
  const libres = grupos.filter((g) => libresDe(g, filas) > 0)
  return filaNombre(libres.length === 1 ? { talla: libres[0].talla, color: libres[0].color } : undefined)
}

/** Cada nombre debe corresponder a una pieza capturada en el pedido. */
export function problemasPiezas(filas: FilaNombre[], grupos: GrupoPiezas[], piezas: number): string[] {
  const usadas = filasUsadas(filas)
  const problemas: string[] = []
  if (usadas.length > piezas) problemas.push(`hay ${usadas.length} nombres y solo ${piezas} piezas. Quita nombres o agrega piezas`)
  if (grupos.length === 0) return problemas
  const excedidos = grupos.filter((g) => libresDe(g, usadas) < 0)
  if (excedidos.length > 0) problemas.push(`hay más nombres que piezas en ${excedidos.map((g) => textoGrupo(g, grupos)).join(', ')}`)
  const sinTalla = usadas.filter((f) => !grupos.some((g) => esDelGrupo(f, g))).length
  if (sinTalla > 0) {
    const dato = soloColores(grupos) ? 'el color' : 'la talla'
    problemas.push(`falta elegir ${dato} de ${sinTalla === 1 ? '1 nombre' : `${sinTalla} nombres`}`)
  }
  return problemas
}

/** El color solo se menciona si hay más de uno. */
export function textoGrupo(g: GrupoPiezas, grupos: GrupoPiezas[]) {
  if (g.talla === UNITALLA) return g.color
  return grupos.some((x) => x.color !== g.color) ? `${g.talla} · ${g.color}` : g.talla
}

/** Como se guarda. El nombre va tal cual se escribió. */
export function listaNombres(filas: FilaNombre[], ubicacionGeneral = ''): NombreLista[] {
  return filasUsadas(filas).map((f) => ({
    texto: f.texto.trim(),
    talla: enMayusculas(f.talla) || null,
    color: enMayusculas(f.color) || null,
    ...(f.falta && { falta: true as const }),
    ...(f.ubicacion.trim() && f.ubicacion.trim() !== ubicacionGeneral.trim() && { ubicacion: f.ubicacion.trim() }),
  }))
}

/** Los renglones sin nombre no cuentan. */
export function filasUsadas(filas: FilaNombre[]) {
  // La talla puede venir elegida sola: sin nombre, el renglón sigue vacío.
  return filas.filter((f) => f.texto.trim())
}

export function problemaNombres(b: NombresBorrador, grupos: GrupoPiezas[], piezas: number): string | null {
  if (b.nombresPegados.trim()) return 'todavía no agregas la lista que pegaste. Presiona “Agregar a la lista” o bórrala'
  const usadas = filasUsadas(b.nombres)
  if (b.listaPendiente) {
    const esperados = Number(b.nombresEsperados)
    if (!(Number.isInteger(esperados) && esperados > 0)) return 'escribe cuántas piezas llevarán nombre'
    if (esperados > piezas) return `esperas ${esperados} nombres y solo hay ${piezas} piezas`
  } else if (usadas.length === 0) {
    return 'escribe al menos un nombre, o marca “El cliente manda la lista después”'
  }
  if (usadas.some((f) => f.texto.length > 80 || f.talla.length > 20 || f.color.length > 40 || f.ubicacion.length > 60)) {
    return 'hay un renglón demasiado largo (nombre: 80 letras, talla: 20, color: 40, ubicación: 60)'
  }
  if (usadas.length > 2000) return 'la lista admite hasta 2000 nombres'
  return problemasPiezas(b.nombres, grupos, piezas)[0] ?? null
}

/** Lo que se guarda: `null` si la lista ya está completa. */
export function esperadosDe(b: NombresBorrador): number | null {
  const esperados = b.listaPendiente ? Number(b.nombresEsperados) || 0 : 0
  return esperados > filasUsadas(b.nombres).length ? esperados : null
}

type ConLista = { lista_personalizacion: NombreLista[] | null; nombres_esperados: number | null }

/** Los que lleva el producto, contando los que faltan. Es lo que se cobra. Igual que `recalcular_importes` en la base. */
export function totalNombres(p: ConLista): number {
  return Math.max(p.lista_personalizacion?.length ?? 0, p.nombres_esperados ?? 0)
}

export function nombresFaltantes(p: ConLista): number {
  return totalNombres(p) - (p.lista_personalizacion?.length ?? 0)
}

export const textoFaltantes = (n: number) => (n === 1 ? 'Falta 1 nombre' : `Faltan ${n} nombres`)

export const NOTA_FALTA = '* Esta prenda todavía no llega.'

/** La marca deja de verse sola en cuanto las piezas pasan a "Completo en taller". */
export function nombresAlDia(p: { lista_personalizacion: NombreLista[] | null; estado_piezas: EstadoPiezas }): NombreLista[] {
  const lista = p.lista_personalizacion ?? []
  return p.estado_piezas === 'recibido_parcial' ? lista : lista.map((n) => ({ ...n, falta: undefined }))
}

/** Encabezados y renglones, sin las columnas que nadie llenó. */
export function tablaNombres(nombres: NombreLista[], ubicacionGeneral?: string) {
  const lista = nombres.map((n) => (n.talla === UNITALLA ? { ...n, talla: null } : n))
  const conTalla = lista.some((n) => n.talla)
  const conColor = lista.some((n) => n.color)
  const conUbicacion = lista.some((n) => n.ubicacion)
  return {
    columnas: ['#', 'Nombre o texto', ...(conTalla ? ['Talla'] : []), ...(conColor ? ['Color'] : []), ...(conUbicacion ? ['Dónde'] : [])],
    filas: lista.map((n, i) => [
      String(i + 1),
      n.falta ? `${n.texto} *` : n.texto,
      ...(conTalla ? [n.talla ?? '—'] : []),
      ...(conColor ? [n.color ?? '—'] : []),
      ...(conUbicacion ? [n.ubicacion ?? ubicacionGeneral ?? '—'] : []),
    ]),
  }
}
