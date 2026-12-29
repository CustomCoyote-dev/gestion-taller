import { toast } from 'sonner'
import type { Documento, DocumentoCliente } from '@/pages/documentos/botones'
import {
  asuntoCliente,
  enlaceAppWhatsApp,
  enlaceCorreo,
  enlaceWhatsApp,
  mensajeCliente,
  telefonoWhatsApp,
} from '@/pages/documentos/mensaje-cliente'

const DURACION = 15_000

export function descargar({ archivo, nombre }: Documento) {
  const url = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  // Safari lee el archivo después del clic.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const esTactil = () => window.matchMedia('(pointer: coarse)').matches

/**
 * Solo celular o tableta. El menú del sistema es la única forma de mandar el PDF
 * ya adjunto: un enlace abre WhatsApp o el correo, pero no lleva archivos.
 */
export function puedeCompartirArchivo() {
  const muestra = new File([''], 'hoja.pdf', { type: 'application/pdf' })
  return esTactil() && !!navigator.canShare?.({ files: [muestra] })
}

export async function compartirArchivo(documento: DocumentoCliente, reintento = false): Promise<void> {
  try {
    await navigator.share({
      files: [new File([documento.archivo], documento.nombre, { type: 'application/pdf' })],
      title: asuntoCliente(documento.datos),
      text: mensajeCliente(documento.datos),
    })
  } catch (error) {
    const motivo = error instanceof DOMException ? error.name : ''
    // La persona cerró el menú sin enviar.
    if (motivo === 'AbortError') return
    // Si el PDF tardó, el navegador ya no asocia el menú con el toque: se pide otro.
    if (motivo === 'NotAllowedError' && !reintento) {
      toast.info('El PDF está listo para enviarse', {
        duration: Infinity,
        closeButton: true,
        action: { label: 'Compartir', onClick: () => void compartirArchivo(documento, true) },
      })
      return
    }
    descargar(documento)
    toast.info('No se pudo abrir el menú de compartir. El PDF se descargó')
  }
}

export function enviarPorWhatsApp(documento: DocumentoCliente) {
  const { telefono } = documento.datos.cliente
  const mensaje = mensajeCliente(documento.datos)
  const url = enlaceWhatsApp(telefono, mensaje)
  descargar(documento)

  const aviso = telefonoWhatsApp(telefono)
    ? 'El PDF se descargó. Adjúntalo en el chat de WhatsApp'
    : 'El PDF se descargó. El cliente no tiene teléfono: elige el contacto en WhatsApp y adjúntalo'
  const abrirEnlace = { label: 'Abrir WhatsApp', onClick: () => window.open(url, '_blank', 'noopener') }

  if (esTactil()) {
    // Abre la app sin pasar por la página de wa.me ni salir del pedido.
    window.location.href = enlaceAppWhatsApp(telefono, mensaje)
    // El navegador no avisa si la app no abrió: el botón queda como respaldo.
    toast.success(aviso, { duration: Infinity, closeButton: true, action: abrirEnlace })
    return
  }
  // Con 'noopener', window.open siempre devuelve null y no se sabría si se bloqueó.
  const ventana = window.open(url, '_blank')
  if (ventana) {
    ventana.opener = null
    toast.success(aviso, { duration: DURACION })
  } else {
    toast.info(aviso, { duration: Infinity, closeButton: true, action: abrirEnlace })
  }
}

/** Solo texto, sin archivo. */
export function abrirWhatsApp(telefono: string | null, mensaje: string) {
  const url = enlaceWhatsApp(telefono, mensaje)
  if (esTactil()) window.location.href = enlaceAppWhatsApp(telefono, mensaje)
  const ventana = esTactil() ? null : window.open(url, '_blank')
  if (ventana) {
    ventana.opener = null
    return
  }
  toast.info(telefonoWhatsApp(telefono) ? 'Si no se abrió WhatsApp, usa este botón' : 'El cliente no tiene teléfono: elige el contacto en WhatsApp', {
    duration: DURACION,
    closeButton: true,
    action: { label: 'Abrir WhatsApp', onClick: () => window.open(url, '_blank', 'noopener') },
  })
}

export function enviarPorCorreo(documento: DocumentoCliente) {
  const { datos } = documento
  const abrir = () => {
    window.location.href = enlaceCorreo(datos.cliente.correo, asuntoCliente(datos), mensajeCliente(datos))
  }
  descargar(documento)
  abrir()
  toast.success(
    datos.cliente.correo
      ? 'El PDF se descargó. Adjúntalo en el correo que se abrió'
      : 'El PDF se descargó. El cliente no tiene correo: escribe el destinatario y adjúntalo',
    esTactil()
      ? { duration: Infinity, closeButton: true, action: { label: 'Abrir correo', onClick: abrir } }
      : { duration: DURACION },
  )
}
