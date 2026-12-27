import { useId, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'

/** Etiqueta + control + ayuda, enlazados para lectores de pantalla. */
export function Campo({
  etiqueta,
  marca,
  ayuda,
  children,
}: {
  etiqueta: string
  /** Dibujo antes de la etiqueta, por ejemplo el número de una ubicación. */
  marca?: ReactNode
  ayuda?: string
  children: (atributos: { id: string; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const idAyuda = `${id}-ayuda`
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {marca}
        {etiqueta}
      </Label>
      {children({ id, 'aria-describedby': ayuda ? idAyuda : undefined })}
      {ayuda && (
        <p id={idAyuda} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
    </div>
  )
}
