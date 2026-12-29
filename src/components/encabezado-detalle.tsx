import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Campana } from '@/components/campana'
import { Button } from '@/components/ui/button'

/** Una sola fila: regresar, título con sus insignias y, a la derecha, el menú. */
export function EncabezadoDetalle({
  volverA,
  textoVolver,
  titulo,
  insignias,
  accion,
}: {
  volverA: string
  /** Lo lee el lector de pantalla: "Volver a pedidos". */
  textoVolver: string
  titulo: string
  insignias?: ReactNode
  accion?: ReactNode
}) {
  return (
    <header className="flex items-center gap-1">
      <Button asChild variant="ghost" className="-ml-3 size-12 shrink-0">
        <Link to={volverA} aria-label={textoVolver} title={textoVolver}>
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
      </Button>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <h1 className="min-w-0 text-xl font-semibold break-words lg:text-2xl">{titulo}</h1>
        {insignias}
      </div>
      <Campana className="lg:hidden" />
      {accion}
    </header>
  )
}
