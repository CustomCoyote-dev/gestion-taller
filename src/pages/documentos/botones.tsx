import { useMutation } from '@tanstack/react-query'
import { FileText, LoaderCircle, Printer, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { env } from '@/lib/env'
import { ErrorUsuario, mensajeError } from '@/lib/errores'

/** Lo que entrega cada generador. */
export type Documento = {
  archivo: Blob
  nombre: string
  /** Imágenes que no se pudieron incluir. */
  imagenesFaltantes: number
}

function descargar({ archivo, nombre }: Documento) {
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

/** La librería de PDF se descarga hasta que alguien genera un documento. */
async function cargar<T>(modulo: Promise<T>): Promise<T> {
  try {
    return await modulo
  } catch {
    throw new ErrorUsuario('No se pudo cargar el generador de PDF. Revisa tu conexión y recarga la página')
  }
}

export function BotonPdfCliente({ pedidoId }: { pedidoId: string }) {
  return (
    <BotonDocumento
      icono={FileText}
      texto="Descargar PDF Cliente"
      generar={async () => (await cargar(import('@/pages/documentos/generar-cliente'))).generarHojaCliente(pedidoId)}
    />
  )
}

export function BotonHojaProduccion({ pedidoId }: { pedidoId: string }) {
  return (
    <BotonDocumento
      icono={Printer}
      texto="Descargar Hoja de Producción"
      generar={async () =>
        (await cargar(import('@/pages/documentos/generar-produccion'))).generarHojaProduccion(pedidoId)
      }
      alTerminar={() => {
        if (!env.appUrl && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
          toast.info(
            `El QR de esta hoja apunta a ${window.location.origin} y solo abre en este equipo. Cuando la app esté en Vercel, configura VITE_APP_URL.`,
            { duration: 10_000 },
          )
        }
      }}
    />
  )
}

function BotonDocumento({
  icono: Icono,
  texto,
  generar,
  alTerminar,
}: {
  icono: LucideIcon
  texto: string
  generar: () => Promise<Documento>
  alTerminar?: () => void
}) {
  const crear = useMutation({
    networkMode: 'always',
    mutationFn: generar,
    onSuccess: (documento) => {
      descargar(documento)
      if (documento.imagenesFaltantes > 0) {
        toast.warning('El PDF se generó, pero alguna imagen no se pudo cargar. Revísalo antes de usarlo')
      }
      alTerminar?.()
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
  return (
    <Button variant="outline" className="h-11" disabled={crear.isPending} onClick={() => crear.mutate()}>
      {crear.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Icono aria-hidden />}
      {crear.isPending ? 'Generando PDF…' : texto}
    </Button>
  )
}
