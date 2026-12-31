import { borradorNuevo, partidaNueva, ubicacionNueva, VERSION_BORRADOR, type Borrador } from '@/lib/pedidos'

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

/** Antes de la 3 había 4 pasos y los diseños eran de todo el pedido. En la 3, las piezas se daban por completas. */
type Anterior = Borrador & { disenos?: unknown }

/** Lo capturado se conserva. Un diseño que no se había colocado queda a un toque en cada ubicación. */
function alOrdenActual({ disenos, ...b }: Anterior, version: unknown): Borrador {
  const actual = version === VERSION_BORRADOR || version === 3
  const paso = actual ? b.paso : ({ 2: 2, 3: 2, 4: 3 }[b.paso] ?? 1)
  const previos = actual ? b.disenosPrevios : Array.isArray(disenos) ? disenos.map((d: { id?: unknown } | null) => d?.id) : []
  // Nadie había dicho nada de las piezas: se pregunta, sin suponer que ya están.
  const partidas =
    version === VERSION_BORRADOR
      ? b.partidas
      : b.partidas.map((p) => (!p.estadoPiezas && p.origen === 'inventario_propio' ? { ...p, origen: null } : p))
  return {
    ...b,
    version: VERSION_BORRADOR,
    partidas,
    paso: [1, 2, 3].includes(paso) && b.cliente ? paso : 1,
    disenosPrevios: Array.isArray(previos) ? previos.filter((id): id is string => typeof id === 'string') : [],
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
