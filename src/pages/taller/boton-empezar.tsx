import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useEmpezar } from '@/hooks/use-taller'
import { cn } from '@/lib/utils'

/** Un toque: el trabajo queda en proceso, quien lo toca queda anotado y tienda ya no puede editar el pedido. */
export function BotonEmpezar({
  partidaId,
  producto,
  pausado,
  className,
  onEmpezado,
}: {
  partidaId: string
  /** Para el lector de pantalla, cuando hay varios en la lista. */
  producto: string
  pausado: boolean
  className?: string
  onEmpezado: () => void
}) {
  const empezar = useEmpezar(partidaId)
  const texto = pausado ? 'Continuar' : 'Empezar'
  return (
    <Button
      className={cn('h-14 w-full text-lg', className)}
      aria-label={`${texto}: ${producto}`}
      disabled={empezar.isPending}
      onClick={() => empezar.mutate(undefined, { onSuccess: onEmpezado })}
    >
      <Play aria-hidden />
      {empezar.isPending ? 'Empezando…' : texto}
    </Button>
  )
}
