import { CloudOff, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { mensajeError } from '@/lib/errores'

export function EncabezadoPagina({ titulo, descripcion, accion }: { titulo: string; descripcion: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{titulo}</h1>
        <p className="text-muted-foreground">{descripcion}</p>
      </div>
      {accion}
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
        <Button className="h-12 px-6" onClick={reintentar}>
          <RefreshCw aria-hidden />
          Reintentar
        </Button>
      }
    >
      {mensajeError(error)}
    </PantallaMensaje>
  )
}
