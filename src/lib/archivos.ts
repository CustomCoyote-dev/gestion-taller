import { ErrorUsuario } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import type { Rol } from '@/types/database'

const BUCKET = 'taller-archivos'
/** Límite del bucket (002_rls_y_storage.sql). */
const TAMANO_MAXIMO = 50 * 1024 * 1024
const VIGENCIA_URL_SEGUNDOS = 900

const RASTER = ['png', 'jpg', 'jpeg', 'webp']
const REFERENCIA = [...RASTER, 'pdf']
const PRODUCCION = ['emb', 'dst', 'svg', 'ai', 'dxf']
const TODAS = [...REFERENCIA, ...PRODUCCION]

export type UsoArchivo = 'referencia' | 'produccion' | 'vista_previa' | 'foto'

export const AVISO_SOLO_TALLER =
  'Los archivos de ponchado (.EMB/.DST) y los vectores (.SVG/.AI/.DXF) los sube Taller o un administrador.'

/**
 * Valor de `accept`. Referencia incluye también las extensiones de producción
 * para que tienda pueda elegirlas y reciba la explicación en vez de no verlas.
 * Producción no filtra: iOS deshabilita los archivos cuyo tipo no conoce (.emb).
 */
export const ACEPTA: Record<UsoArchivo, string | undefined> = {
  referencia: TODAS.map((e) => `.${e}`).join(','),
  produccion: undefined,
  vista_previa: RASTER.map((e) => `.${e}`).join(','),
  // Por tipo MIME: Android ofrece la cámara y iOS convierte HEIC a JPEG.
  foto: 'image/jpeg,image/png,image/webp',
}

export function extensionDe(nombre: string): string {
  return /\.([^./\\]+)$/.exec(nombre)?.[1].toLowerCase() ?? ''
}

/** Nombre original del archivo de producción, o uno legible si no se guardó. */
export function nombreProduccion(
  diseno: string,
  version: { numero_version: number; archivo_produccion_path: string; archivo_produccion_nombre: string | null },
): string {
  return (
    version.archivo_produccion_nombre ??
    `${diseno} v${version.numero_version}.${extensionDe(version.archivo_produccion_path)}`
  )
}

/** ¿El navegador puede mostrarlo dentro de un <img>? */
export function esImagen(ruta: string): boolean {
  return [...RASTER, 'svg'].includes(extensionDe(ruta))
}

/** Devuelve el motivo del rechazo, o `null` si el archivo se puede subir. */
export function validarArchivo(archivo: File, rol: Rol, uso: UsoArchivo): string | null {
  const extension = extensionDe(archivo.name)
  const produce = rol !== 'tienda'

  if (!produce && (uso === 'produccion' || PRODUCCION.includes(extension))) {
    return `${AVISO_SOLO_TALLER} Tú puedes subir una imagen (PNG, JPG, WebP) o un PDF como referencia.`
  }
  // Igual que `puede_subir_archivo()`: Taller no sube PDF como producción ni un ponchado como referencia.
  const permitidas =
    uso === 'vista_previa' || uso === 'foto'
      ? RASTER
      : rol === 'operario'
        ? uso === 'referencia'
          ? REFERENCIA
          : PRODUCCION
        : produce
          ? TODAS
          : REFERENCIA
  if (!permitidas.includes(extension)) {
    return `Este tipo de archivo no se puede subir. Usa: ${permitidas.map((e) => `.${e}`).join(', ')}`
  }
  if (archivo.size === 0) return 'El archivo está vacío. Elige otro'
  if (archivo.size > TAMANO_MAXIMO) return 'El archivo pesa más de 50 MB. Elige uno más ligero'
  return null
}

// --- Compresión --------------------------------------------------------------
const LADO_MAXIMO = 1200
const PESO_OBJETIVO = 300 * 1024

function aBlob(lienzo: HTMLCanvasElement, tipo: string, calidad: number) {
  return new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, tipo, calidad))
}

/** WebP, o JPEG donde el navegador no sabe generar WebP (Safari). */
async function codificar(imagen: ImageBitmap, lado: number, calidad: number): Promise<Blob> {
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.max(1, Math.round(imagen.width * escala))
  lienzo.height = Math.max(1, Math.round(imagen.height * escala))
  const contexto = lienzo.getContext('2d')
  if (!contexto) throw new ErrorUsuario('Este navegador no pudo preparar la imagen')
  contexto.imageSmoothingQuality = 'high'
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)

  let blob = await aBlob(lienzo, 'image/webp', calidad)
  if (blob?.type !== 'image/webp') {
    // JPEG no tiene transparencia: sin fondo blanco, un logo PNG quedaría en negro.
    contexto.globalCompositeOperation = 'destination-over'
    contexto.fillStyle = '#ffffff'
    contexto.fillRect(0, 0, lienzo.width, lienzo.height)
    blob = await aBlob(lienzo, 'image/jpeg', calidad)
  }
  if (!blob) throw new ErrorUsuario('Este navegador no pudo preparar la imagen')
  return blob
}

/**
 * Reduce imágenes raster a ≤ 1200 px y ~300 KB. Cualquier otro archivo
 * (.pdf, .svg, .ai, .dxf, .emb, .dst) se devuelve intacto.
 */
export async function comprimirImagen(archivo: File): Promise<File> {
  if (!RASTER.includes(extensionDe(archivo.name))) return archivo

  let imagen: ImageBitmap
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    throw new ErrorUsuario('No se pudo leer la imagen. Puede estar dañada; prueba con otra')
  }

  try {
    let mejor: Blob | null = null
    // Primero baja la calidad; solo si no alcanza, también las dimensiones.
    for (const [lado, calidad] of [
      [LADO_MAXIMO, 0.82],
      [LADO_MAXIMO, 0.7],
      [LADO_MAXIMO, 0.55],
      [900, 0.55],
      [700, 0.5],
    ]) {
      mejor = await codificar(imagen, lado, calidad)
      if (mejor.size <= PESO_OBJETIVO) break
    }
    // Si ya era pequeña y ligera, recodificarla solo perdería calidad.
    const yaCumple = archivo.size <= PESO_OBJETIVO && Math.max(imagen.width, imagen.height) <= LADO_MAXIMO
    if (!mejor || (yaCumple && archivo.size <= mejor.size)) return archivo

    const base = archivo.name.replace(/\.[^.]+$/, '')
    return new File([mejor], `${base}.${mejor.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: mejor.type })
  } finally {
    imagen.close()
  }
}

// --- Subida ------------------------------------------------------------------
/** Tipos que acepta el bucket; cualquier otro lo rechaza Storage. */
const TIPOS_BUCKET = [
  'image/svg+xml',
  'application/postscript',
  'application/illustrator',
  'application/dxf',
  'application/x-dxf',
  'image/vnd.dxf',
  'image/x-dxf',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]

/**
 * El navegador deja `type` vacío en .emb y .dst, o usa el que registró algún
 * programa instalado (que el bucket no conoce): ambos van como octet-stream.
 */
function tipoContenido(archivo: File): string {
  return TIPOS_BUCKET.includes(archivo.type) ? archivo.type : 'application/octet-stream'
}

/** Sube a `carpeta` con nombre único y devuelve la ruta que se guarda en la base. */
async function subir(carpeta: string, archivo: File): Promise<string> {
  const ruta = `${carpeta}/${crypto.randomUUID()}.${extensionDe(archivo.name)}`
  const contentType = tipoContenido(archivo)
  // supabase-js ignora `contentType` cuando recibe un Blob y usa el del propio
  // Blob, por eso se fija ahí con slice() (no copia el contenido).
  const cuerpo = archivo.slice(0, archivo.size, contentType)
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, cuerpo, { contentType })
  if (error) throw error
  return ruta
}

function carpetaDiseno(clienteId: string, disenoId: string) {
  return `clientes/${clienteId}/disenos/${disenoId}`
}

export async function subirReferencia(clienteId: string, disenoId: string, archivo: File) {
  return subir(`${carpetaDiseno(clienteId, disenoId)}/ref`, await comprimirImagen(archivo))
}

/** El archivo de producción nunca se altera, ni siquiera si es una imagen. */
export function subirProduccion(clienteId: string, disenoId: string, numeroVersion: number, archivo: File) {
  return subir(`${carpetaDiseno(clienteId, disenoId)}/v${numeroVersion}`, archivo)
}

export async function subirVistaPrevia(clienteId: string, disenoId: string, numeroVersion: number, archivo: File) {
  return subir(`${carpetaDiseno(clienteId, disenoId)}/v${numeroVersion}`, await comprimirImagen(archivo))
}

/** La ruta debe coincidir con `puede_subir_archivo()`; no exige que el pedido ya exista. */
export async function subirFotoPartida(pedidoId: string, partidaId: string, archivo: File) {
  return subir(`pedidos/${pedidoId}/partidas/${partidaId}`, await comprimirImagen(archivo))
}

/** Carpeta `catalogo/{uuid}/{uuid}.{ext}`: la única que acepta `puede_subir_archivo()` para el catálogo. */
export async function subirFotoCatalogo(fotoId: string, archivo: File) {
  return subir(`catalogo/${fotoId}`, await comprimirImagen(archivo))
}

// --- URLs firmadas -----------------------------------------------------------
/** URL privada, de 15 minutos salvo que se pida otra vigencia. Con `nombreDescarga`, el navegador la descarga con ese nombre. */
export async function crearUrlFirmada(
  ruta: string,
  nombreDescarga?: string,
  segundos = VIGENCIA_URL_SEGUNDOS,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(ruta, segundos, nombreDescarga ? { download: nombreDescarga } : undefined)
  if (error) throw error
  return data.signedUrl
}

const POR_LOTE = 100
type EnEspera = { ruta: string; resolver: (url: string) => void; rechazar: (error: unknown) => void }
let enEspera: EnEspera[] = []

/** Las miniaturas que aparecen juntas piden su URL en una sola consulta: un modelo puede tener 92 colores. */
export function crearUrlMiniatura(ruta: string): Promise<string> {
  return new Promise((resolver, rechazar) => {
    enEspera.push({ ruta, resolver, rechazar })
    if (enEspera.length > 1) return
    setTimeout(() => {
      const todas = enEspera
      enEspera = []
      for (let i = 0; i < todas.length; i += POR_LOTE) void firmarLote(todas.slice(i, i + POR_LOTE))
    }, 0)
  })
}

async function firmarLote(lote: EnEspera[]) {
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls([...new Set(lote.map((x) => x.ruta))], VIGENCIA_URL_SEGUNDOS)
    if (error) throw error
    const urls = new Map(data.map((d) => [d.path, d.signedUrl]))
    for (const { ruta, resolver, rechazar } of lote) {
      const url = urls.get(ruta)
      if (url) resolver(url)
      else rechazar(new ErrorUsuario('No se pudo cargar la imagen'))
    }
  } catch (error) {
    for (const x of lote) x.rechazar(error)
  }
}
