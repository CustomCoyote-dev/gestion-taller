import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { entregaNueva, problemaEntrega, type EntregaBorrador } from '@/lib/entrega'
import { esperadosDe, filasUsadas, filaSiguiente, gruposDe, problemaNombres, seguirColor, type NombresBorrador } from '@/lib/nombres'
import { piezasEn, textoSoloEn } from '@/lib/piezas-ubicacion'
import { TALLAS, UNITALLA, type Talla } from '@/lib/tallas'
import { enMayusculas } from '@/lib/texto'
import type {
  Cliente,
  EstadoArte,
  EstadoGeneral,
  EstadoPiezas,
  MatrizTallasColores,
  MetodoPago,
  OrigenMercancia,
  Prioridad,
  Revision,
  Rol,
  Servicio,
  PartidaPedido,
  TipoUbicacion,
  UnidadMedida,
} from '@/types/database'

export const TIPOS_PRODUCTO = [
  'Gorra',
  'Camisa',
  'Playera',
  'Playera polo',
  'Chamarra',
  'Chaleco',
  'Termo',
  'Llavero',
  'Destapador',
  'Otro',
] as const

export type TipoProducto = (typeof TIPOS_PRODUCTO)[number]

export const llevaMarca = (tipo: string) => tipo === 'Gorra'

/** Como se lee en pantalla y en las hojas. */
export const marcaModelo = (p: { marca?: string | null; modelo?: string | null }) =>
  [p.marca?.trim(), p.modelo?.trim()].filter(Boolean).join(' ')

/** La marca solo cuenta en las gorras: al cambiar de tipo se conserva por si se regresa. */
export const marcaDe = (p: { tipo: string; marca: string | null; modelo: string }) => ({
  marca: llevaMarca(p.tipo) ? p.marca : null,
  modelo: p.modelo,
})

/** A lo rígido no se le cose nada. */
export const admiteEtiqueta = (tipo: string) => !['Termo', 'Llavero', 'Destapador'].includes(tipo)

const UBICACIONES_SUGERIDAS: Record<Exclude<TipoProducto, 'Otro'>, string[]> = {
  Gorra: ['Frente', 'Lateral izquierdo', 'Lateral derecho', 'Trasera', 'Visera'],
  Camisa: ['Pecho izquierdo', 'Pecho derecho', 'Espalda', 'Manga izquierda', 'Manga derecha'],
  Playera: ['Pecho izquierdo', 'Pecho derecho', 'Pecho centro', 'Espalda', 'Manga izquierda', 'Manga derecha'],
  'Playera polo': ['Pecho izquierdo', 'Pecho derecho', 'Espalda', 'Manga izquierda', 'Manga derecha'],
  Chaleco: ['Pecho izquierdo', 'Pecho derecho', 'Espalda'],
  Chamarra: ['Pecho izquierdo', 'Pecho derecho', 'Espalda', 'Manga izquierda', 'Manga derecha'],
  Termo: ['Frente', 'Reverso', 'Lateral', 'Tapa', '360° (alrededor)'],
  Llavero: ['Frente', 'Reverso'],
  Destapador: ['Frente', 'Reverso'],
}

/** Para “Otro”: no se sabe qué producto es, solo cómo se trabaja. */
const UBICACIONES_GENERALES: Record<Servicio, string[]> = {
  bordado: ['Frente', 'Espalda', 'Pecho izquierdo', 'Pecho derecho', 'Manga izquierda', 'Manga derecha', 'Lateral'],
  laser: ['Frente', 'Reverso', 'Lateral', 'Tapa'],
  vinil: ['Frente', 'Reverso', 'Espalda', 'Pecho izquierdo', 'Pecho derecho', 'Manga izquierda', 'Manga derecha', 'Lateral'],
}

/** Las comunes de cada producto. Para lo demás, la lista ofrece “Otra”. */
export function ubicacionesSugeridas(tipo: string, servicio: Servicio): string[] {
  return tipo in UBICACIONES_SUGERIDAS
    ? UBICACIONES_SUGERIDAS[tipo as keyof typeof UBICACIONES_SUGERIDAS]
    : UBICACIONES_GENERALES[servicio]
}

/** Porcentaje de IVA. 8%: región fronteriza. */
export const TASAS_IVA = [0, 16, 8] as const
export type TasaIva = (typeof TASAS_IVA)[number]

/** Se deduce de los importes guardados, igual que `tasa_iva` en la base. */
export function tasaIvaDe(f: { subtotal: number; iva: number } | null | undefined): TasaIva {
  if (!f || f.iva <= 0) return 0
  return f.iva < f.subtotal * 0.12 ? 8 : 16
}

/** encargado_taller solo lee precios, y no puede leer abonos (RLS). */
export function puedeCobrar(rol: Rol) {
  return rol === 'admin' || rol === 'tienda'
}

/** En la app solo hay urgente o normal. La base conserva `alta` y `baja` de pedidos anteriores. */
export const esUrgente = (p: { prioridad: Prioridad }) => p.prioridad === 'urgente'

/** Regla 4.4: desde que entra a producción, tienda ya no edita. Igual que `pedido_editable_por_tienda` en la base. */
export function congeladoParaTienda(estado: EstadoGeneral) {
  return estado !== 'cotizacion' && estado !== 'en_preparacion' && estado !== 'listo_para_producir'
}

/** En producción y sin entregar: los cambios se piden al taller y suben la versión de la orden. */
export function admiteSolicitudes(estado: EstadoGeneral) {
  return estado === 'en_produccion' || estado === 'control_calidad' || estado === 'listo_entrega'
}

/** A un pedido cerrado nadie le cambia los diseños. */
export function puedeAsignarDiseno(rol: Rol, estado: EstadoGeneral) {
  if (rol === 'operario' || estado === 'entregado' || estado === 'cancelado') return false
  return rol !== 'tienda' || !congeladoParaTienda(estado)
}

/** Tallas, cantidades y ubicaciones: mismos permisos que los diseños. */
export const puedeEditarPartida = puedeAsignarDiseno

/** Agregar o quitar productos: solo mientras nadie ha empezado. En pausa sin haber empezado no cuenta. Igual que `exigir_pedido_sin_empezar` en la base. */
export function puedeCambiarProductos(
  rol: Rol,
  p: { estado_general: EstadoGeneral; partidas_pedido: Pick<PartidaPedido, 'estado_produccion' | 'primera_pieza_verificada' | 'avance_taller'>[] },
) {
  return (
    rol !== 'operario' &&
    !congeladoParaTienda(p.estado_general) &&
    p.partidas_pedido.every(
      (x) =>
        x.estado_produccion === 'en_espera' ||
        (x.estado_produccion === 'pausado_con_problema' &&
          !x.primera_pieza_verificada &&
          Object.keys(x.avance_taller).length === 0),
    )
  )
}

/** Regla 4.1: lo que falta para poder enviar a preparación. */
export function anticipoFaltante(requerido: number, pagado: number, conCredito: boolean) {
  return conCredito ? 0 : Math.max(redondear(requerido - pagado), 0)
}

/** Cuánto falta para cubrir el anticipo de una cotización; 0 si no lo está esperando. */
export function anticipoEnEspera(p: {
  estado_general: EstadoGeneral
  clientes: { credito_autorizado: boolean } | null
  pedidos_financiero: { anticipo_requerido: number; anticipo_pagado: number } | null
}) {
  const f = p.pedidos_financiero
  if (p.estado_general !== 'cotizacion' || !f) return 0
  return anticipoFaltante(f.anticipo_requerido, f.anticipo_pagado, !!p.clientes?.credito_autorizado)
}

/** Lo mismo, con lo que se está capturando en el asistente. */
export function anticipoFaltanteDe(b: Borrador) {
  return anticipoFaltante(aNumero(b.anticipo), b.abono.activo ? aNumero(b.abono.monto) : 0, !!b.cliente?.credito_autorizado)
}

// --- Borrador del asistente ----------------------------------------------------
// Los números se guardan como texto, tal como están en el campo.
export type FilaColor = {
  id: string
  color: string
  tallas: Record<Talla, string>
  /** Cantidad del color cuando se captura sin tallas. */
  piezas: string
}

export type UbicacionBorrador = {
  id: string
  tipo: TipoUbicacion
  ubicacion: string
  disenoId: string
  /** El cliente todavía no lo manda. */
  porEnviar?: boolean
  ancho: string
  alto: string
  unidad: UnidadMedida
  instrucciones: string
  /** Ids de los renglones de color donde va: si se corrige un color, lo sigue. `null`: en todas. */
  colores: string[] | null
}

/** Precios por partes. Vacío no es lo mismo que cero: en el ponchado, cero es cortesía. */
export type PreciosBorrador = {
  prenda: string
  /** Por id de ubicación. */
  bordados: Record<string, string>
  nombre: string
  ponchado: string
}

export type CantidadesBorrador = {
  modo: 'tallas' | 'colores' | 'unica'
  filas: FilaColor[]
  cantidadUnica: string
}

export type PartidaBorrador = CantidadesBorrador & NombresBorrador & {
  id: string
  tipo: string
  servicio: Servicio
  descripcion: string
  /** Solo gorras. `null`: falta elegirla; vacía: sin marca. */
  marca: string | null
  modelo: string
  foto: File | null
  /** Ruta de una foto del catálogo. Excluye a `foto`. */
  fotoCatalogo: string | null
  origen: OrigenMercancia
  /** `null`: se usa el sugerido. */
  estadoPiezas: EstadoPiezas | null
  /** Solo la pide un admin. */
  revision: Revision | null
  /** Qué falta por llegar, si se recibió parcial. */
  faltante: string
  precios: PreciosBorrador
  ubicaciones: UbicacionBorrador[]
}

/** Elegido para el pedido, antes de decir en qué producto va. */
export type DisenoPedido = { id: string; servicio: Servicio }

/** Por qué no se eligió ningún diseño. */
export type SinDiseno = 'no_lleva' | 'por_enviar'

/** Cambia con el orden de los pasos: un borrador de otra versión se convierte al leerlo. */
export const VERSION_BORRADOR = 2

export type Borrador = {
  version: number
  paso: number
  cliente: Cliente | null
  disenos: DisenoPedido[]
  sinDiseno: SinDiseno | null
  sucursalOrigenId: string
  sucursalProduccionId: string
  partidas: PartidaBorrador[]
  fechaCompromiso: string
  entrega: EntregaBorrador
  prioridad: Prioridad
  iva: TasaIva
  anticipo: string
  abono: { activo: boolean; monto: string; metodo: MetodoPago; referencia: string }
  nota: string
}

export function filaNueva(): FilaColor {
  return { id: crypto.randomUUID(), color: '', tallas: { XS: '', S: '', M: '', L: '', XL: '', XXL: '' }, piezas: '' }
}

export function ubicacionNueva(tipo: TipoUbicacion = 'diseno'): UbicacionBorrador {
  return { id: crypto.randomUUID(), tipo, ubicacion: '', disenoId: '', ancho: '', alto: '', unidad: 'mm', instrucciones: '', colores: null }
}

/**
 * Para agregar a un producto ya guardado. Las ubicaciones se leen por id: el
 * nuevo va después de los demás para que cada una conserve su número.
 */
export function ubicacionSiguiente(ubicaciones: { id: string }[], tipo?: TipoUbicacion): UbicacionBorrador {
  const nueva = ubicacionNueva(tipo)
  const ultimo = ubicaciones.map((u) => u.id).sort().at(-1)
  if (!ultimo || nueva.id > ultimo) return nueva
  const salto = BigInt(1 + Math.floor(Math.random() * 2 ** 40))
  const hex = (BigInt(`0x${ultimo.replaceAll('-', '')}`) + salto).toString(16).padStart(32, '0')
  return { ...nueva, id: hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') }
}

/** Empieza en Gorra: es el producto principal del taller. */
export function partidaNueva(): PartidaBorrador {
  return {
    id: crypto.randomUUID(),
    tipo: 'Gorra',
    servicio: 'bordado',
    descripcion: '',
    marca: null,
    modelo: '',
    foto: null,
    fotoCatalogo: null,
    origen: 'inventario_propio',
    estadoPiezas: null,
    revision: null,
    faltante: '',
    modo: 'colores',
    filas: [filaNueva()],
    cantidadUnica: '',
    nombres: [],
    nombresPegados: '',
    listaPendiente: false,
    nombresEsperados: '',
    precios: { prenda: '', bordados: {}, nombre: '', ponchado: '' },
    ubicaciones: [ubicacionNueva()],
  }
}

export function borradorNuevo(sucursalId: string | null): Borrador {
  return {
    version: VERSION_BORRADOR,
    paso: 1,
    cliente: null,
    disenos: [],
    sinDiseno: null,
    sucursalOrigenId: sucursalId ?? '',
    sucursalProduccionId: sucursalId ?? '',
    partidas: [partidaNueva()],
    fechaCompromiso: '',
    entrega: entregaNueva(),
    prioridad: 'normal',
    iva: 0,
    anticipo: '',
    abono: { activo: false, monto: '', metodo: 'efectivo', referencia: '' },
    nota: '',
  }
}

// --- Cálculos --------------------------------------------------------------------
export function aNumero(texto: string): number {
  return Number(texto) || 0
}

export function redondear(cantidad: number): number {
  return Math.round((cantidad + Number.EPSILON) * 100) / 100
}

function piezasFila(fila: FilaColor, modo: CantidadesBorrador['modo']): number {
  if (modo === 'colores') return aNumero(fila.piezas)
  return TALLAS.reduce((suma, t) => suma + aNumero(fila.tallas[t]), 0)
}

export function totalPiezas(p: CantidadesBorrador): number {
  return p.modo === 'unica' ? aNumero(p.cantidadUnica) : p.filas.reduce((suma, f) => suma + piezasFila(f, p.modo), 0)
}

export function matrizDe(p: CantidadesBorrador): MatrizTallasColores {
  if (p.modo === 'unica') return { cantidad_unica: aNumero(p.cantidadUnica) }
  return p.filas
    .filter((f) => piezasFila(f, p.modo) > 0)
    .map((f) => ({
      color: enMayusculas(f.color),
      ...(p.modo === 'colores'
        ? { [UNITALLA]: aNumero(f.piezas) }
        : Object.fromEntries(TALLAS.map((t) => [t, aNumero(f.tallas[t])]))),
    }))
}

// --- En qué colores va cada ubicación -------------------------------------------------
/** Colores capturados con piezas, sin repetir. `ids`: sus renglones. */
export function coloresConPiezas(p: CantidadesBorrador): { color: string; ids: string[]; piezas: number }[] {
  if (p.modo === 'unica') return []
  const grupos = new Map<string, { color: string; ids: string[]; piezas: number }>()
  for (const f of p.filas) {
    const piezas = piezasFila(f, p.modo)
    const color = enMayusculas(f.color)
    if (piezas <= 0 || !color) continue
    const previo = grupos.get(color)
    grupos.set(color, { color, ids: [...(previo?.ids ?? []), f.id], piezas: piezas + (previo?.piezas ?? 0) })
  }
  return [...grupos.values()]
}

/** Como se guarda. `null`: en todas las piezas. Vacío: se quitó el color que tenía y falta elegir otro. */
export function coloresDe(p: CantidadesBorrador, u: UbicacionBorrador): string[] | null {
  if (u.tipo === 'nombres' || !u.colores || p.modo === 'unica') return null
  const elegidos = u.colores
  const grupos = coloresConPiezas(p)
  const suyos = grupos.filter((g) => g.ids.some((id) => elegidos.includes(id)))
  return suyos.length === grupos.length ? null : suyos.map((g) => g.color)
}

// --- Ubicaciones de nombres --------------------------------------------------------
type ConNombres = CantidadesBorrador & NombresBorrador & { ubicaciones: UbicacionBorrador[] }

export function ubicacionNombres<U extends { tipo: TipoUbicacion }>(ubicaciones: U[]): U | undefined {
  return ubicaciones.find((u) => u.tipo === 'nombres')
}

/** El primer renglón ya aparece listo para escribir. */
const conPrimerNombre = (p: ConNombres) => ({
  nombres: p.nombres.length > 0 ? p.nombres : [filaSiguiente(gruposDe(matrizDe(p)), [])],
})

export function cambiarTipoUbicacion(p: ConNombres, id: string, tipo: TipoUbicacion): Partial<ConNombres> {
  return {
    ubicaciones: p.ubicaciones.map((u) => (u.id === id ? { ...u, tipo, disenoId: '', porEnviar: false } : u)),
    ...(tipo === 'nombres' && conPrimerNombre(p)),
  }
}

/** Con las cantidades corregidas, el renglón que sigue en blanco vuelve a proponer talla y color. */
export function nombresConCantidades(p: PartidaBorrador, c: Partial<CantidadesBorrador>): PartidaBorrador['nombres'] {
  if (p.nombres.length === 0 || filasUsadas(p.nombres).length > 0) return seguirColor(p.nombres, p.filas, c.filas)
  return [filaSiguiente(gruposDe(matrizDe({ ...p, ...c })), [])]
}

// --- Diseños del pedido --------------------------------------------------------------
type DisenosBorrador = Pick<Borrador, 'disenos' | 'sinDiseno'>

/** Lo que ya se dijo en “Diseños”, para una ubicación que sigue vacía: el único elegido se coloca solo. */
export function conDisenoDelPedido(u: UbicacionBorrador, servicio: Servicio, b: DisenosBorrador): UbicacionBorrador {
  if (u.tipo !== 'diseno' || u.disenoId || u.porEnviar) return u
  // Un diseño de bordado no sirve para láser, ni al revés.
  if (b.disenos.length === 1 && b.disenos[0].servicio === servicio) return { ...u, disenoId: b.disenos[0].id }
  return b.sinDiseno === 'por_enviar' ? { ...u, porEnviar: true } : u
}

/** Una ubicación más. Si el pedido no lleva diseño, empieza en nombres y sigue con etiqueta. */
export function conUbicacionNueva(p: PartidaBorrador, b: DisenosBorrador): PartidaBorrador {
  const nueva = conDisenoDelPedido(ubicacionNueva(), p.servicio, b)
  const con = { ...p, ubicaciones: [...p.ubicaciones, nueva] }
  return b.sinDiseno === 'no_lleva' ? sinUbicacionesDeDiseno(con) : con
}

export function partidaDelPedido(b: DisenosBorrador): PartidaBorrador {
  return conUbicacionNueva({ ...partidaNueva(), ubicaciones: [] }, b)
}

/** Las que no tienen diseño pasan a nombres, y a etiqueta si ya hay una de nombres. */
function sinUbicacionesDeDiseno(p: PartidaBorrador): PartidaBorrador {
  return p.ubicaciones
    .filter((u) => u.tipo === 'diseno' && !u.disenoId)
    .reduce((actual, u) => {
      const tipo = !ubicacionNombres(actual.ubicaciones) ? 'nombres' : admiteEtiqueta(p.tipo) ? 'etiqueta' : null
      return tipo ? { ...actual, ...cambiarTipoUbicacion(actual, u.id, tipo) } : actual
    }, p)
}

const nombresSinCapturar = (p: PartidaBorrador) =>
  filasUsadas(p.nombres).length === 0 && !p.listaPendiente && !p.nombresPegados.trim()

/** Cambia los diseños del pedido y pone al día los productos, sin tocar lo que ya se acomodó a mano. */
export function cambiarDisenos(b: Borrador, { disenos = b.disenos, sinDiseno = null }: Partial<DisenosBorrador>): Partial<Borrador> {
  const ahora = { disenos, sinDiseno }
  const quitados = b.disenos.filter((d) => !disenos.some((x) => x.id === d.id)).map((d) => d.id)
  // El que se colocó por ser el único deja de darse por hecho, salvo donde ya se dijo el lugar.
  const dejaDeSerUnico = b.disenos.length === 1 && disenos.length > 1
  const partidas = b.partidas.map((p) => {
    const ubicaciones = p.ubicaciones.map((u): UbicacionBorrador => {
      if (u.tipo === 'nombres') {
        const vuelve = b.sinDiseno === 'no_lleva' && sinDiseno !== 'no_lleva' && !u.instrucciones.trim() && nombresSinCapturar(p)
        return vuelve ? { ...u, tipo: 'diseno' } : u
      }
      const suelta = quitados.includes(u.disenoId) || (dejaDeSerUnico && !u.ubicacion.trim())
      const porEnviar = b.sinDiseno === 'por_enviar' && sinDiseno !== 'por_enviar' ? false : u.porEnviar
      return { ...u, porEnviar, disenoId: suelta ? '' : u.disenoId }
    })
    const nueva = { ...p, ubicaciones: ubicaciones.map((u) => conDisenoDelPedido(u, p.servicio, ahora)) }
    return sinDiseno === 'no_lleva' ? sinUbicacionesDeDiseno(nueva) : nueva
  })
  return { ...ahora, partidas }
}

/** Los nombres por cobrar: los escritos, o los que se esperan si la lista está pendiente. */
export function totalNombresDe(p: ConNombres): number {
  return ubicacionNombres(p.ubicaciones) ? Math.max(filasUsadas(p.nombres).length, esperadosDe(p) ?? 0) : 0
}

// --- Precios por partes --------------------------------------------------------------
export type ConceptoUbicacion = {
  id: string
  etiqueta: string
  /** Para el botón “+ Cobrar …”. */
  corta: string
  /** Aclaración junto al precio. */
  ayuda?: string
  /** Solo si no va en todas: cuántas se cobran. */
  piezas?: number
}

/** Lo que se cotiza de un producto. */
export type Cotizable = {
  tipo: string
  servicio: Servicio
  piezas: number
  nombres: number
  /** Diseños y etiquetas cosidas: los nombres se cobran por nombre. */
  bordados: ConceptoUbicacion[]
}

/**
 * El precio de una gorra del taller ya incluye un bordado al frente. Si la trae
 * el cliente, ese bordado se cobra. Devuelve el id de la ubicación incluida.
 */
export function bordadoIncluido(
  tipo: string,
  origen: OrigenMercancia,
  ubicaciones: { id: string; tipo: TipoUbicacion; ubicacion: string }[],
): string | undefined {
  if (tipo !== 'Gorra' || origen === 'trae_cliente') return undefined
  return ubicaciones.find((u) => u.tipo === 'diseno' && u.ubicacion.trim().toLowerCase() === 'frente')?.id
}

export function cotizableDe(p: PartidaBorrador, disenos: DisenoConDetalle[]): Cotizable {
  return {
    tipo: p.tipo,
    servicio: p.servicio,
    piezas: totalPiezas(p),
    nombres: totalNombresDe(p),
    bordados: conceptosDe(
      p.tipo,
      p.origen,
      p.ubicaciones.map((u) => ({
        ...u,
        colores: coloresDe(p, u),
        diseno: disenos.find((d) => d.id === u.disenoId)?.nombre_diseno,
      })),
      { matriz_tallas_colores: matrizDe(p), cantidad_total_piezas: totalPiezas(p) },
    ),
  }
}

/** Lo que se cobra por pieza además de la prenda. */
export function conceptosDe(
  tipo: string,
  origen: OrigenMercancia,
  ubicaciones: { id: string; tipo: TipoUbicacion; ubicacion: string; diseno?: string; colores: string[] | null }[],
  cantidades: { matriz_tallas_colores: MatrizTallasColores | null; cantidad_total_piezas: number },
): ConceptoUbicacion[] {
  const incluido = bordadoIncluido(tipo, origen, ubicaciones)
  const cobrables = ubicaciones.map((u, i) => ({ ...u, numero: i + 1 })).filter((u) => u.tipo !== 'nombres')
  const cortaDe = (u: (typeof cobrables)[number]) => (u.tipo === 'etiqueta' ? 'Etiqueta' : u.ubicacion.trim())
  return cobrables.map((u) => {
    const detalle = u.tipo === 'etiqueta' ? 'etiqueta cosida' : u.diseno
    const etiqueta = detalle ? `${u.ubicacion.trim()}: ${detalle}` : u.ubicacion.trim()
    const corta = cortaDe(u)
    return {
      id: u.id,
      etiqueta,
      // Dos en el mismo lugar, o dos etiquetas: con su número para distinguirlas.
      corta: cobrables.filter((x) => cortaDe(x) === corta).length > 1 ? `${corta} (ubicación ${u.numero})` : corta,
      ayuda:
        [
          u.id === incluido
            ? 'Incluido en la gorra. Escribe solo si cobras algo extra.'
            : u.tipo === 'etiqueta' && !u.colores && 'Por pieza.',
          u.colores && `${textoSoloEn(cantidades, u.colores)}. El precio es por cada una.`,
        ]
          .filter(Boolean)
          .join(' ') || undefined,
      piezas: u.colores ? piezasEn(cantidades, u.colores) : undefined,
    }
  })
}

const montoONulo = (texto: string | undefined) => (texto ? redondear(aNumero(texto)) : null)

/** Precios como se guardan. Los importes, igual que `recalcular_importes` en la base. */
export function importePartida(c: Cotizable, p: PreciosBorrador) {
  const bordados = c.bordados.map(({ id, piezas }) => ({ id, piezas, precio: montoONulo(p.bordados[id]) }))
  const prenda = montoONulo(p.prenda)
  const nombre = c.nombres > 0 ? montoONulo(p.nombre) : null
  const ponchado = c.servicio === 'bordado' ? montoONulo(p.ponchado) : null
  // El precio por pieza solo suma lo que llevan todas.
  const unitario = redondear(bordados.reduce((suma, b) => suma + (b.piezas === undefined ? (b.precio ?? 0) : 0), prenda ?? 0))
  const parciales = bordados.reduce((suma, b) => suma + (b.precio ?? 0) * (b.piezas ?? 0), 0)
  return {
    prenda,
    bordados,
    nombre,
    ponchado,
    unitario,
    importe: redondear(unitario * c.piezas + parciales + (nombre ?? 0) * c.nombres + (ponchado ?? 0)),
  }
}

export function preciosValidos(p: PreciosBorrador) {
  return [p.prenda, p.nombre, p.ponchado, ...Object.values(p.bordados)].every(esMonto)
}

export function calcularTotales(subtotales: number[], tasa: TasaIva) {
  const subtotal = redondear(subtotales.reduce((a, b) => a + b, 0))
  const iva = redondear((subtotal * tasa) / 100)
  return { subtotal, iva, total: redondear(subtotal + iva) }
}

export function totalesDe(b: Borrador) {
  return calcularTotales(
    b.partidas.map((p) => importePartida(cotizableDe(p, []), p.precios).importe),
    b.iva,
  )
}

// --- Semáforos sugeridos -----------------------------------------------------------
const PIEZAS_SUGERIDAS: Record<OrigenMercancia, EstadoPiezas> = {
  inventario_propio: 'completo_en_taller',
  compra_proveedor: 'por_pedir',
  trae_cliente: 'esperando_cliente',
}

export function estadoPiezasDe(p: PartidaBorrador): EstadoPiezas {
  return p.estadoPiezas ?? PIEZAS_SUGERIDAS[p.origen]
}

export function versionVigente(disenos: DisenoConDetalle[], disenoId: string) {
  return disenos.find((d) => d.id === disenoId)?.versiones_diseno.find((v) => v.es_vigente)
}

/** Qué se va a producir con el diseño elegido. */
export function textoVigente(vigente: { numero_version: number; archivo_produccion_path: string | null } | undefined): string {
  return vigente
    ? `Versión vigente: v${vigente.numero_version}${vigente.archivo_produccion_path ? '' : ' (sin archivo de producción)'}`
    : 'Este diseño aún no tiene versión vigente. Cuando el taller la suba, aparecerá en el pedido.'
}

/** Sale solo de los diseños elegidos. Misma regla que `arte_de_partida` en la base. */
export function estadoArteDe(p: PartidaBorrador, disenos: DisenoConDetalle[]): EstadoArte {
  // Los nombres y las etiquetas no llevan archivo.
  const conDiseno = p.ubicaciones.filter((u) => u.tipo === 'diseno')
  if (conDiseno.some((u) => !u.disenoId)) return 'pendiente'
  return conDiseno.every((u) => versionVigente(disenos, u.disenoId)?.archivo_produccion_path) ? 'listo' : 'por_revisar'
}

// --- Fechas -------------------------------------------------------------------------
/** Día local en formato de <input type="date">. Dos días se comparan como texto. */
export function diaLocal(iso?: string): string {
  const f = iso ? new Date(iso) : new Date()
  return [f.getFullYear(), String(f.getMonth() + 1).padStart(2, '0'), String(f.getDate()).padStart(2, '0')].join('-')
}

/** Sin fecha todavía: va después de todos los que ya la tienen. */
export function diaEntrega(iso: string | null): string {
  return iso ? diaLocal(iso) : '9999-12-31'
}

export function hoy(): string {
  return diaLocal()
}

/**
 * Se captura solo el día y se guarda a las 18:00 locales: así, un equipo con
 * otra zona horaria de México sigue mostrando la misma fecha.
 */
export function fechaCompromisoIso(dia: string): string {
  return new Date(`${dia}T18:00:00`).toISOString()
}

// --- Validación por paso --------------------------------------------------------------
const esEntero = (texto: string) => texto === '' || /^\d{1,6}$/.test(texto)
const esMonto = (texto: string) => texto === '' || (Number(texto) >= 0 && Number(texto) < 1e8)

export function problemaMarca(tipo: string, marca: string | null): string | null {
  return llevaMarca(tipo) && marca === null ? 'elige la marca de la gorra o escríbela. Si no tiene, elige “Sin marca”' : null
}

export function problemaCantidades(p: CantidadesBorrador): string | null {
  const cantidades =
    p.modo === 'unica' ? [p.cantidadUnica] : p.filas.flatMap((f) => (p.modo === 'colores' ? [f.piezas] : Object.values(f.tallas)))
  if (!cantidades.every(esEntero)) return 'las cantidades deben ser números enteros'
  if (totalPiezas(p) === 0) return 'captura al menos una pieza'
  if (p.modo !== 'unica' && p.filas.some((f) => piezasFila(f, p.modo) > 0 && !f.color.trim())) {
    return 'elige el color de cada renglón'
  }
  return null
}

export function problemaUbicaciones(ubicaciones: UbicacionBorrador[], cantidades: CantidadesBorrador): string | null {
  if (ubicaciones.length === 0) return 'agrega al menos una ubicación'
  const sinLugar = ubicaciones.find((u) => !u.ubicacion.trim())
  if (sinLugar) {
    return {
      nombres: 'elige dónde van los nombres',
      etiqueta: 'elige dónde va la etiqueta',
      diseno: 'elige dónde va cada diseño',
    }[sinLugar.tipo]
  }
  if (ubicaciones.some((u) => [u.ancho, u.alto].some((m) => m !== '' && !(Number(m) > 0)))) {
    return 'las medidas deben ser mayores que cero'
  }
  const sinColor = ubicaciones.find((u) => coloresDe(cantidades, u)?.length === 0)
  if (sinColor) return `elige en qué colores va “${sinColor.ubicacion.trim()}”`
  return null
}

export function validarPaso(paso: number, b: Borrador, haySucursalUnica: boolean): string | null {
  if (paso === 1) {
    if (!b.cliente) return 'Elige un cliente para continuar'
    if (!haySucursalUnica && (!b.sucursalOrigenId || !b.sucursalProduccionId)) return 'Elige las sucursales del pedido'
  }

  // El paso 2, Diseños, nunca detiene: el diseño también se elige en cada producto.
  if (paso === 3) {
    if (b.partidas.length === 0) return 'Agrega al menos un producto'
    for (const [i, p] of b.partidas.entries()) {
      const cual = `Producto ${i + 1} (${p.tipo})`
      if (p.tipo === 'Otro' && !p.descripcion.trim()) return `${cual}: describe qué producto es`
      const problema =
        problemaMarca(p.tipo, p.marca) ??
        problemaCantidades(p) ??
        problemaUbicaciones(p.ubicaciones, p) ??
        (ubicacionNombres(p.ubicaciones) ? problemaNombres(p, gruposDe(matrizDe(p)), totalPiezas(p)) : null)
      if (problema) return `${cual}: ${problema}`
    }
  }

  if (paso === 4) {
    // Puede quedar pendiente: `finalizar` la exige al enviar a preparación.
    if (b.fechaCompromiso && b.fechaCompromiso < hoy()) return 'La fecha de entrega ya pasó. Elige hoy o una fecha posterior'
    const entrega = problemaEntrega(b.entrega)
    if (entrega) return entrega
    const mal = b.partidas.findIndex((p) => !preciosValidos(p.precios))
    if (mal >= 0) return `Producto ${mal + 1}: revisa los precios`
    const { total } = totalesDe(b)
    if (total >= 1e10) return 'El total es demasiado grande. Revisa precios y cantidades'
    if (!esMonto(b.anticipo) || aNumero(b.anticipo) > total) return 'El anticipo requerido no puede ser mayor que el total'
    if (b.abono.activo && !(esMonto(b.abono.monto) && redondear(aNumero(b.abono.monto)) > 0)) {
      return 'Escribe el monto del abono inicial, o desmarca la casilla'
    }
  }
  return null
}
