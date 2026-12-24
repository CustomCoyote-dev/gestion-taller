import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export function ConfirmarEliminar({
  nombre,
  descripcion,
  onConfirmar,
  onCerrar,
}: {
  /** `null` mantiene el diálogo cerrado. */
  nombre: string | null
  descripcion: string
  onConfirmar: () => void
  onCerrar: () => void
}) {
  return (
    <AlertDialog open={nombre !== null} onOpenChange={(abierto) => !abierto && onCerrar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">¿Eliminar {nombre}?</AlertDialogTitle>
          <AlertDialogDescription>{descripcion}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11">Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" className="h-11" onClick={onConfirmar}>
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
