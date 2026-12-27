import type { Trabajo, UbicacionTrabajo } from '@/hooks/use-taller'
import { nombresAlDia, nombresFaltantes } from '@/lib/nombres'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import type { ClaveAvance, MatrizTallasColores, NombreLista } from '@/types/database'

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
}

const ORDEN = { diseno: 0, etiqueta: 1, nombres: 2 } as const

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
    // Si se cambia el diseño, el bordado vuelve a quedar por hacer.
    const clave = `u:${u.id}:${u.diseno_id ?? ''}` as const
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
    })
  }
  return tareas.sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo] || a.numero - b.numero)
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

/** Las que el conteo del taller dejó anotadas como faltantes. */
export const piezasFaltantes = (t: Trabajo) =>
  Object.values(t.avance_taller.piezas?.faltan ?? {}).reduce((a, b) => a + b, 0)

/** Se cuenta otra vez si cambió la cantidad pedida, o si recepción ya puso en verde lo que aquí faltaba. */
export const piezasContadas = (t: Trabajo) =>
  t.estado_produccion === 'terminado' ||
  (t.avance_taller.piezas?.total === t.cantidad_total_piezas &&
    !(piezasFaltantes(t) > 0 && t.estado_piezas === 'completo_en_taller'))
