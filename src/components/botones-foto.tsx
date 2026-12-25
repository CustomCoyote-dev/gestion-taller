import { Camera, Images, type LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { ACEPTA, validarArchivo } from '@/lib/archivos'

/** "Tomar foto" abre la cámara del celular; "Galería" elige un archivo. `children` va entre los dos. */
export function BotonesFoto({ onElegir, children }: { onElegir: (foto: File) => void; children?: ReactNode }) {
  const { rol } = usePerfil()
  const [error, setError] = useState<string | null>(null)

  function elegir(foto: File) {
    const motivo = validarArchivo(foto, rol, 'foto')
    setError(motivo)
    if (!motivo) onElegir(foto)
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 min-[340px]:auto-cols-fr min-[340px]:grid-flow-col sm:max-w-md">
        <BotonArchivo icono={Camera} texto="Tomar foto" camara onElegir={elegir} />
        {children}
        <BotonArchivo icono={Images} texto="Galería" onElegir={elegir} />
      </div>
      <MensajeError mensaje={error} />
    </div>
  )
}

export const ESTILO_BOTON_FOTO = 'h-auto min-h-16 flex-col gap-1.5 px-2 py-2 [&_svg]:size-6'

function BotonArchivo({
  icono: Icono,
  texto,
  camara = false,
  onElegir,
}: {
  icono: LucideIcon
  texto: string
  camara?: boolean
  onElegir: (foto: File) => void
}) {
  const campo = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button type="button" variant="secondary" className={ESTILO_BOTON_FOTO} onClick={() => campo.current?.click()}>
        <Icono aria-hidden />
        {texto}
      </Button>
      <input
        ref={campo}
        type="file"
        hidden
        aria-label={texto}
        accept={ACEPTA.foto}
        capture={camara ? 'environment' : undefined}
        onChange={(e) => {
          const foto = e.target.files?.[0]
          // Vacío, para poder elegir otra vez el mismo archivo.
          e.target.value = ''
          if (foto) onElegir(foto)
        }}
      />
    </>
  )
}
