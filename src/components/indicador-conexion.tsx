import { Wifi, WifiOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useEnLinea } from '@/hooks/use-en-linea'
import { cn } from '@/lib/utils'

/** Avisa solo cuando no hay conexión. Con `completo` también dice "En línea". */
export function IndicadorConexion({ compacto = false, completo = false }: { compacto?: boolean; completo?: boolean }) {
  const enLinea = useEnLinea()
  const texto = enLinea ? 'En línea' : 'Sin conexión'
  const Icono = enLinea ? Wifi : WifiOff

  // El contenedor siempre existe: así el lector de pantalla anuncia el cambio.
  return (
    <span role="status" className="empty:hidden">
      {(!enLinea || completo) && (
        <Badge
          variant={enLinea ? 'outline' : 'destructive'}
          title={compacto ? texto : undefined}
          className={cn('gap-1.5 px-2.5 py-1', enLinea && 'border-emerald-300 bg-emerald-50 text-emerald-800')}
        >
          <Icono aria-hidden />
          <span className={compacto ? 'sr-only' : undefined}>{texto}</span>
        </Badge>
      )}
    </span>
  )
}

/** Franja del celular: solo existe mientras no hay internet. En escritorio avisa la barra lateral. */
export function FranjaSinConexion() {
  const enLinea = useEnLinea()
  return (
    <div role="status" className="lg:hidden">
      {!enLinea && (
        <p className="flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-sm font-medium text-white">
          <WifiOff className="size-4" aria-hidden />
          Sin conexión
        </p>
      )}
    </div>
  )
}
