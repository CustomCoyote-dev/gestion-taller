import { Check } from 'lucide-react'
import { useState } from 'react'
import { InsigniaUrgente } from '@/components/insignias-pedido'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { Input } from '@/components/ui/input'
import { clienteEnLinea } from '@/lib/clientes'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { faseArchivo, type DisenoEnPrueba } from '@/lib/ponchado'
import { sinAcentos } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Con más de estos, conviene buscar por nombre. */
const MUCHOS = 8

/** La imagen que mejor lo identifica: cómo queda, o lo que mandó el cliente. */
export function imagenDe(d: DisenoConDetalle): string | null {
  return d.versiones_diseno.find((v) => v.es_vigente)?.vista_previa_path ?? d.imagen_referencia_path
}

/** Mientras no esté `listo`, el pedido que lo use no pasa al taller. */
export const faseDe = (d: DisenoConDetalle) => faseArchivo(d.versiones_diseno.find((v) => v.es_vigente))

export const enPruebaDe = (d: DisenoConDetalle): DisenoEnPrueba => ({
  nombre: d.nombre_diseno,
  servicio: d.tipo_servicio,
  versionId: d.versiones_diseno.find((v) => v.es_vigente)?.id ?? null,
  fase: faseDe(d),
})

/** Los diseños de un cliente, para reconocerlos por su imagen. */
export function GaleriaDisenos({
  disenos,
  elegido,
  buscador = true,
  deshabilitada = false,
  conCliente = false,
  conServicio = false,
  urgentes,
  onElegir,
}: {
  disenos: DisenoConDetalle[]
  /** Id marcado. Sin definir: tocar uno lo abre, no lo selecciona. */
  elegido?: string
  buscador?: boolean
  deshabilitada?: boolean
  /** Cuando se mezclan diseños de varios. */
  conCliente?: boolean
  /** Bordado o láser: dice qué archivo hay que hacer. */
  conServicio?: boolean
  /** Ids que llevan la insignia Urgente. */
  urgentes?: ReadonlySet<string>
  onElegir: (id: string) => void
}) {
  const [busqueda, setBusqueda] = useState('')
  const visibles = disenos.filter((d) => sinAcentos([d.nombre_diseno, ...d.tags].join(' ')).includes(sinAcentos(busqueda.trim())))
  const { mostrados, boton } = useMostrarMas(visibles)

  return (
    <div className="space-y-3">
      {buscador && disenos.length > MUCHOS && (
        <Input
          type="search"
          aria-label="Buscar diseño por nombre o tag"
          placeholder="Buscar por nombre o tag"
          className="h-11"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          // Dentro de un formulario, Enter lo enviaría.
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        />
      )}
      {visibles.length === 0 && <p className="text-sm text-muted-foreground">Ningún diseño coincide.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {mostrados.map((d) => {
          const activo = d.id === elegido
          return (
            <li key={d.id} className="min-w-0">
              <button
                type="button"
                disabled={deshabilitada}
                aria-pressed={elegido === undefined ? undefined : activo}
                className={cn(
                  'relative flex size-full flex-col gap-2 rounded-lg border bg-card p-2 text-left text-sm font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  activo && 'border-primary ring-1 ring-primary',
                )}
                onClick={() => onElegir(d.id)}
              >
                <Miniatura ruta={imagenDe(d)} alt="" className="aspect-square w-full border-0" />
                <span className="min-w-0 break-words">
                  {d.nombre_diseno}
                  {conCliente && <span className="block font-normal text-muted-foreground">{clienteEnLinea(d.clientes)}</span>}
                  {conServicio && (
                    <span className="block font-normal text-muted-foreground">{ETIQUETA_SERVICIO[d.tipo_servicio]}</span>
                  )}
                </span>
                {urgentes?.has(d.id) && <InsigniaUrgente pedido={{ prioridad: 'urgente' }} />}
                {activo && (
                  <span className="absolute top-3 right-3 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-4" aria-hidden />
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {boton}
    </div>
  )
}
