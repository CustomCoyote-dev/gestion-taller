import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { DibujoProducto, tieneDiagrama, type UbicacionDibujada } from '@/components/diagrama-producto'

export type DiagramaPdf = { src: string; proporcion: number }

/** Suficiente para imprimirlo nítido al tamaño que ocupa en la hoja. */
const ESCALA = 3

/**
 * El mismo dibujo que se ve en pantalla, como PNG. `null` si el producto no
 * tiene dibujo o no hay nada que señalar.
 */
export async function pngDiagrama(tipo: string, ubicaciones: UbicacionDibujada[]): Promise<DiagramaPdf | null> {
  if (!tieneDiagrama(tipo) || ubicaciones.length === 0) return null
  const contenedor = document.createElement('div')
  const raiz = createRoot(contenedor)
  try {
    flushSync(() => raiz.render(<DibujoProducto tipo={tipo} ubicaciones={ubicaciones} />))
    const svg = contenedor.querySelector('svg')
    if (!svg) throw new Error('Sin dibujo')
    const { width, height } = svg.viewBox.baseVal
    // Firefox no dibuja en el lienzo un SVG sin medidas propias.
    svg.setAttribute('width', String(width * ESCALA))
    svg.setAttribute('height', String(height * ESCALA))
    const imagen = new Image()
    imagen.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
    await imagen.decode()
    const lienzo = document.createElement('canvas')
    lienzo.width = width * ESCALA
    lienzo.height = height * ESCALA
    const contexto = lienzo.getContext('2d')
    if (!contexto) throw new Error('Sin canvas')
    contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
    return { src: lienzo.toDataURL('image/png'), proporcion: height / width }
  } finally {
    raiz.unmount()
  }
}
