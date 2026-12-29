import { enMayusculas } from '@/lib/texto'

/** Colores comunes de prendas. En el pedido se guarda el nombre; el tono solo es una guía visual. */
export const COLORES = [
  { nombre: 'Blanco', tono: '#ffffff' },
  { nombre: 'Negro', tono: '#171717' },
  { nombre: 'Gris', tono: '#8b9099' },
  { nombre: 'Gris jaspe', tono: '#c3c6cb' },
  { nombre: 'Gris Oxford', tono: '#474b52' },
  { nombre: 'Azul marino', tono: '#1b2a4e' },
  { nombre: 'Azul rey', tono: '#1f4fc4' },
  { nombre: 'Azul cielo', tono: '#8fc7ee' },
  { nombre: 'Turquesa', tono: '#17b0b8' },
  { nombre: 'Rojo', tono: '#d3202b' },
  { nombre: 'Vino', tono: '#6e1730' },
  { nombre: 'Rosa', tono: '#f3a3bd' },
  { nombre: 'Fucsia', tono: '#d81e7b' },
  { nombre: 'Morado', tono: '#6b3a9c' },
  { nombre: 'Naranja', tono: '#f27a1a' },
  { nombre: 'Amarillo', tono: '#fbd01f' },
  { nombre: 'Verde bandera', tono: '#0c7a43' },
  { nombre: 'Verde botella', tono: '#13402f' },
  { nombre: 'Verde limón', tono: '#a4d233' },
  { nombre: 'Verde militar', tono: '#5a6138' },
  { nombre: 'Beige', tono: '#ddcba6' },
  { nombre: 'Caqui', tono: '#b59b6a' },
  { nombre: 'Café', tono: '#5f3f2b' },
  { nombre: 'Mezclilla', tono: '#4f6f94' },
]

const TONOS = new Map([
  ...COLORES.map((c) => [enMayusculas(c.nombre), c.tono] as const),
  // Escritos sin apellido o sin acento.
  ['AZUL', '#1f4fc4'],
  ['VERDE', '#0c7a43'],
  ['CAFE', '#5f3f2b'],
  ['VERDE LIMON', '#a4d233'],
  ['KAKI', '#b59b6a'],
] as [string, string][])

const RGB = COLORES.map(({ nombre, tono }) => {
  const v = parseInt(tono.slice(1), 16)
  return { nombre, r: v >> 16, g: (v >> 8) & 0xff, b: v & 0xff }
})

/** Sin tinte apreciable: blancos, grises y negros. */
const esNeutro = (r: number, g: number, b: number) => Math.max(r, g, b) - Math.min(r, g, b) <= 16
const NEUTROS = RGB.filter((c) => esNeutro(c.r, c.g, c.b))

/** El color de la paleta que más se parece a la vista (distancia "redmean"). Componentes de 0 a 255. */
export function colorMasCercano(r: number, g: number, b: number): string {
  const distancia = (c: (typeof RGB)[number]) => {
    const rojo = (c.r + r) / 2
    return (2 + rojo / 256) * (c.r - r) ** 2 + 4 * (c.g - g) ** 2 + (2 + (255 - rojo) / 256) * (c.b - b) ** 2
  }
  // Un gris medio queda "más cerca" del verde militar que de los grises de la paleta.
  return (esNeutro(r, g, b) ? NEUTROS : RGB).reduce((mejor, c) => (distancia(c) < distancia(mejor) ? c : mejor)).nombre
}

/** `null` si no se conoce: mejor sin muestra que con una equivocada. */
export function tonoDe(color: string): string | null {
  return TONOS.get(enMayusculas(color).replace(/\s+/g, ' ')) ?? null
}
