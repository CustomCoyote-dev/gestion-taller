import { crearUrlFirmada, esImagen, extensionDe } from '@/lib/archivos'
import { TALLER } from '@/lib/taller-info'
import { pngDiagrama } from '@/pages/documentos/diagrama'

/** Imagen lista para el PDF, o el texto que ocupa su lugar. */
export type ImagenPdf = { src: string } | { falta: string }

const LADO_MAXIMO = 900

/** El PDF solo admite JPEG y PNG; las fotos se guardan en WebP y hay logos en SVG. */
async function aJpeg(url: string): Promise<string> {
  const respuesta = await fetch(url)
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)
  const local = URL.createObjectURL(await respuesta.blob())
  try {
    const imagen = new Image()
    imagen.src = local
    await imagen.decode()
    // Un SVG sin medidas propias puede reportar cero.
    const ancho = imagen.naturalWidth || LADO_MAXIMO
    const alto = imagen.naturalHeight || LADO_MAXIMO
    // Un SVG se puede ampliar sin perder calidad; una foto no.
    const maxima = LADO_MAXIMO / Math.max(ancho, alto)
    const escala = extensionDe(new URL(url).pathname) === 'svg' ? maxima : Math.min(1, maxima)
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.max(1, Math.round(ancho * escala))
    lienzo.height = Math.max(1, Math.round(alto * escala))
    const contexto = lienzo.getContext('2d')
    if (!contexto) throw new Error('Sin canvas')
    contexto.fillStyle = '#ffffff'
    contexto.fillRect(0, 0, lienzo.width, lienzo.height)
    contexto.imageSmoothingQuality = 'high'
    contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
    return lienzo.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(local)
  }
}

/** Carga imágenes privadas para un documento y cuenta las que no se pudieron incluir. */
export function crearCargador() {
  const pedidas = new Map<string, Promise<ImagenPdf>>()
  let faltantes = 0

  async function cargar(ruta: string): Promise<ImagenPdf> {
    try {
      return { src: await aJpeg(await crearUrlFirmada(ruta)) }
    } catch {
      faltantes++
      return { falta: 'No se pudo cargar la imagen' }
    }
  }

  return {
    /** El mismo logo suele repetirse en varias partidas: se descarga una vez. */
    imagen(ruta: string | null | undefined): Promise<ImagenPdf> {
      if (!ruta) return Promise.resolve({ falta: 'Sin imagen' })
      if (!esImagen(ruta)) return Promise.resolve({ falta: `Archivo ${extensionDe(ruta).toUpperCase()}: verlo en la app` })
      let imagen = pedidas.get(ruta)
      if (!imagen) pedidas.set(ruta, (imagen = cargar(ruta)))
      return imagen
    },
    /** Sin él, la hoja sigue diciendo cada ubicación con texto. Se avisa como cualquier imagen que falta. */
    diagrama: (...datos: Parameters<typeof pngDiagrama>) =>
      pngDiagrama(...datos).catch(() => {
        faltantes++
        return null
      }),
    /** Sin logo el documento sigue siendo válido: solo lleva el nombre del taller. */
    logo: () => aJpeg(new URL(TALLER.logo, window.location.origin).href).catch(() => null),
    faltantes: () => faltantes,
  }
}
