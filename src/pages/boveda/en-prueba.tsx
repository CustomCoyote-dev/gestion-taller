import { Upload } from 'lucide-react'
import { BotonDescargar } from '@/components/boton-descargar'
import { enPruebaDe, imagenDe } from '@/components/galeria-disenos'
import { InsigniaUrgente } from '@/components/insignias-pedido'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePerfil } from '@/contexts/auth-context'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { nombreProduccion } from '@/lib/archivos'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { AccionesPrueba } from '@/pages/boveda/acciones-prueba'

/** Con su archivo ya arriba: se descarga, se prueba y se decide ahí mismo. */
export function EnPrueba({
  disenos,
  urgentes,
  esperados,
  onAbrir,
  onSubir,
}: {
  disenos: DisenoConDetalle[]
  /** Ids que llevan la insignia Urgente. */
  urgentes: ReadonlySet<string>
  /** Ids que detienen un pedido aprobado. */
  esperados: ReadonlySet<string>
  onAbrir: (id: string) => void
  onSubir: (id: string) => void
}) {
  const { rol } = usePerfil()
  const { mostrados, boton } = useMostrarMas(disenos)
  return (
    <div className="space-y-3">
      <ul className="grid gap-3 lg:grid-cols-2">
        {mostrados.map((d) => {
          const v = d.versiones_diseno.find((x) => x.es_vigente)
          return (
            <li key={d.id} className="min-w-0">
              <Card className="h-full gap-3 p-3">
                <button
                  type="button"
                  className="flex min-w-0 items-center gap-3 rounded-md text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  onClick={() => onAbrir(d.id)}
                >
                  <Miniatura ruta={imagenDe(d)} alt="" className="size-20 shrink-0" />
                  <span className="min-w-0 space-y-1">
                    <span className="block font-semibold break-words">{d.nombre_diseno}</span>
                    <span className="block text-sm text-muted-foreground">
                      {ETIQUETA_SERVICIO[d.tipo_servicio]}
                      {v && ` · v${v.numero_version}`}
                    </span>
                    {esperados.has(d.id) && <span className="block text-sm text-amber-900">Lo espera un pedido</span>}
                    {urgentes.has(d.id) && <InsigniaUrgente pedido={{ prioridad: 'urgente' }} />}
                  </span>
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <AccionesPrueba {...enPruebaDe(d)} />
                  {v?.archivo_produccion_path && rol !== 'tienda' && (
                    <BotonDescargar
                      ruta={v.archivo_produccion_path}
                      nombre={nombreProduccion(d.nombre_diseno, { ...v, archivo_produccion_path: v.archivo_produccion_path })}
                    >
                      Descargar
                    </BotonDescargar>
                  )}
                  {rol !== 'tienda' && (
                    <Button variant="ghost" className="h-11" aria-label={`Subir corrección de ${d.nombre_diseno}`} onClick={() => onSubir(d.id)}>
                      <Upload aria-hidden />
                      Subir corrección
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
      {boton}
    </div>
  )
}
