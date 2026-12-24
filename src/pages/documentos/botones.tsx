import { useMutation } from '@tanstack/react-query'
import { FileText, LoaderCircle, Mail, MessageCircle, Printer, Share2, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { env } from '@/lib/env'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import {
  compartirArchivo,
  descargar,
  enviarPorCorreo,
  enviarPorWhatsApp,
  puedeCompartirArchivo,
} from '@/pages/documentos/compartir'
import type { DatosCliente } from '@/pages/documentos/datos'

/** Lo que entrega cada generador. */
export type Documento = {
  archivo: Blob
  nombre: string
  /** Imágenes que no se pudieron incluir. */
  imagenesFaltantes: number
}

/** Con los datos del PDF, para que el mensaje al cliente diga lo mismo. */
export type DocumentoCliente = Documento & { datos: DatosCliente }

/** La librería de PDF se descarga hasta que alguien genera un documento. */
async function cargar<T>(modulo: Promise<T>): Promise<T> {
  try {
    return await modulo
  } catch {
    throw new ErrorUsuario('No se pudo cargar el generador de PDF. Revisa tu conexión y recarga la página')
  }
}

type AccionCliente = {
  texto: string
  icono: LucideIcon
  entregar: (documento: DocumentoCliente) => unknown
  /** En celular ocupa todo el renglón. */
  ancho?: boolean
}

const ACCIONES_CLIENTE: AccionCliente[] = [
  { texto: 'WhatsApp', icono: MessageCircle, entregar: enviarPorWhatsApp },
  { texto: 'Correo', icono: Mail, entregar: enviarPorCorreo },
  ...(puedeCompartirArchivo()
    ? [{ texto: 'Compartir con PDF adjunto', icono: Share2, entregar: (d: DocumentoCliente) => compartirArchivo(d), ancho: true }]
    : []),
  { texto: 'Descargar PDF Cliente', icono: FileText, entregar: descargar, ancho: true },
]

/** Lleva precios: solo para admin y tienda. */
export function AccionesHojaCliente({ pedidoId }: { pedidoId: string }) {
  const crear = useMutation({
    networkMode: 'always',
    mutationFn: async (_accion: AccionCliente) =>
      (await cargar(import('@/pages/documentos/generar-cliente'))).generarHojaCliente(pedidoId),
    onSuccess: (documento, { entregar }) => {
      avisarImagenes(documento)
      // Sin esperar: el menú de compartir puede quedarse abierto.
      void entregar(documento)
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
  return (
    <div role="group" aria-label="Hoja del cliente" className="w-full space-y-2 rounded-md border p-3 sm:w-auto">
      <p className="text-sm font-medium">Enviar hoja al cliente</p>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {ACCIONES_CLIENTE.map((accion) => {
          const enCurso = crear.isPending && crear.variables === accion
          const Icono = accion.icono
          return (
            <Button
              key={accion.texto}
              variant="outline"
              className={accion.ancho ? 'col-span-2 h-12' : 'h-12'}
              disabled={crear.isPending}
              onClick={() => crear.mutate(accion)}
            >
              {enCurso ? <LoaderCircle className="animate-spin" aria-hidden /> : <Icono aria-hidden />}
              {enCurso ? 'Generando PDF…' : accion.texto}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

function avisarImagenes({ imagenesFaltantes }: Documento) {
  if (imagenesFaltantes > 0) {
    toast.warning('El PDF se generó, pero alguna imagen no se pudo cargar. Revísalo antes de usarlo')
  }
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
      avisarImagenes(documento)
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
