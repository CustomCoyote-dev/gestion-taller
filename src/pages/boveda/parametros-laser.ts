import type { Json } from '@/types/database'

export const PARAMETROS_LASER = [
  { clave: 'material', etiqueta: 'Material', ejemplo: 'Acero inoxidable' },
  { clave: 'potencia', etiqueta: 'Potencia', ejemplo: '80 %' },
  { clave: 'velocidad', etiqueta: 'Velocidad', ejemplo: '300 mm/s' },
  { clave: 'frecuencia', etiqueta: 'Frecuencia / notas', ejemplo: '20 kHz' },
] as const

export type ClaveParametroLaser = (typeof PARAMETROS_LASER)[number]['clave']

/** La columna es JSON libre: solo se muestran los campos conocidos que traigan texto o número. */
export function leerParametros(valor: Json | null): { etiqueta: string; valor: string }[] {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return []
  return PARAMETROS_LASER.flatMap(({ clave, etiqueta }) => {
    const dato = valor[clave]
    return typeof dato === 'string' || typeof dato === 'number' ? [{ etiqueta, valor: String(dato) }] : []
  })
}
