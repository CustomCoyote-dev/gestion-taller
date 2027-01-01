import { ChevronRight, ExternalLink, FlaskConical, LogOut } from 'lucide-react'
import { Link } from 'react-router'
import { EncabezadoPagina } from '@/components/lista-admin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePerfil } from '@/contexts/auth-context'
import { useCerrarSesion } from '@/hooks/use-cerrar-sesion'
import { env } from '@/lib/env'
import { ETIQUETA_ROL } from '@/lib/etiquetas'
import { seccionesAjustes } from '@/lib/secciones'

export default function PaginaAjustes() {
  const perfil = usePerfil()
  const { cerrar, cerrando } = useCerrarSesion()
  return (
    <div className="space-y-4 lg:space-y-6">
      <EncabezadoPagina titulo="Ajustes" />
      <ul className="grid gap-3 sm:grid-cols-2">
        {seccionesAjustes(perfil.rol).map(({ ruta, etiqueta, icono: Icono }) => (
          <li key={ruta}>
            <Link
              to={ruta}
              className="flex min-h-20 items-center gap-4 rounded-xl border bg-card p-4 shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Icono className="size-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-lg font-medium">{etiqueta}</span>
              <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {perfil.rol === 'admin' && env.urlLaboratorio && (
        <Card role="region" aria-label="Laboratorio de pruebas" className="flex-row flex-wrap items-center justify-between gap-3 border-violet-300 p-4">
          <div className="flex min-w-0 flex-1 basis-60 items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-800">
              <FlaskConical className="size-6" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-medium">Laboratorio de pruebas</h2>
              <p className="text-sm text-muted-foreground">Una copia para practicar. Nada de lo que hagas ahí afecta los pedidos reales.</p>
            </div>
          </div>
          <Button asChild variant="outline" className="h-12">
            <a href={env.urlLaboratorio} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden />
              Abrir laboratorio
            </a>
          </Button>
        </Card>
      )}
      <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1">
          <p className="font-medium break-words">{perfil.nombre_completo}</p>
          <Badge variant="secondary">{ETIQUETA_ROL[perfil.rol]}</Badge>
        </div>
        <Button variant="outline" className="h-12" disabled={cerrando} onClick={cerrar}>
          <LogOut aria-hidden />
          Cerrar sesión
        </Button>
      </Card>
    </div>
  )
}
