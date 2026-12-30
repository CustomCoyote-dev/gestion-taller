import { llevaMarca, marcaModelo } from '@/lib/pedidos'
import type { FotoCatalogo } from '@/types/database'

type Prenda = { tipo: string; marca: string | null; modelo: string }

/**
 * La foto de esa marca y modelo. Igual que `seguir_foto_catalogo` en la base: las dos juntas, sin
 * distinguir mayúsculas. Si hay varias, la primera por nombre.
 */
export function fotoDeCatalogo(fotos: FotoCatalogo[], p: Prenda): string | null {
  const buscada = marcaModelo(p).toLowerCase()
  if (!buscada) return null
  return fotos.find((f) => f.tipo_producto === p.tipo && marcaModelo(f).toLowerCase() === buscada)?.foto_path ?? null
}

/** Los modelos que tienen foto. En las gorras, solo los de la marca elegida; en lo demás, con su marca. */
export function modelosDeCatalogo(fotos: FotoCatalogo[], tipo: string, marca: string | null): string[] {
  const suyos = fotos
    .filter((f) => f.tipo_producto === tipo)
    .flatMap((f) => {
      if (!llevaMarca(tipo)) return marcaModelo(f) || []
      return f.modelo && (f.marca ?? '').trim().toLowerCase() === (marca ?? '').trim().toLowerCase() ? f.modelo.trim() : []
    })
  return [...new Map(suyos.map((m) => [m.toLowerCase(), m])).values()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
}
