import { useState } from 'react'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { Input } from '@/components/ui/input'
import { usePerfil } from '@/contexts/auth-context'
import { ACEPTA, validarArchivo, type UsoArchivo } from '@/lib/archivos'

/** Selector que valida extensión, tamaño y rol antes de entregar el archivo. */
export function CampoArchivo({
  etiqueta,
  ayuda,
  uso,
  requerido = false,
  onElegir,
}: {
  etiqueta: string
  ayuda?: string
  uso: UsoArchivo
  requerido?: boolean
  /** Recibe `null` cuando se quita el archivo o no es válido. */
  onElegir: (archivo: File | null) => void
}) {
  const { rol } = usePerfil()
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="space-y-2">
      <Campo etiqueta={etiqueta} ayuda={ayuda}>
        {(a) => (
          <Input
            {...a}
            type="file"
            accept={ACEPTA[uso]}
            required={requerido}
            aria-invalid={error !== null}
            className="h-11 cursor-pointer py-2"
            onChange={(e) => {
              const archivo = e.target.files?.[0] ?? null
              const motivo = archivo && validarArchivo(archivo, rol, uso)
              setError(motivo)
              if (motivo) e.target.value = ''
              onElegir(motivo ? null : archivo)
            }}
          />
        )}
      </Campo>
      <MensajeError mensaje={error} />
    </div>
  )
}
