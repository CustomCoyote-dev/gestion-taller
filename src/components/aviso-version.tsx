import { RefreshCw } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { actualizar, hayCapturaPendiente, hayVersionNueva, suscribirVersion } from '@/lib/actualizacion'

/** Franja que aparece al publicarse una versión nueva. No bloquea ni recarga sola. */
export function AvisoVersion() {
  const hay = useSyncExternalStore(suscribirVersion, hayVersionNueva)
  const [actualizando, setActualizando] = useState(false)

  function alTocar() {
    if (hayCapturaPendiente()) {
      toast.warning('Termina o descarta el pedido que estás capturando y luego actualiza')
      return
    }
    setActualizando(true)
    actualizar()
  }

  return (
    <div role="status">
      {hay && (
        <div className="flex items-center gap-3 border-b border-sky-300 bg-sky-50 px-4 py-2 text-sky-900">
          <p className="min-w-0 flex-1 text-sm font-medium">Hay una versión nueva</p>
          <Button className="h-11" disabled={actualizando} onClick={alTocar}>
            <RefreshCw aria-hidden className={actualizando ? 'animate-spin' : undefined} />
            {actualizando ? 'Actualizando…' : 'Actualizar'}
          </Button>
        </div>
      )}
    </div>
  )
}
