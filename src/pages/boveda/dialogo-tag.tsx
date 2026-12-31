import { useMutation } from '@tanstack/react-query'
import { Check, Replace, Trash2 } from 'lucide-react'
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

type Paso = 'decidir' | 'reemplazar' | 'corregir' | 'quitar'

/** Solo administrador: dejar un tag, o cambiarlo en todos sus diseños a la vez. */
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
  /** También al dejarlo como está. */
  onCerrar: () => void
}) {
  const refrescar = useRefrescarBoveda()
  const [paso, setPaso] = useState<Paso>('decidir')
  const [texto, setTexto] = useState(tag)
  const [elegido, setElegido] = useState('')
  const otros = existentes.filter((t) => t !== tag)
  const corregido = conTag([], texto, otros)[0]
  const nuevo = paso === 'reemplazar' ? elegido : paso === 'corregir' && corregido !== tag ? corregido : undefined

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

  function ir(a: Paso) {
    cambiar.reset()
    setPaso(a)
  }

  const suyos = cantidad === 1 ? 'el diseño que lo lleva' : `los ${cantidad} diseños que lo llevan`
  const TITULO: Record<Paso, string> = {
    decidir: `Tag ${tag}`,
    reemplazar: `Reemplazar ${tag}`,
    corregir: `Corregir ${tag}`,
    quitar: `¿Quitar el tag ${tag}?`,
  }
  const DESCRIPCION: Record<Paso, string> = {
    decidir: `Lo ${cantidad === 1 ? 'lleva 1 diseño' : `llevan ${cantidad} diseños`}. ¿Qué hacemos con él?`,
    reemplazar: `Elige el tag que llevará ${suyos}.`,
    corregir: `Cambia en ${suyos}.`,
    quitar: `Se quita de ${plural(cantidad, 'diseño')}. Los diseños no se borran: siguen en la carpeta de su cliente.`,
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !cambiar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">{TITULO[paso]}</DialogTitle>
          <DialogDescription>{DESCRIPCION[paso]}</DialogDescription>
        </DialogHeader>
        {paso === 'decidir' ? (
          <div className="grid gap-3">
            <Button className="h-12" onClick={onCerrar}>
              <Check aria-hidden />
              Dejar
            </Button>
            <Button variant="outline" className="h-12" disabled={otros.length === 0} onClick={() => ir('reemplazar')}>
              <Replace aria-hidden />
              Reemplazar por uno existente
            </Button>
            <Button variant="destructive" className="h-12" onClick={() => ir('quitar')}>
              <Trash2 aria-hidden />
              Quitar
            </Button>
            <Button variant="ghost" className="h-11" onClick={() => ir('corregir')}>
              Corregir cómo está escrito
            </Button>
          </div>
        ) : (
          <form
            className="min-w-0 space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (paso === 'quitar') cambiar.mutate(null)
              else if (nuevo) cambiar.mutate(nuevo)
            }}
          >
            {paso === 'reemplazar' && (
              <ul aria-label="Tags que ya existen" className="flex flex-wrap gap-2">
                {otros.map((t) => (
                  <li key={t} className="min-w-0 max-w-full">
                    <Button
                      type="button"
                      variant="outline"
                      aria-pressed={t === elegido}
                      className="h-auto min-h-11 max-w-full rounded-full whitespace-normal"
                      disabled={cambiar.isPending}
                      onClick={() => setElegido(t)}
                    >
                      <span className="min-w-0 break-words">{t}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {paso === 'corregir' && (
              <Campo
                etiqueta="Nombre del tag"
                ayuda={nuevo && otros.includes(nuevo) ? `Ya existe ${nuevo}: sus diseños quedarán juntos.` : undefined}
              >
                {(a) => (
                  <Input
                    {...a}
                    maxLength={40}
                    autoComplete="off"
                    className="h-11 uppercase"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                  />
                )}
              </Campo>
            )}
            <MensajeError mensaje={cambiar.error && mensajeError(cambiar.error)} />
            <DialogFooter>
              <Button type="button" variant="outline" className="h-11" disabled={cambiar.isPending} onClick={() => ir('decidir')}>
                Volver
              </Button>
              <Button
                type="submit"
                variant={paso === 'quitar' ? 'destructive' : 'default'}
                className="h-11"
                disabled={cambiar.isPending || (paso !== 'quitar' && !nuevo)}
              >
                {cambiar.isPending ? 'Guardando…' : paso === 'quitar' ? 'Sí, quitar' : paso === 'reemplazar' ? 'Reemplazar' : 'Guardar'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
