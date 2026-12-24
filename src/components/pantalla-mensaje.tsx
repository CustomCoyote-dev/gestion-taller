import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Mensaje centrado: accesos restringidos, estados vacíos, errores y avisos. */
export function PantallaMensaje({
  icono: Icono,
  titulo,
  children,
  acciones,
  completa = false,
}: {
  icono: LucideIcon
  titulo: string
  children?: ReactNode
  acciones?: ReactNode
  /** Ocupa toda la ventana (cuando se muestra fuera del layout). */
  completa?: boolean
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4 px-4 py-12 text-center',
        completa ? 'min-h-dvh' : 'min-h-80',
      )}
    >
      <span className="rounded-full bg-secondary p-4 text-secondary-foreground">
        <Icono className="size-8" aria-hidden />
      </span>
      <div className="max-w-md space-y-2">
        <h1 className="text-xl font-semibold">{titulo}</h1>
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
      {acciones && <div className="flex flex-wrap justify-center gap-3">{acciones}</div>}
    </div>
  )
}

export function PantallaCargando() {
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <img src="/icono.svg" alt="" className="size-16 animate-pulse rounded-2xl" />
      <p className="text-muted-foreground">Cargando…</p>
    </div>
  )
}
