import { useMutation } from '@tanstack/react-query'
import { ChevronDown, FileText, LoaderCircle, Mail, MessageCircle, Printer, Share2, type LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { DialogoWhatsApp } from '@/components/dialogo-whatsapp'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { esDireccionLocal, origenQr } from '@/lib/env'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import {
  compartirArchivo,
  descargar,
  enviarPorCorreo,
  enviarPorWhatsApp,
  puedeCompartirArchivo,
} from '@/pages/documentos/compartir'

/** Lo que entrega cada generador. */
export type Documento = {
  archivo: Blob
  nombre: string
  /** Imágenes que no se pudieron incluir. */
  imagenesFaltantes: number
}

/** Con lo necesario para mandarlo. El mensaje sale de los mismos datos que el PDF. */
export type DocumentoCliente = Documento & {
  asunto: string
  mensaje: string
  telefono: string | null
  correo: string | null
}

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
  /** Sin ella se abre la ventana para revisar el mensaje. */
  entregar?: (documento: DocumentoCliente) => unknown
}

const ACCIONES_CLIENTE: AccionCliente[] = [
  { texto: 'WhatsApp', icono: MessageCircle },
  { texto: 'Correo', icono: Mail, entregar: enviarPorCorreo },
  ...(puedeCompartirArchivo()
    ? [{ texto: 'Compartir PDF', icono: Share2, entregar: (d: DocumentoCliente) => compartirArchivo(d) }]
    : []),
  { texto: 'PDF Cliente', icono: FileText, entregar: descargar },
]

/** Lleva precios: solo para admin y tienda. */
export function MenuEnviarCliente({
  pedidoId,
  corto = false,
}: {
  pedidoId: string
  /** En celular solo dice "Enviar", para caber junto a otro botón. */
  corto?: boolean
}) {
  const [porEnviar, setPorEnviar] = useState<DocumentoCliente | null>(null)
  const crear = useMutation({
    networkMode: 'always',
    mutationFn: async (accion: AccionCliente) => ({
      documento: await (await cargar(import('@/pages/documentos/generar-cliente'))).generarHojaCliente(pedidoId),
      entregar: accion.entregar,
    }),
    onSuccess: ({ documento, entregar }) => {
      avisarImagenes(documento)
      if (!entregar) {
        setPorEnviar(documento)
        return
      }
      avisarQrLocal()
      // Sin esperar: el menú de compartir puede quedarse abierto.
      void entregar(documento)
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-11 bg-card" disabled={crear.isPending}>
            {crear.isPending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden />
                Generando…
              </>
            ) : (
              <>
                <span>
                  Enviar<span className={corto ? 'max-sm:sr-only' : undefined}> / Cliente</span>
                </span>
                <ChevronDown aria-hidden />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {ACCIONES_CLIENTE.map((accion) => {
            const Icono = accion.icono
            return (
              <DropdownMenuItem key={accion.texto} className="min-h-12 text-base" onSelect={() => crear.mutate(accion)}>
                <Icono aria-hidden />
                {accion.texto}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {porEnviar && <EnviarPorWhatsApp documento={porEnviar} onCerrar={() => setPorEnviar(null)} />}
    </>
  )
}

function EnviarPorWhatsApp({ documento, onCerrar }: { documento: DocumentoCliente; onCerrar: () => void }) {
  const descargado = useRef(false)
  /** Una sola vez, aunque primero se copie el mensaje y luego se abra WhatsApp. */
  const bajarPdf = () => {
    if (!descargado.current) descargar(documento)
    descargado.current = true
  }
  return (
    <DialogoWhatsApp
      mensaje={documento.mensaje}
      nota="El PDF se descarga al abrir WhatsApp o copiar el mensaje. Adjúntalo en el chat."
      onAbrir={(mensaje) => {
        bajarPdf()
        enviarPorWhatsApp(documento, mensaje)
        onCerrar()
      }}
      onCopiar={bajarPdf}
      onCerrar={onCerrar}
    />
  )
}

function avisarImagenes({ imagenesFaltantes }: Documento) {
  if (imagenesFaltantes > 0) {
    toast.warning('El PDF se generó, pero alguna imagen no se pudo cargar. Revísalo antes de usarlo')
  }
}

function avisarQrLocal() {
  if (!esDireccionLocal(origenQr())) return
  toast.info(
    `El QR de esta hoja apunta a ${origenQr()} y solo abre en este equipo. Cuando la app esté en Cloudflare Pages, configura VITE_APP_URL.`,
    { duration: 10_000 },
  )
}

export function BotonHojaProduccion({ pedidoId }: { pedidoId: string }) {
  return (
    <BotonDocumento
      icono={Printer}
      texto="Hoja PDF"
      generar={async () =>
        (await cargar(import('@/pages/documentos/generar-produccion'))).generarHojaProduccion(pedidoId)
      }
      alTerminar={avisarQrLocal}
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
    <Button variant="outline" className="h-11 bg-card" disabled={crear.isPending} onClick={() => crear.mutate()}>
      {crear.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Icono aria-hidden />}
      {crear.isPending ? 'Generando…' : texto}
    </Button>
  )
}
