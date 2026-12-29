import { borradorNuevo, partidaNueva, type Borrador } from '@/lib/pedidos'

const CLAVE = 'taller:borrador-pedido'

type Guardado = { usuarioId: string; conFoto: boolean; borrador: Borrador }

/** Las fotos nuevas son archivos y no caben aquí: se quedan solo mientras la app sigue abierta. */
export function guardarBorrador(usuarioId: string, b: Borrador) {
  const dato: Guardado = {
    usuarioId,
    conFoto: b.partidas.some((p) => p.foto !== null),
    borrador: { ...b, partidas: b.partidas.map((p) => ({ ...p, foto: null })) },
  }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(dato))
  } catch {
    // Sin espacio o en modo privado: el borrador sigue en memoria.
  }
}

export function borrarBorrador() {
  try {
    localStorage.removeItem(CLAVE)
  } catch {
    // Sin acceso al almacenamiento tampoco hay nada guardado.
  }
}

/** Solo el de esta persona. Uno ajeno o que ya no se entiende se borra. */
export function leerBorrador(usuarioId: string): { borrador: Borrador; faltaFoto: boolean } | null {
  try {
    const texto = localStorage.getItem(CLAVE)
    if (!texto) return null
    const { usuarioId: dueno, conFoto, borrador: b } = JSON.parse(texto) as Guardado
    if (dueno === usuarioId && Array.isArray(b.partidas) && b.partidas.every((p) => Array.isArray(p.ubicaciones) && Array.isArray(p.filas))) {
      // Lo que falte, por haberse guardado con una versión anterior de la app, toma su valor inicial.
      return {
        borrador: { ...borradorNuevo(null), ...b, partidas: b.partidas.map((p) => ({ ...partidaNueva(), ...p, foto: null })) },
        faltaFoto: conFoto,
      }
    }
  } catch {
    // Dañado: se borra abajo.
  }
  borrarBorrador()
  return null
}
