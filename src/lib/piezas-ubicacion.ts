import { TALLAS, UNITALLA } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import type { MatrizTallasColores } from '@/types/database'

/** Piezas de esos colores. Igual que `piezas_de_colores` en la base. */
export function piezasDeColores(matriz: MatrizTallasColores | null, colores: string[]): number {
  if (!Array.isArray(matriz)) return 0
  return matriz
    .filter((fila) => colores.includes(String(fila.color ?? '')))
    .reduce((suma, fila) => suma + [...TALLAS, UNITALLA].reduce((s, t) => s + (Number(fila[t]) || 0), 0), 0)
}

type Partida = { matriz_tallas_colores: MatrizTallasColores | null; cantidad_total_piezas: number }

/** En cuántas piezas va. `colores` en `null`: en todas. */
export const piezasEn = (p: Partida, colores: string[] | null) =>
  colores ? piezasDeColores(p.matriz_tallas_colores, colores) : p.cantidad_total_piezas

/** "Solo en VERDE (6 piezas)", o `null` si va en todas. */
export const textoSoloEn = (p: Partida, colores: string[] | null) =>
  colores && `Solo en ${colores.join(', ')} (${plural(piezasEn(p, colores), 'pieza')})`
