import { CircleCheck, Hourglass } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { useAprobarPrueba, usePedirAprobacion } from '@/hooks/use-disenos'
import { mensajeError } from '@/lib/errores'
import { PRUEBA, type DisenoEnPrueba } from '@/lib/ponchado'

/** Qué sigue con un archivo en prueba, según a quién le toca. Mismos permisos que la base. Sin prueba pendiente, nada. */
export function AccionesPrueba({ nombre, servicio, versionId, fase }: DisenoEnPrueba) {
  const { rol } = usePerfil()
  const aprobar = useAprobarPrueba()
  const [pidiendo, setPidiendo] = useState(false)
  if (!versionId || (fase !== 'por_probar' && fase !== 'esperando_cliente')) return null

  const botonAprobar = (texto: string) => (
    <Button
      className="h-auto min-h-11 whitespace-normal"
      aria-label={`${texto}: ${nombre}`}
      disabled={aprobar.isPending}
      onClick={() => aprobar.mutate(versionId)}
    >
      <CircleCheck aria-hidden />
      {aprobar.isPending ? 'Guardando…' : texto}
    </Button>
  )

  if (fase === 'esperando_cliente') {
    return rol === 'admin' || rol === 'tienda' ? (
      botonAprobar(servicio ? PRUEBA[servicio].aprobo : 'Cliente aprobó la prueba')
    ) : (
      <p className="text-sm font-medium text-amber-900">Esperando respuesta del cliente. Si pide cambios, sube otra versión.</p>
    )
  }
  if (rol !== 'admin' && rol !== 'operario') {
    return <p className="text-sm font-medium text-amber-900">Taller todavía no hace la prueba.</p>
  }
  return (
    <>
      {botonAprobar('Prueba aprobada')}
      <Button
        variant="outline"
        className="h-auto min-h-11 whitespace-normal"
        aria-label={`Esperar aprobación del cliente: ${nombre}`}
        disabled={aprobar.isPending}
        onClick={() => setPidiendo(true)}
      >
        <Hourglass aria-hidden />
        Esperar aprobación del cliente
      </Button>
      {pidiendo && <DialogoPedir nombre={nombre} versionId={versionId} onCerrar={() => setPidiendo(false)} />}
    </>
  )
}

function DialogoPedir({ nombre, versionId, onCerrar }: { nombre: string; versionId: string; onCerrar: () => void }) {
  const pedir = usePedirAprobacion()
  const [nota, setNota] = useState('')
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !pedir.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Esperar aprobación del cliente</DialogTitle>
          <DialogDescription className="break-words">
            {nombre}. Tienda recibe un aviso y lo aprueba cuando el cliente conteste.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            pedir.mutate({ versionId, nota }, { onSuccess: onCerrar })
          }}
        >
          <Campo etiqueta="Nota para tienda (opcional)" ayuda="Va en el aviso. Por ejemplo, qué preguntarle al cliente.">
            {(a) => <Textarea {...a} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} />}
          </Campo>
          <MensajeError mensaje={pedir.error && !pedir.isPending ? mensajeError(pedir.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={pedir.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-11" disabled={pedir.isPending}>
              {pedir.isPending ? 'Guardando…' : 'Avisar a tienda'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
