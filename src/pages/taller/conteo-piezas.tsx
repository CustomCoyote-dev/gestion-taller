import { Check, Minus, Plus, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Miniatura } from '@/components/miniatura'
import { NombreColor } from '@/components/muestra-color'
import { Button } from '@/components/ui/button'
import { useContarPiezas, type Trabajo } from '@/hooks/use-taller'
import { piezasContadas, piezasFaltantes, renglonesPiezas } from '@/lib/avance-taller'
import { ETIQUETA_PIEZAS } from '@/lib/etiquetas'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Antes de empezar: contar lo que hay y decir qué falta. */
export function ConteoPiezas({ trabajo: t, editable }: { trabajo: Trabajo; editable: boolean }) {
  const contar = useContarPiezas(t.id)
  const contadas = piezasContadas(t)
  const completas = t.estado_piezas === 'completo_en_taller'
  const guardadas = contadas && !completas ? (t.avance_taller.piezas?.faltan ?? {}) : {}
  // `null`: no se está anotando nada.
  const [faltan, setFaltan] = useState<Record<string, number> | null>(null)
  const renglones = renglonesPiezas(t.matriz_tallas_colores, t.cantidad_total_piezas)
  const suma = Object.values(faltan ?? {}).reduce((a, b) => a + b, 0)
  const pendiente = !contadas && editable
  const antes = piezasFaltantes(t)
  const llegaron = pendiente && antes > 0
  const guardar = (nuevos: Record<string, number>) =>
    contar.mutate(nuevos, {
      onSuccess: () => {
        setFaltan(null)
        if (suma < antes && Object.keys(t.avance_taller).some((c) => c.startsWith('u:'))) {
          toast.warning('Haz en las piezas que llegaron los bordados que ya habías marcado', { duration: 10_000 })
        }
      },
    })
  const conDetalle = Object.keys(guardadas).length > 0

  return (
    <section
      aria-label="Piezas"
      className={cn('space-y-4 rounded-xl border bg-card p-4 shadow-sm', pendiente && 'border-2 border-primary')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          {contadas && completas && <Check className="size-6 text-emerald-700" strokeWidth={3} aria-label="Hecho" />}
          {llegaron ? 'Llegaron las que faltaban. Cuéntalas' : pendiente ? 'Primero, cuenta las piezas' : contadas && completas ? 'Piezas completas' : 'Piezas'}
        </h2>
        {editable && contadas && !faltan && (
          <Button variant="outline" className="h-12" onClick={() => setFaltan(guardadas)}>
            Corregir conteo
          </Button>
        )}
      </div>

      {t.foto_producto_path && pendiente && (
        <Miniatura ruta={t.foto_producto_path} alt={`Foto de ${t.tipo_producto}`} className="h-48 w-full" />
      )}
      {t.descripcion_producto && <p className="break-words whitespace-pre-line">{t.descripcion_producto}</p>}

      <ul aria-label="Piezas por color y talla" className={cn('grid gap-3', !faltan && 'sm:grid-cols-2')}>
        {renglones.map((r) => {
          const falta = faltan ? (faltan[r.clave] ?? 0) : (guardadas[r.clave] ?? 0)
          const cambiar = (n: number) => {
            const { [r.clave]: _, ...otros } = faltan ?? {}
            setFaltan(n > 0 ? { ...otros, [r.clave]: n } : otros)
          }
          return (
            <li key={r.clave} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border p-3 text-lg">
              <span className="text-3xl font-bold tabular-nums">{r.cantidad}</span>
              <span className="min-w-0 flex-1 font-medium">
                {r.color ? <NombreColor color={r.color} className="size-6" /> : !r.talla && (r.cantidad === 1 ? 'pieza' : 'piezas')}
                {r.talla && <span className="block">Talla {r.talla}</span>}
              </span>
              {faltan ? (
                <span role="group" aria-label={`Faltan de ${r.clave}`} className="flex w-full items-center gap-2 sm:w-auto">
                  {/* En el teléfono va en su propio renglón: junto al color se encimaba. */}
                  <span className="mr-auto text-base">Faltan</span>
                  <Button
                    variant="outline"
                    className="size-12"
                    aria-label="Una menos"
                    disabled={falta === 0}
                    onClick={() => cambiar(falta - 1)}
                  >
                    <Minus aria-hidden />
                  </Button>
                  <span className={cn('w-8 text-center text-2xl font-bold tabular-nums', falta > 0 && 'text-red-800')}>{falta}</span>
                  <Button
                    variant="outline"
                    className="size-12"
                    aria-label="Una más"
                    disabled={falta >= r.cantidad}
                    onClick={() => cambiar(falta + 1)}
                  >
                    <Plus aria-hidden />
                  </Button>
                </span>
              ) : (
                falta > 0 && (
                  <span className="font-semibold text-red-800">
                    {falta === 1 ? 'Falta 1' : `Faltan ${falta}`}
                  </span>
                )
              )}
            </li>
          )
        })}
      </ul>

      {/* Lo que anotó tienda o el encargado al recibir. El conteo de aquí ya se ve en cada renglón. */}
      {!conDetalle && !completas && !faltan && t.estado_produccion !== 'terminado' && (
        <p className="flex items-start gap-2 font-medium text-red-800">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          Según recepción: {ETIQUETA_PIEZAS[t.estado_piezas].toLowerCase()}
        </p>
      )}
      {t.notas_recepcion && !conDetalle && (
        <p className="break-words whitespace-pre-line">
          <span className="font-semibold">Nota de recepción:</span> {t.notas_recepcion}
        </p>
      )}

      {editable && faltan && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="outline" className="h-14 text-base" disabled={contar.isPending} onClick={() => setFaltan(null)}>
            Volver
          </Button>
          <Button
            className="h-14 text-base"
            disabled={contar.isPending || (suma === 0 && !contadas)}
            onClick={() => guardar(faltan)}
          >
            {contar.isPending ? 'Guardando…' : suma > 0 ? `Guardar: ${suma === 1 ? 'falta 1' : `faltan ${suma}`}` : 'Ya están todas'}
          </Button>
        </div>
      )}
      {pendiente && !faltan && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button className="h-14 text-lg" disabled={contar.isPending} onClick={() => guardar({})}>
            <Check aria-hidden />
            {t.cantidad_total_piezas === 1 ? 'Está la pieza' : `Están las ${t.cantidad_total_piezas}`}
          </Button>
          <Button variant="outline" className="h-14 text-lg" disabled={contar.isPending} onClick={() => setFaltan({})}>
            Falta alguna
          </Button>
        </div>
      )}
      {conDetalle && !faltan && (
        <p className="text-base">
          Puedes trabajar con las {plural(t.cantidad_total_piezas - antes, 'pieza')} que hay.
          Cuando lleguen las demás, toca “Corregir conteo”.
        </p>
      )}
    </section>
  )
}
