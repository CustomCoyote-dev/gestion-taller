import { toast } from 'sonner'
import type { Documento, DocumentoCliente } from '@/pages/documentos/botones'
import { asuntoCliente, enlaceCorreo, enlaceWhatsApp, mensajeCliente, telefonoWhatsApp } from '@/pages/documentos/mensaje-cliente'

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

export function enviarPorWhatsApp(documento: DocumentoCliente) {
  return enviar(documento, () => porWhatsAppWeb(documento))
}

export function enviarPorCorreo(documento: DocumentoCliente) {
  return enviar(documento, () => porMailto(documento))
}

/**
 * En celular o tableta, el menú del sistema adjunta el PDF. Chrome y Safari de
 * escritorio también saben compartir archivos, pero ahí conviene abrir directo
 * el chat o el correo del cliente.
 */
async function enviar(documento: DocumentoCliente, sinAdjuntar: () => void, reintento = false): Promise<void> {
  const archivo = new File([documento.archivo], documento.nombre, { type: 'application/pdf' })
  const tactil = window.matchMedia('(pointer: coarse)').matches
  if (!tactil || !navigator.canShare?.({ files: [archivo] })) return sinAdjuntar()

  try {
    await navigator.share({
      files: [archivo],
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
        action: { label: 'Compartir', onClick: () => void enviar(documento, sinAdjuntar, true) },
      })
      return
    }
    sinAdjuntar()
  }
}

function porWhatsAppWeb(documento: DocumentoCliente) {
  const { telefono } = documento.datos.cliente
  const url = enlaceWhatsApp(telefono, mensajeCliente(documento.datos))
  descargar(documento)

  const aviso = telefonoWhatsApp(telefono)
    ? 'El PDF se descargó. Adjúntalo en el chat de WhatsApp'
    : 'El PDF se descargó. El cliente no tiene teléfono: elige el contacto en WhatsApp y adjúntalo'
  // Con 'noopener', window.open siempre devuelve null y no se sabría si se bloqueó.
  const ventana = window.open(url, '_blank')
  if (ventana) {
    ventana.opener = null
    toast.success(aviso, { duration: DURACION })
  } else {
    toast.info(aviso, {
      duration: Infinity,
      closeButton: true,
      action: { label: 'Abrir WhatsApp', onClick: () => window.open(url, '_blank', 'noopener') },
    })
  }
}

function porMailto(documento: DocumentoCliente) {
  const { datos } = documento
  descargar(documento)
  window.location.href = enlaceCorreo(datos.cliente.correo, asuntoCliente(datos), mensajeCliente(datos))
  toast.success(
    datos.cliente.correo
      ? 'El PDF se descargó. Adjúntalo en el correo que se abrió'
      : 'El PDF se descargó. El cliente no tiene correo: escribe el destinatario y adjúntalo',
    { duration: DURACION },
  )
}
