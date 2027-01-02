import { Copy, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

/** El mensaje ya armado, para retocarlo antes de mandarlo. Lo que se cambia aquí no toca la plantilla. */
export function DialogoWhatsApp({
  mensaje: inicial,
  nota,
  onAbrir,
  onCopiar,
  onCerrar,
}: {
  mensaje: string
  /** Lo que conviene saber antes de enviarlo. */
  nota?: string
  onAbrir: (mensaje: string) => void
  /** Ya quedó copiado. */
  onCopiar?: () => void
  onCerrar: () => void
}) {
  const [mensaje, setMensaje] = useState(inicial)
  const vacio = !mensaje.trim()

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje.trim())
    } catch {
      toast.error('No se pudo copiar. Selecciona el texto y cópialo a mano')
      return
    }
    toast.success('Mensaje copiado')
    onCopiar?.()
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto"
        {...(!nota && { 'aria-describedby': undefined })}
        onOpenAutoFocus={(e) => {
          // En celular, el cursor en el texto abriría el teclado y taparía los botones.
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Enviar por WhatsApp</DialogTitle>
          {nota && <DialogDescription>{nota}</DialogDescription>}
        </DialogHeader>
        <Campo etiqueta="Mensaje">
          {(a) => (
            <Textarea {...a} className="max-h-[45dvh] min-h-40" value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
          )}
        </Campo>
        <div className="grid gap-3">
          <Button className="h-12" disabled={vacio} onClick={() => onAbrir(mensaje.trim())}>
            <MessageCircle aria-hidden />
            Abrir WhatsApp
          </Button>
          <Button variant="outline" className="h-12" disabled={vacio} onClick={() => void copiar()}>
            <Copy aria-hidden />
            Copiar mensaje
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
