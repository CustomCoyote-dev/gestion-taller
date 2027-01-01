import { llevaMarca, marcaDe, marcaModelo, type CantidadesBorrador, type PartidaBorrador } from '@/lib/pedidos'
import { enMayusculas, sinAcentos } from '@/lib/texto'
import type { FotoCatalogo } from '@/types/database'

export type Prenda = { tipo: string; marca: string | null; modelo: string }

/** Una tarjeta del catálogo: un modelo con todas sus fotos, o una foto que no dice de qué modelo es. */
export type ModeloCatalogo = {
  clave: string
  tipo: string
  marca: string | null
  modelo: string | null
  nombre: string
  portada: FotoCatalogo
  /** En el orden en que se enseñan: por código o nombre de color. */
  fotos: FotoCatalogo[]
  /** Cuántos colores distintos tiene. */
  colores: number
}

export const prendaDe = (p: PartidaBorrador): Prenda => ({ tipo: p.tipo, ...marcaDe(p) })

// Como los ordena la base con COLLATE "C".
const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const lugar = (f: FotoCatalogo) => (f.color === null ? 0 : /(^| )BLACK$/i.test(f.color.trim()) ? 1 : 2)

/** Misma regla que `foto_de_catalogo` en la base: la foto sin color, si no la negra, si no la primera por color. */
export function portadaDe(fotos: FotoCatalogo[]): FotoCatalogo | undefined {
  return [...fotos].sort(
    (a, b) =>
      lugar(a) - lugar(b) ||
      comparar(a.color?.trim() ?? '', b.color?.trim() ?? '') ||
      comparar(a.nombre, b.nombre) ||
      comparar(a.id, b.id),
  )[0]
}

/** Las fotos de esa marca y modelo: las dos juntas, sin distinguir mayúsculas. */
export function fotosDeModelo(fotos: FotoCatalogo[], p: Prenda): FotoCatalogo[] {
  const buscada = marcaModelo(p).toLowerCase()
  return buscada ? fotos.filter((f) => f.tipo_producto === p.tipo && marcaModelo(f).toLowerCase() === buscada) : []
}

const porColor = (a: FotoCatalogo, b: FotoCatalogo) =>
  (a.color ?? '').localeCompare(b.color ?? '', 'es', { numeric: true }) || comparar(a.nombre, b.nombre) || comparar(a.id, b.id)

/** Los colores reales de ese modelo, uno por nombre. Vacío si no tiene fotos con color. */
export function coloresDeModelo(fotos: FotoCatalogo[], p: Prenda): FotoCatalogo[] {
  const vistos = new Map<string, FotoCatalogo>()
  for (const f of fotosDeModelo(fotos, p).sort(porColor)) {
    const color = f.color && enMayusculas(f.color)
    if (color && !vistos.has(color)) vistos.set(color, f)
  }
  return [...vistos.values()]
}

/** La foto que le toca a un producto: la de su primer color o, si no hay, la portada del modelo. */
export function fotoDeCatalogo(fotos: FotoCatalogo[], p: Prenda, cantidades: Pick<CantidadesBorrador, 'modo' | 'filas'>): string | null {
  const suyas = fotosDeModelo(fotos, p)
  const color = cantidades.modo === 'unica' ? '' : enMayusculas(cantidades.filas.find((f) => f.color.trim())?.color ?? '')
  const delColor = color && portadaDe(suyas.filter((f) => f.color && enMayusculas(f.color) === color))
  return (delColor || portadaDe(suyas))?.foto_path ?? null
}

/** Los modelos que tienen foto. En las gorras, solo los de la marca elegida; en lo demás, con su marca. */
export function modelosDeCatalogo(fotos: FotoCatalogo[], tipo: string, marca: string | null): string[] {
  const suyos = fotos
    .filter((f) => f.tipo_producto === tipo)
    .flatMap((f) => {
      if (!llevaMarca(tipo)) return marcaModelo(f) || []
      return f.modelo && (f.marca ?? '').trim().toLowerCase() === (marca ?? '').trim().toLowerCase() ? f.modelo.trim() : []
    })
  return [...new Set(suyos)]
}

/** La marca y el modelo que toma un producto al elegir esa tarjeta. Lo que el catálogo no dice, se queda como está. */
export function datosDeModelo(m: ModeloCatalogo): Partial<Pick<PartidaBorrador, 'marca' | 'modelo'>> {
  if (!llevaMarca(m.tipo)) return marcaModelo(m) ? { modelo: marcaModelo(m) } : {}
  return m.modelo ? { marca: m.marca?.trim() ?? '', modelo: m.modelo.trim() } : m.marca ? { marca: m.marca.trim() } : {}
}

export function agruparPorModelo(fotos: FotoCatalogo[]): ModeloCatalogo[] {
  const grupos = new Map<string, FotoCatalogo[]>()
  for (const f of fotos) {
    const clave = f.modelo?.trim()
      ? JSON.stringify([f.tipo_producto, f.marca?.trim() ?? '', f.modelo.trim()]).toLowerCase()
      : f.id
    const grupo = grupos.get(clave)
    if (grupo) grupo.push(f)
    else grupos.set(clave, [f])
  }
  return [...grupos]
    .map(([clave, suyas]) => {
      const portada = portadaDe(suyas)!
      const modelo = portada.modelo?.trim() || null
      return {
        clave,
        tipo: portada.tipo_producto,
        marca: portada.marca?.trim() || null,
        modelo,
        nombre: modelo ?? portada.nombre,
        portada,
        fotos: suyas.sort(porColor),
        colores: new Set(suyas.flatMap((f) => (f.color ? enMayusculas(f.color) : []))).size,
      }
    })
    .sort(
      (a, b) =>
        a.tipo.localeCompare(b.tipo, 'es') ||
        (a.marca ?? '').localeCompare(b.marca ?? '', 'es') ||
        a.nombre.localeCompare(b.nombre, 'es', { numeric: true }) ||
        comparar(a.clave, b.clave),
    )
}

const palabrasDe = (texto: string) => sinAcentos(texto).split(/\s+/).filter(Boolean)

export function fotosConColor(fotos: FotoCatalogo[], busqueda: string): FotoCatalogo[] {
  const palabras = palabrasDe(busqueda)
  return fotos.filter((f) => {
    const texto = sinAcentos(f.color ?? f.nombre)
    return palabras.every((p) => texto.includes(p))
  })
}

/**
 * Busca por tipo, marca, modelo o color. Si lo que coincide es un color, la tarjeta enseña ese:
 * "5003 royal" da el 5003 con su foto azul.
 */
export function buscarModelos(modelos: ModeloCatalogo[], busqueda: string): { modelo: ModeloCatalogo; foto: FotoCatalogo; porColor: boolean }[] {
  const palabras = palabrasDe(busqueda)
  return modelos.flatMap((modelo) => {
    const texto = sinAcentos([modelo.tipo, modelo.marca, modelo.nombre].join(' '))
    const faltan = palabras.filter((p) => !texto.includes(p))
    if (faltan.length === 0) return { modelo, foto: modelo.portada, porColor: false }
    const coinciden = fotosConColor(modelo.fotos, faltan.join(' '))
    return coinciden.length > 0 ? { modelo, foto: coinciden[0], porColor: true } : []
  })
}
