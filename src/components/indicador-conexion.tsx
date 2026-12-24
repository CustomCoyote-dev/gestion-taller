import { Wifi, WifiOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useEnLinea } from '@/hooks/use-en-linea'
import { cn } from '@/lib/utils'

/** Estado de conexión del dispositivo. Reutilizable en cualquier encabezado. */
export function IndicadorConexion({ className, compacto = false }: { className?: string; compacto?: boolean }) {
  const enLinea = useEnLinea()
  const texto = enLinea ? 'En línea' : 'Sin conexión'
  const Icono = enLinea ? Wifi : WifiOff

  return (
    <Badge
      role="status"
      variant="outline"
      title={compacto ? texto : undefined}
      className={cn(
        'gap-1.5 px-2.5 py-1',
        enLinea
          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
          : 'border-red-300 bg-red-50 text-red-800',
        className,
      )}
    >
      <Icono aria-hidden />
      <span className={compacto ? 'sr-only' : undefined}>{texto}</span>
    </Badge>
  )
}
