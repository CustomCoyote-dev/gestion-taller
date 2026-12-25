import { Casilla } from '@/components/casilla'
import { useSolicitudes } from '@/hooks/use-solicitudes'

/** Cambios que el taller aceptó y todavía no se reflejan en el producto. */
export function SolicitudesPorCapturar({
  pedidoId,
  marcadas,
  onCambiar,
}: {
  pedidoId: string
  marcadas: string[]
  onCambiar: (marcadas: string[]) => void
}) {
  const porCapturar = (useSolicitudes(pedidoId).data ?? []).filter(
    (s) => s.estado === 'aceptado_por_taller' && !s.aplicado_en,
  )
  if (porCapturar.length === 0) return null
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">¿Qué cambios aceptados quedan capturados con esta edición?</h3>
      {porCapturar.map((s) => (
        <Casilla
          key={s.id}
          etiqueta={s.descripcion_cambio}
          marcada={marcadas.includes(s.id)}
          onCambiar={(marcada) => onCambiar(marcada ? [...marcadas, s.id] : marcadas.filter((id) => id !== s.id))}
        />
      ))}
      <p className="text-sm text-muted-foreground">
        Los que marques dejan de imprimirse como texto en la Hoja de Producción, para que no se cuenten dos veces.
      </p>
    </section>
  )
}
