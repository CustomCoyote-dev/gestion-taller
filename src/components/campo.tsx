import { useId, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'

/** Etiqueta + control + ayuda, enlazados para lectores de pantalla. */
export function Campo({
  etiqueta,
  ayuda,
  children,
}: {
  etiqueta: string
  ayuda?: string
  children: (atributos: { id: string; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const idAyuda = `${id}-ayuda`
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children({ id, 'aria-describedby': ayuda ? idAyuda : undefined })}
      {ayuda && (
        <p id={idAyuda} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
    </div>
  )
}
