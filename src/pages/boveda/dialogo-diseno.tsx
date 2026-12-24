import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDiseno } from '@/hooks/use-disenos'
import { DetalleDiseno } from '@/pages/boveda/detalle-diseno'

/** Abre un diseño de la bóveda sobre la pantalla actual, a partir de su id. */
export function DialogoDiseno({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const diseno = useDiseno(id)
  if (diseno.data) return <DetalleDiseno diseno={diseno.data} onCerrar={onCerrar} />

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Diseño</DialogTitle>
          <DialogDescription>
            {diseno.data === null ? 'Este diseño ya no está en la bóveda.' : 'Archivos y versiones de la bóveda.'}
          </DialogDescription>
        </DialogHeader>
        {diseno.isError && <ListaError error={diseno.error} reintentar={() => void diseno.refetch()} />}
        {diseno.isPending && <ListaCargando />}
      </DialogContent>
    </Dialog>
  )
}
