import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { mensajeErrorFuncion } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import type { PerfilUsuario } from '@/types/database'

/** Correo y contraseña viven en Auth: solo la Edge Function puede cambiarlos. */
export function FormularioAcceso({
  usuario,
  correo: correoActual,
  onCerrar,
}: {
  usuario: PerfilUsuario
  correo: string
  onCerrar: () => void
}) {
  const queryClient = useQueryClient()
  const [correo, setCorreo] = useState(correoActual)
  const [contrasena, setContrasena] = useState('')
  const cambiaCorreo = correo.trim().toLowerCase() !== correoActual.toLowerCase()

  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke('cambiar-acceso', {
        body: {
          usuario_id: usuario.id,
          ...(cambiaCorreo && { email: correo.trim() }),
          ...(contrasena && { password: contrasena }),
        },
      })
      if (error) throw new Error(await mensajeErrorFuncion(error, 'cambiar-acceso'))
    },
    onSuccess: () => {
      toast.success(`Se actualizó el acceso de ${usuario.nombre_completo}. Compártele sus datos nuevos`)
      onCerrar()
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6 break-words">Acceso de {usuario.nombre_completo}</DialogTitle>
          <DialogDescription>
            La contraseña actual no se puede ver. Si la olvidó, escribe una nueva y compártesela.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            guardar.mutate()
          }}
        >
          <Campo etiqueta="Correo" ayuda="Es el que usa para entrar.">
            {(a) => (
              <Input
                {...a}
                type="email"
                required
                autoComplete="off"
                autoCapitalize="none"
                className="h-11"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
              />
            )}
          </Campo>
          <Campo
            etiqueta="Contraseña nueva"
            ayuda="Mínimo 8 caracteres. Déjala vacía para conservar la actual. Se muestra para que puedas compartirla."
          >
            {(a) => (
              <Input
                {...a}
                type="text"
                minLength={8}
                maxLength={72}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="h-11 font-mono"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
              />
            )}
          </Campo>
          <MensajeError mensaje={guardar.error?.message ?? null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending || (!cambiaCorreo && !contrasena)}>
              {guardar.isPending ? 'Guardando…' : 'Guardar acceso'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
