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

export function ConfirmarAccion({
  abierto,
  titulo,
  descripcion,
  textoConfirmar,
  textoVolver = 'Volver',
  destructiva = true,
  onConfirmar,
  onCerrar,
}: {
  abierto: boolean
  titulo: string
  descripcion: string
  textoConfirmar: string
  textoVolver?: string
  /** Botón rojo. `false` para confirmar un avance normal. */
  destructiva?: boolean
  onConfirmar: () => void
  onCerrar: () => void
}) {
  return (
    <AlertDialog open={abierto} onOpenChange={(abrir) => !abrir && onCerrar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descripcion}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-12">{textoVolver}</AlertDialogCancel>
          <AlertDialogAction variant={destructiva ? 'destructive' : 'default'} className="h-12" onClick={onConfirmar}>
            {textoConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
