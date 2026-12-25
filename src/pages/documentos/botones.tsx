import { useMutation } from '@tanstack/react-query'
import { ChevronDown, FileText, LoaderCircle, Mail, MessageCircle, Printer, Share2, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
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
}

const ACCIONES_CLIENTE: AccionCliente[] = [
  { texto: 'WhatsApp', icono: MessageCircle, entregar: enviarPorWhatsApp },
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
  const crear = useMutation({
    networkMode: 'always',
    mutationFn: async (accion: AccionCliente) => ({
      documento: await (await cargar(import('@/pages/documentos/generar-cliente'))).generarHojaCliente(pedidoId),
      entregar: accion.entregar,
    }),
    onSuccess: ({ documento, entregar }) => {
      avisarImagenes(documento)
      // Sin esperar: el menú de compartir puede quedarse abierto.
      void entregar(documento)
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
  return (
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
      texto="Hoja PDF"
      generar={async () =>
        (await cargar(import('@/pages/documentos/generar-produccion'))).generarHojaProduccion(pedidoId)
      }
      alTerminar={() => {
        if (esDireccionLocal(origenQr())) {
          toast.info(
            `El QR de esta hoja apunta a ${origenQr()} y solo abre en este equipo. Cuando la app esté en Vercel, configura VITE_APP_URL.`,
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
    <Button variant="outline" className="h-11 bg-card" disabled={crear.isPending} onClick={() => crear.mutate()}>
      {crear.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Icono aria-hidden />}
      {crear.isPending ? 'Generando…' : texto}
    </Button>
  )
}
