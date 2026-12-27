import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useRefrescarBoveda } from '@/hooks/use-disenos'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { conTag } from '@/lib/tags'
import { plural } from '@/lib/texto'

/** Corrige un tag, o lo quita, en todos sus diseños. */
export function DialogoTag({
  tag,
  cantidad,
  existentes,
  onListo,
  onCerrar,
}: {
  tag: string
  cantidad: number
  existentes: string[]
  /** `null` si se quitó. */
  onListo: (nuevo: string | null) => void
  onCerrar: () => void
}) {
  const refrescar = useRefrescarBoveda()
  const [texto, setTexto] = useState(tag)
  const [quitando, setQuitando] = useState(false)
  const nuevo = conTag([], texto, existentes.filter((t) => t !== tag))[0]
  const seJunta = nuevo !== undefined && nuevo !== tag && existentes.includes(nuevo)

  const cambiar = useMutation({
    mutationFn: async (a: string | null) => {
      const { error } = await supabase.rpc('cambiar_tag', { p_tag: tag, ...(a && { p_nuevo: a }) })
      if (error) throw error
    },
    onSuccess: async (_, a) => {
      toast.success(a ? `El tag ahora es ${a}` : `Se quitó el tag ${tag}`)
      await refrescar()
      onListo(a)
    },
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !cambiar.isPending && onCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-words">{quitando ? `¿Quitar el tag ${tag}?` : 'Editar tag'}</DialogTitle>
          <DialogDescription>
            {quitando
              ? `Se quita de ${plural(cantidad, 'diseño')}. Los diseños no se borran: siguen en la carpeta de su cliente.`
              : `Cambia en ${cantidad === 1 ? 'el diseño que lo lleva' : `los ${cantidad} diseños que lo llevan`}.`}
          </DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (quitando) cambiar.mutate(null)
            else if (nuevo && nuevo !== tag) cambiar.mutate(nuevo)
            else onCerrar()
          }}
        >
          {!quitando && (
            <>
              <Campo etiqueta="Nombre del tag" ayuda={seJunta ? `Ya existe ${nuevo}: sus diseños quedarán juntos.` : undefined}>
                {(a) => <Input {...a} maxLength={40} autoComplete="off" className="h-11" value={texto} onChange={(e) => setTexto(e.target.value)} />}
              </Campo>
              <Button type="button" variant="ghost" className="h-11 px-2 text-destructive" onClick={() => setQuitando(true)}>
                Quitar este tag
              </Button>
            </>
          )}
          <MensajeError mensaje={cambiar.error && mensajeError(cambiar.error)} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={cambiar.isPending}
              onClick={() => (quitando ? setQuitando(false) : onCerrar())}
            >
              {quitando ? 'Volver' : 'Cancelar'}
            </Button>
            <Button
              type="submit"
              variant={quitando ? 'destructive' : 'default'}
              className="h-11"
              disabled={cambiar.isPending || (!quitando && !nuevo)}
            >
              {cambiar.isPending ? 'Guardando…' : quitando ? 'Sí, quitar' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
