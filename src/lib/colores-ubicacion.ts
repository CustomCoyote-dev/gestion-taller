type Tono = { fuerte: string; suave: string }

/**
 * El color dice qué número de ubicación es: el mismo en el dibujo, junto a su
 * título y en los PDF. Todos se leen con el número en blanco encima (AA).
 */
const TONOS: Tono[] = [
  { fuerte: '#1d4ed8', suave: '#dbeafe' }, // azul
  { fuerte: '#15803d', suave: '#dcfce7' }, // verde
  { fuerte: '#c2410c', suave: '#ffedd5' }, // naranja
  { fuerte: '#7e22ce', suave: '#f3e8ff' }, // morado
  { fuerte: '#be185d', suave: '#fce7f3' }, // rosa
  { fuerte: '#0e7490', suave: '#cffafe' }, // turquesa
]
/** De la séptima en adelante no se repite ningún color: manda el número. */
const GRIS: Tono = { fuerte: '#475569', suave: '#e2e8f0' }

export const tonoUbicacion = (numero: number): Tono => TONOS[numero - 1] ?? GRIS

/** Forma del número según lo que lleva: también se distingue en blanco y negro. Centrada en el origen. */
export const FORMA_ETIQUETA = 'M-13 -11H7L16 0L7 11H-13z'
