import { borradorNuevo, partidaNueva, ubicacionNueva, VERSION_BORRADOR, type Borrador, type DisenoPedido } from '@/lib/pedidos'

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

/** Antes el orden era Cliente, Productos, Diseño y Entrega, y los diseños solo se elegían en cada producto. */
function alOrdenActual(b: Borrador, version: unknown): Borrador {
  // Lo capturado se conserva. Quien iba en Productos pasa primero por Diseños.
  const disenos = version === VERSION_BORRADOR && Array.isArray(b.disenos) ? b.disenos : disenosDe(b)
  const paso = [1, 2, 3, 4].includes(b.paso) && b.cliente ? b.paso : 1
  return { ...b, version: VERSION_BORRADOR, paso, disenos }
}

function disenosDe(b: Borrador): DisenoPedido[] {
  const todos = b.partidas.flatMap((p) => p.ubicaciones.flatMap((u) => (u.disenoId ? [{ id: u.disenoId, servicio: p.servicio }] : [])))
  return todos.filter((d, i) => todos.findIndex((x) => x.id === d.id) === i)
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
        borrador: alOrdenActual(
          {
            ...borradorNuevo(null),
            ...b,
            partidas: b.partidas.map((p) => ({
              ...partidaNueva(),
              ...p,
              foto: null,
              ubicaciones: p.ubicaciones.map((u) => ({ ...ubicacionNueva(), ...u })),
            })),
          },
          b.version,
        ),
        faltaFoto: conFoto,
      }
    }
  } catch {
    // Dañado: se borra abajo.
  }
  borrarBorrador()
  return null
}
