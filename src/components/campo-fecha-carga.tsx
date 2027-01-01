import { Campo } from '@/components/campo'
import { Input } from '@/components/ui/input'
import { useCargaPorDia } from '@/hooks/use-carga'
import { nombreDia, sumarDias } from '@/lib/agenda'
import { diaCorto, SIN_CARGA, textoCarga } from '@/lib/carga'
import { hoy } from '@/lib/pedidos'
import { cn } from '@/lib/utils'

/** Una semana y el mismo día de la siguiente: caben en dos renglones del celular. */
const DIAS = 8

/** Fecha de entrega y, debajo, cuánto tiene el taller los próximos días. Tocar un día lo elige. */
export function CampoFechaCarga({
  valor,
  onCambiar,
  ayuda,
  autoFocus,
}: {
  /** `AAAA-MM-DD`, o vacío. */
  valor: string
  onCambiar: (dia: string) => void
  ayuda?: string
  autoFocus?: boolean
}) {
  const { carga, isError } = useCargaPorDia()
  const dias = Array.from({ length: DIAS }, (_, i) => sumarDias(hoy(), i))

  return (
    <div className="max-w-md space-y-2">
      <Campo etiqueta="Fecha de entrega" ayuda={ayuda}>
        {(a) => (
          <Input
            {...a}
            type="date"
            min={hoy()}
            autoFocus={autoFocus}
            className="h-11"
            value={valor}
            onChange={(e) => onCambiar(e.target.value)}
          />
        )}
      </Campo>
      <p className="text-sm font-medium">Carga del taller</p>
      {carga ? (
        <>
          <div role="group" aria-label="Carga del taller por día" className="grid grid-cols-4 gap-1.5">
            {dias.map((dia) => {
              const del = carga.get(dia) ?? SIN_CARGA
              return (
                <button
                  key={dia}
                  type="button"
                  aria-pressed={dia === valor}
                  aria-label={`${nombreDia(dia)}: ${textoCarga(del)}`}
                  className={cn(
                    'flex min-h-12 min-w-0 flex-col items-center justify-center rounded-md border bg-card px-1 text-sm leading-tight outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    dia === valor && 'border-primary bg-secondary ring-1 ring-primary',
                  )}
                  onClick={() => onCambiar(dia)}
                >
                  <span className="font-medium">{diaCorto(dia)}</span>
                  <span className={cn('text-xs tabular-nums', del.pedidos === 0 ? 'text-emerald-800' : 'font-semibold')}>
                    {del.pedidos === 0 ? 'libre' : `${del.piezas.toLocaleString('es-MX')} pzas`}
                  </span>
                </button>
              )
            })}
          </div>
          {valor > dias[DIAS - 1] && (
            <p className="text-sm" aria-live="polite">
              {nombreDia(valor)}: <strong>{textoCarga(carga.get(valor) ?? SIN_CARGA)}</strong>
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {isError ? 'No se pudo cargar. Puedes elegir la fecha de todos modos.' : 'Cargando…'}
        </p>
      )}
    </div>
  )
}
