import { CloudOff, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Campana } from '@/components/campana'
import { MenuUsuario } from '@/components/menu-usuario'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { mensajeError } from '@/lib/errores'

/** Título y acción principal en el mismo renglón; solo se separan si de verdad no caben. */
export function EncabezadoPagina({ titulo, accion }: { titulo: string; accion?: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-2">
      <h1 className="min-w-0 text-xl font-semibold break-words lg:text-2xl">{titulo}</h1>
      <div className="flex shrink-0 items-center gap-1.5 empty:hidden">
        {accion}
        <Campana className="lg:hidden" />
        <MenuUsuario />
      </div>
    </div>
  )
}

export function ListaCargando() {
  return (
    <div role="status" aria-label="Cargando" className="space-y-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  )
}

export function ListaError({ error, reintentar }: { error: unknown; reintentar: () => void }) {
  return (
    <PantallaMensaje
      icono={CloudOff}
      titulo="No se pudo cargar la información"
      acciones={
        <Button variant="outline" className="h-12 px-6" onClick={reintentar}>
          <RefreshCw aria-hidden />
          Reintentar
        </Button>
      }
    >
      {mensajeError(error)}
    </PantallaMensaje>
  )
}
