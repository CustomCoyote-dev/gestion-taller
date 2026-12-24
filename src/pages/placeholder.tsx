import { Hammer } from 'lucide-react'
import { PantallaMensaje } from '@/components/pantalla-mensaje'

/** Sección registrada cuyo módulo se construye en un hito posterior. */
export function PaginaPlaceholder({ titulo, hito, children }: { titulo: string; hito: string; children: string }) {
  return (
    <PantallaMensaje icono={Hammer} titulo={titulo}>
      <p>{children}</p>
      <p className="mt-2 text-sm">Disponible en el Hito {hito}.</p>
    </PantallaMensaje>
  )
}
