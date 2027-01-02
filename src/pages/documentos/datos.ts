import { TALLAS, UNITALLA } from '@/lib/tallas'
import type { DiagramaPdf } from '@/pages/documentos/diagrama'
import type { ImagenPdf } from '@/pages/documentos/imagenes'
import type { ClienteFiscal, MatrizTallasColores, NombreLista, PagoPedido, PartidaPrecio, PedidoFinanciero, Revision, Servicio, TipoUbicacion } from '@/types/database'

// --- Hoja de Producción ----------------------------------------------------------
type Sensibles =
  | Exclude<keyof PedidoFinanciero, 'pedido_id' | 'actualizado_en'>
  | Exclude<keyof PartidaPrecio, 'partida_id'>
  | Exclude<keyof ClienteFiscal, 'cliente_id' | 'actualizado_en'>
  | Exclude<keyof PagoPedido, 'id' | 'pedido_id' | 'notas' | 'creado_en'>
  | 'pedidos_financiero'
  | 'partidas_precios'
  | 'ubicaciones_precios'
  | 'pagos_pedido'
  | 'clientes_fiscales'

/**
 * PRIVACIDAD: la Hoja de Producción no puede llevar dinero ni datos fiscales.
 * Pasarle un objeto que los tenga es un error de compilación.
 */
type SinDatosSensibles = { [clave in Sensibles]?: never }

export type Ubicacion = {
  /** Solo 'diseno' lleva diseño y archivo. */
  tipo: TipoUbicacion
  ubicacion: string
  medidas: string | null
  /** " (ancho × alto)", o vacío si solo hay un lado. */
  ordenMedidas: string
  /** "Solo en VERDE (6 piezas)". `null`: va en todas. */
  soloEn: string | null
  instrucciones: string | null
  diseno: string | null
  imagen: ImagenPdf
}

export type UbicacionProduccion = SinDatosSensibles &
  Ubicacion & {
    /** `null`: no hay archivo vigente con qué producir. */
    archivo: { nombre: string; version: number } | null
    /** Solo si no son las que se pidieron. */
    medidasArchivo: string | null
    puntadas: number | null
    hilos: { orden: number; marca: string; codigo: string; color: string }[]
    parametros: { etiqueta: string; valor: string }[]
    notasTecnicas: string | null
  }

type Producto = {
  id: string
  producto: string
  /** Marca y modelo. */
  marca: string | null
  descripcion: string | null
  servicio: Servicio
  foto: ImagenPdf
  /** Con las ubicaciones numeradas como en su lista. `null`: el producto no tiene dibujo. */
  diagrama: DiagramaPdf | null
  /** Ubicaciones que no tienen lugar en el dibujo. */
  fueraDelDibujo: string | null
  piezas: number
  desglose: Desglose | null
  /** Nombres para personalizar; vacía si no lleva. */
  nombres: NombreLista[]
  /** Los que el cliente todavía no manda. */
  nombresFaltantes: number
}

export type PartidaProduccion = SinDatosSensibles &
  Producto & {
    /** Primera pieza o muestra, si un admin la pidió. */
    revision: Revision | null
    /** Quiénes están en el pedido. `null`: nadie todavía. */
    participantes: string | null
    /** De quién son las piezas y cómo van. `null`: ya están completas y no hay nada que decir. */
    mercancia: string | null
    notasRecepcion: string | null
    ubicaciones: UbicacionProduccion[]
  }

export type DatosProduccion = SinDatosSensibles & {
  /** Nombre comercial. */
  negocio: string
  folio: string
  estado: string
  /** Por qué no se debe producir con esta hoja, si aplica. */
  alto: string | null
  cambiosPendientes: boolean
  /** Texto de las solicitudes que aceptó el taller y no se han capturado en el producto, de la primera a la última. */
  cambiosAceptados: { id: string; fecha: string; texto: string }[]
  cliente: string
  /** `null`: no tiene, o ya es el nombre del cliente. */
  contacto: string | null
  fechaCompromiso: string
  urgente: boolean
  impresoEn: string
  modificadoEn: string
  version: number
  qr: string
  urlQr: string
  logo: string | null
  partidas: PartidaProduccion[]
}

/** Sin el costo de cada bordado: es información del taller. */
type PrecioCliente = {
  unitario: number
  /** `null`: no se cobra aparte. */
  nombre: { precio: number; cantidad: number } | null
  /** Lo que va solo en algunas piezas: sin este renglón, la suma no cuadraría. */
  parciales: { etiqueta: string; precio: number; piezas: number }[]
  /** 0: cortesía. `null`: no aplica. */
  ponchado: number | null
  importe: number
}

// --- Hoja del cliente ------------------------------------------------------------
export type DatosCliente = {
  /** Nombre comercial. */
  negocio: string
  titulo: 'Cotización' | 'Confirmación de pedido'
  folio: string
  qr: string
  /** La que escribió el administrador: vigencia, datos para transferir. */
  nota: string | null
  cancelado: boolean
  logo: string | null
  sucursal: { direccion: string | null; telefono: string | null }
  emitidoEn: string
  fechaCompromiso: string
  entrega: { titulo: string; texto: string }
  cliente: {
    /** La empresa; si no tiene, la persona. */
    nombre: string
    contacto: string | null
    /** A quién se le habla en el mensaje. Vacío si no se sabe. */
    persona: string
    telefono: string | null
    correo: string | null
  }
  partidas: (Producto & { precio: PrecioCliente | null; ubicaciones: Ubicacion[] })[]
  /** `null`: el pedido aún no tiene precios capturados. */
  montos: {
    subtotal: number
    iva: number
    tasaIva: number
    total: number
    anticipoRequerido: number
    pagado: number
    saldo: number
  } | null
  aprobacion: { nombre: string | null; fecha: string | null } | null
}

// --- Conversión --------------------------------------------------------------------
export type Desglose = { tallas: string[]; filas: { color: string; cantidades: number[]; total: number }[] }

/** Tabla de colores y tallas, o `null` si es cantidad única. Una talla fuera del catálogo también se cuenta. */
export function desglosar(matriz: MatrizTallasColores | null): Desglose | null {
  if (!Array.isArray(matriz) || matriz.length === 0) return null
  const conocidas: readonly string[] = TALLAS
  const otras = [...new Set(matriz.flatMap((fila) => Object.keys(fila)))].filter(
    (clave) => clave !== 'color' && clave !== UNITALLA && !conocidas.includes(clave),
  )
  const tallas = [...conocidas, ...otras].filter((t) => matriz.some((fila) => Number(fila[t]) > 0))
  return {
    tallas,
    filas: matriz.map((fila) => {
      const cantidades = tallas.map((t) => Number(fila[t]) || 0)
      const total = cantidades.reduce((a, b) => a + b, Number(fila[UNITALLA]) || 0)
      return { color: String(fila.color ?? ''), cantidades, total }
    }),
  }
}

const EQUIVALENTES: Record<string, string> = {
  '≤': '<=',
  '≥': '>=',
  '→': '->',
  '←': '<-',
  '″': '"',
  '′': "'",
  '✓': 'sí',
  '✔': 'sí',
}
/** Caracteres de Windows-1252, los que tiene la tipografía estándar del PDF. */
const NO_IMPRIMIBLE = /[^\n\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu

/** Lo que escribe el administrador suele traer emojis: se quitan, en lugar de salir como "?". */
export function sinEmojis(texto: string): string {
  return imprimible(texto.normalize('NFC').replace(/[\u2000-\u200a\u202f\t]/g, ' ').replace(NO_IMPRIMIBLE, (c) => EQUIVALENTES[c] ?? '')).replace(/ {2,}/g, ' ').trim()
}

/**
 * Las tipografías estándar no tienen todos los símbolos y dibujarían otro en su
 * lugar. Lo que no se puede imprimir sale como "?", nunca como un dato distinto.
 */
export function imprimible<T>(valor: T): T {
  if (typeof valor === 'string') {
    return valor
      .normalize('NFC')
      .replace(/\r\n?/g, '\n')
      .replace(/[\t\u2000-\u200a\u202f]/g, ' ')
      .replace(/[\u200b-\u200f\ufe0f\u2060\ufeff]/g, '')
      .replace(NO_IMPRIMIBLE, (c) => EQUIVALENTES[c] ?? '?') as T
  }
  if (Array.isArray(valor)) return valor.map(imprimible) as T
  if (typeof valor === 'object' && valor !== null) {
    return Object.fromEntries(Object.entries(valor).map(([clave, v]) => [clave, imprimible(v)])) as T
  }
  return valor
}
