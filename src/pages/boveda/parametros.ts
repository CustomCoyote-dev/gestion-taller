import type { Json, Servicio } from '@/types/database'

type Parametro = {
  clave: string
  etiqueta: string
  ejemplo: string
  /** Opciones para elegir; siempre se puede escribir otra. */
  sugerencias?: string[]
  mayusculas?: boolean
}

/** Campos de `perfil_material_parametros` según el servicio. Bordado no lo usa. */
export const PARAMETROS: Record<Exclude<Servicio, 'bordado'>, Parametro[]> = {
  laser: [
    { clave: 'material', etiqueta: 'Material', ejemplo: 'Acero inoxidable' },
    { clave: 'potencia', etiqueta: 'Potencia', ejemplo: '80 %' },
    { clave: 'velocidad', etiqueta: 'Velocidad', ejemplo: '300 mm/s' },
    { clave: 'frecuencia', etiqueta: 'Frecuencia / notas', ejemplo: '20 kHz' },
  ],
  vinil: [
    { clave: 'tipo_vinil', etiqueta: 'Tipo de vinil', ejemplo: 'Textil o Adhesivo', sugerencias: ['TEXTIL', 'ADHESIVO'], mayusculas: true },
    { clave: 'color_vinil', etiqueta: 'Color(es)', ejemplo: 'Blanco, rojo', mayusculas: true },
  ],
}

export const TITULO_PARAMETROS: Record<Exclude<Servicio, 'bordado'>, string> = {
  laser: 'Parámetros de la máquina',
  vinil: 'Vinil',
}

/** La columna es JSON libre: solo se muestran los campos conocidos que traigan texto o número. */
export function leerParametros(servicio: Servicio, valor: Json | null): { etiqueta: string; valor: string }[] {
  if (servicio === 'bordado' || typeof valor !== 'object' || valor === null || Array.isArray(valor)) return []
  return PARAMETROS[servicio].flatMap(({ clave, etiqueta }) => {
    const dato = valor[clave]
    return typeof dato === 'string' || typeof dato === 'number' ? [{ etiqueta, valor: String(dato) }] : []
  })
}
