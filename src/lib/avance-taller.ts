import type { Trabajo, UbicacionTrabajo } from '@/hooks/use-taller'
import { nombresAlDia, nombresFaltantes } from '@/lib/nombres'
import { piezasEn } from '@/lib/piezas-ubicacion'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import type { ClaveAvance, MatrizTallasColores, NombreLista, PartidaPedido } from '@/types/database'

export type RenglonPiezas = { clave: string; color: string | null; talla: string | null; cantidad: number }

/** Un renglón por color y talla. La clave se lee tal cual en el aviso: "Faltan 2 VERDE talla M". */
export function renglonesPiezas(matriz: MatrizTallasColores | null, total: number): RenglonPiezas[] {
  const renglones = new Map<string, RenglonPiezas>()
  for (const fila of Array.isArray(matriz) ? matriz : []) {
    const color = String(fila.color ?? '').trim() || null
    for (const t of [...TALLAS, UNITALLA]) {
      const cantidad = Number(fila[t]) || 0
      if (cantidad <= 0) continue
      const talla = t === UNITALLA ? null : t
      const clave = [color, talla && `talla ${talla}`].filter(Boolean).join(' ') || 'piezas'
      const previa = renglones.get(clave)
      renglones.set(clave, { clave, color, talla, cantidad: cantidad + (previa?.cantidad ?? 0) })
    }
  }
  return renglones.size > 0 ? [...renglones.values()] : [{ clave: 'piezas', color: null, talla: null, cantidad: total }]
}

/** Por color, con sus tallas: "NEGRO, 12: M 5, L 7". Solo los colores en que va el bordado. */
export function piezasPorColor(renglones: RenglonPiezas[], colores: string[] | null) {
  const grupos = new Map<string | null, { color: string | null; cantidad: number; tallas: { talla: string; cantidad: number }[] }>()
  for (const r of renglones) {
    if (colores && (r.color === null || !colores.includes(r.color))) continue
    const g = grupos.get(r.color) ?? { color: r.color, cantidad: 0, tallas: [] }
    g.cantidad += r.cantidad
    if (r.talla) g.tallas.push({ talla: r.talla, cantidad: r.cantidad })
    grupos.set(r.color, g)
  }
  return [...grupos.values()]
}

export type NombrePorHacer = NombreLista & { clave: ClaveAvance }

export type Tarea = {
  id: string
  tipo: UbicacionTrabajo['tipo']
  titulo: string
  /** El del dibujo y las hojas impresas: no cambia aunque aquí se ordenen distinto. */
  numero: number
  /** `null`: nombres de un pedido viejo, sin lugar capturado. */
  ubicacion: UbicacionTrabajo | null
  /** Cómo se guarda. Los nombres se marcan uno por uno. */
  clave: ClaveAvance
  nombres: NombrePorHacer[]
  hecha: boolean
  /** En cuántas va, y cuántas de esas no han llegado. */
  piezas: number
  sinLlegar: number
}

const ORDEN = { diseno: 0, etiqueta: 2, nombres: 3 } as const
const ordenDe = (x: Tarea) => ORDEN[x.tipo] + (x.tipo === 'diseno' && x.ubicacion?.colores ? 1 : 0)

/** Cada bordado es una tarea. Primero lo que llevan todas las piezas y al final los nombres, uno por uno. */
export function tareasDe(t: Trabajo): Tarea[] {
  const terminado = t.estado_produccion === 'terminado'
  const hecho = (clave: ClaveAvance) => t.avance_taller[clave] === true
  const nombres = conClave(nombresAlDia(t))
  const deNombres = t.ubicaciones_partida.filter((u) => u.tipo === 'nombres')
  // Un nombre va en la primera ubicación de nombres, salvo que diga otra que también exista.
  const lugarDe = (n: NombreLista) => deNombres.find((u) => u.ubicacion === n.ubicacion) ?? deNombres[0]

  const tareas = t.ubicaciones_partida.map((u, i): Tarea => {
    const suyos = u.tipo === 'nombres' ? nombres.filter((n) => lugarDe(n) === u) : []
    // Si se cambia el diseño o en qué piezas va, el bordado vuelve a quedar por hacer.
    const clave = `u:${u.id}:${[u.diseno_id ?? '', ...(u.colores ?? [])].join(':').slice(0, 340)}` as const
    return {
      id: u.id,
      tipo: u.tipo,
      titulo: u.ubicacion,
      numero: i + 1,
      ubicacion: u,
      clave,
      nombres: suyos,
      hecha:
        terminado ||
        (u.tipo === 'nombres' ? nombresFaltantes(t) === 0 && suyos.every((n) => hecho(n.clave)) : hecho(clave)),
      piezas: u.tipo === 'nombres' ? suyos.length : piezasEn(t, u.colores),
      sinLlegar: u.tipo === 'nombres' ? 0 : faltantesEn(t.avance_taller.piezas?.faltan, u.colores),
    }
  })
  if (nombres.length > 0 && deNombres.length === 0) {
    tareas.push({
      id: 'nombres',
      tipo: 'nombres',
      titulo: 'Nombres',
      numero: tareas.length + 1,
      ubicacion: null,
      clave: 'u:nombres',
      nombres,
      hecha: terminado || nombres.every((n) => hecho(n.clave)),
      piezas: nombres.length,
      sinLlegar: 0,
    })
  }
  return tareas.sort((a, b) => ordenDe(a) - ordenDe(b) || a.numero - b.numero)
}

/** Por lo que dice y no por su lugar en la lista: corregir uno no desmarca a los demás. */
function conClave(lista: NombreLista[]): NombrePorHacer[] {
  const vistos = new Map<string, number>()
  return lista.map((n) => {
    const base = `n:${[n.texto, n.color, n.talla, n.ubicacion].map((x) => x ?? '').join('|').slice(0, 380)}` as const
    const vez = (vistos.get(base) ?? 0) + 1
    vistos.set(base, vez)
    return { ...n, clave: vez === 1 ? base : `${base}#${vez}` as const }
  })
}

/** De las que faltan, las de esos colores. Las claves son las de `renglonesPiezas`. */
function faltantesEn(faltan: Record<string, number> = {}, colores: string[] | null): number {
  return Object.entries(faltan)
    .filter(([clave]) => !colores || colores.some((c) => clave === c || clave.startsWith(`${c} talla `)))
    .reduce((suma, [, n]) => suma + n, 0)
}

/** Bordados marcados que hay que hacer en las piezas que llegaron. Igual que `contar_piezas_taller` en la base. */
export const seReabren = (t: Trabajo, faltan: Record<string, number>) => {
  const antes = t.avance_taller.piezas?.faltan ?? {}
  const llegaron = Object.fromEntries(Object.entries(antes).filter(([clave, n]) => n > (faltan[clave] ?? 0)))
  return tareasDe(t).some((x) => x.tipo !== 'nombres' && x.hecha && faltantesEn(llegaron, x.ubicacion?.colores ?? null) > 0)
}

/** En pedidos de antes, las que el conteo del taller dejó anotadas como faltantes. */
export const piezasFaltantes = (t: Trabajo) =>
  Object.values(t.avance_taller.piezas?.faltan ?? {}).reduce((a, b) => a + b, 0)

/** Un admin pidió primera pieza o muestra y todavía no queda aprobada: no se sigue con las demás. */
export const porRevisar = (t: Pick<PartidaPedido, 'revision' | 'primera_pieza_verificada'>) =>
  t.revision !== null && !t.primera_pieza_verificada
