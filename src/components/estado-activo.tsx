import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export function EstadoActivo({ activo, textos }: { activo: boolean; textos: [si: string, no: string] }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        activo ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-slate-100 text-slate-700',
      )}
    >
      {activo ? textos[0] : textos[1]}
    </Badge>
  )
}
