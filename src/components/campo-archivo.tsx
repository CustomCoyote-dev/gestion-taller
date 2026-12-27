import { File as IconoArchivo, FolderOpen, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Campo } from '@/components/campo'
import { FotoLocal } from '@/components/foto-local'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { ACEPTA, esImagen, validarArchivo, type UsoArchivo } from '@/lib/archivos'

/** Selector que valida extensión, tamaño y rol antes de entregar el archivo. */
export function CampoArchivo({
  etiqueta,
  ayuda,
  uso,
  requerido = false,
  archivo,
  onElegir,
}: {
  etiqueta: string
  ayuda?: string
  uso: UsoArchivo
  requerido?: boolean
  archivo: File | null
  /** Recibe `null` cuando se quita el archivo o no es válido. */
  onElegir: (archivo: File | null) => void
}) {
  const { rol } = usePerfil()
  const campo = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const abrir = () => campo.current?.click()

  return (
    <div className="space-y-2">
      <Campo etiqueta={etiqueta} ayuda={ayuda}>
        {(a) => (
          <div className="relative">
            {/* Oculto: cada navegador escribe junto a él su propio texto, y en celular se encimaba con el nombre. */}
            <input
              {...a}
              ref={campo}
              type="file"
              tabIndex={-1}
              accept={ACEPTA[uso]}
              required={requerido && !archivo}
              aria-invalid={error !== null}
              className="sr-only bottom-0 left-4"
              onChange={(e) => {
                const elegido = e.target.files?.[0]
                // Vacío, para poder elegir otra vez el mismo archivo.
                e.target.value = ''
                if (!elegido) return
                const motivo = validarArchivo(elegido, rol, uso)
                setError(motivo)
                onElegir(motivo ? null : elegido)
              }}
            />
            {archivo ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border bg-card p-2">
                {esImagen(archivo.name) ? (
                  <FotoLocal foto={archivo} className="size-12 shrink-0" />
                ) : (
                  <IconoArchivo className="mx-1 size-6 shrink-0 text-primary" aria-hidden />
                )}
                {/* Con poco ancho, los botones bajan a su propio renglón: el nombre se lee completo. */}
                <span className="min-w-0 flex-1 basis-40 text-sm font-medium break-words">{archivo.name}</span>
                <Button type="button" variant="outline" className="ml-auto h-11 px-3" aria-label={`Cambiar ${etiqueta}`} onClick={abrir}>
                  Cambiar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="size-11"
                  aria-label={`Quitar ${archivo.name}`}
                  onClick={() => {
                    setError(null)
                    onElegir(null)
                  }}
                >
                  <X aria-hidden />
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-12 w-full justify-start sm:w-auto"
                aria-label={`Seleccionar archivo: ${etiqueta}`}
                onClick={abrir}
              >
                <FolderOpen aria-hidden />
                Seleccionar archivo
              </Button>
            )}
          </div>
        )}
      </Campo>
      <MensajeError mensaje={error} />
    </div>
  )
}
