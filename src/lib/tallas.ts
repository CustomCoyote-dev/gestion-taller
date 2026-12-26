export const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
export type Talla = (typeof TALLAS)[number]
/** Clave de la matriz para lo que solo se cuenta por color, como las gorras. */
export const UNITALLA = 'UNITALLA'
