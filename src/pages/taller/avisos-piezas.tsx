import { PackageCheck, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { useContarPiezas, type Trabajo } from '@/hooks/use-taller'
import { piezasFaltantes, seReabren } from '@/lib/avance-taller'
import { ETIQUETA_PIEZAS } from '@/lib/etiquetas'

/** Falta mercancía: se dice, pero no detiene el trabajo. */
export function AvisoPiezas({ trabajo: t, editable }: { trabajo: Trabajo; editable: boolean }) {
  const contar = useContarPiezas(t.id)
  // Solo en pedidos de antes, cuando el taller contaba las piezas al empezar.
  const faltan = Object.entries(t.avance_taller.piezas?.faltan ?? {})
  if (t.estado_produccion === 'terminado' || (piezasFaltantes(t) === 0 && t.estado_piezas === 'completo_en_taller')) return null

  const llegaron = () => {
    const reabre = seReabren(t, {})
    contar.mutate(
      {},
      {
        onSuccess: () => {
          if (reabre) toast.warning('Haz en las piezas que llegaron los bordados que ya habías marcado', { duration: 10_000 })
        },
      },
    )
  }

  return (
    <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
      <p className="flex items-start gap-2 font-medium text-amber-950">
        <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">
          {faltan.length > 0
            ? `Se anotó que faltan: ${faltan.map(([cual, n]) => `${n} ${cual}`).join(', ')}. `
            : `Piezas: ${ETIQUETA_PIEZAS[t.estado_piezas].toLowerCase()}. `}
          Puedes trabajar con las que hay.
        </span>
      </p>
      {editable && faltan.length > 0 && t.estado_produccion !== 'en_espera' && (
        <Button variant="outline" className="h-12 bg-card" disabled={contar.isPending} onClick={llegaron}>
          <PackageCheck aria-hidden />
          Ya llegaron todas
        </Button>
      )}
    </div>
  )
}

/** Cómo es la prenda: lo que ayuda a reconocerla en la mesa. */
export function DatosPrenda({ trabajo: t }: { trabajo: Trabajo }) {
  // El renglón del conteo ya sale en el aviso de arriba.
  const nota = (t.notas_recepcion ?? '')
    .split('\n')
    .filter((l) => !l.startsWith('Conteo del taller:'))
    .join('\n')
    .trim()
  if (!t.foto_producto_path && !t.descripcion_producto && !nota) return null
  return (
    <section aria-label="La prenda" className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      <h2 className="text-xl font-semibold">La prenda</h2>
      {t.foto_producto_path && <Miniatura ruta={t.foto_producto_path} alt={`Foto de ${t.tipo_producto}`} className="h-48 w-full" />}
      {t.descripcion_producto && <p className="break-words whitespace-pre-line">{t.descripcion_producto}</p>}
      {nota && (
        <p className="break-words whitespace-pre-line">
          <span className="font-semibold">Nota de recepción:</span> {nota}
        </p>
      )}
    </section>
  )
}
