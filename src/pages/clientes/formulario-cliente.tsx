import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { Casilla } from '@/components/casilla'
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
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { textoONulo } from '@/lib/texto'
import type { Cliente } from '@/types/database'

export function FormularioCliente({
  cliente,
  onCreado,
  onCerrar,
}: {
  cliente: Cliente | null
  onCreado?: (cliente: Cliente) => void
  onCerrar: () => void
}) {
  const esAdmin = usePerfil().rol === 'admin'
  const queryClient = useQueryClient()

  const [contacto, setContacto] = useState(cliente?.nombre_contacto ?? '')
  const [empresa, setEmpresa] = useState(cliente?.nombre_empresa ?? '')
  const [telefono, setTelefono] = useState(cliente?.telefono ?? '')
  const [correo, setCorreo] = useState(cliente?.correo ?? '')
  const [direccion, setDireccion] = useState(cliente?.direccion_entrega ?? '')
  const [notas, setNotas] = useState(cliente?.notas_generales ?? '')
  const [factura, setFactura] = useState(cliente?.requiere_factura ?? false)
  const [credito, setCredito] = useState(cliente?.credito_autorizado ?? false)

  const guardar = useMutation({
    mutationFn: async () => {
      const datos = {
        nombre_contacto: contacto.trim(),
        nombre_empresa: textoONulo(empresa),
        telefono: textoONulo(telefono),
        correo: textoONulo(correo),
        direccion_entrega: textoONulo(direccion),
        notas_generales: textoONulo(notas),
        requiere_factura: factura,
        // Solo admin lo envía: trg_seguridad_clientes rechaza a los demás.
        ...(esAdmin && { credito_autorizado: credito }),
      }
      const { data, error } = await (cliente
        ? supabase.from('clientes').update(datos).eq('id', cliente.id).select().single()
        : supabase.from('clientes').insert(datos).select().single())
      if (error) throw error
      return data
    },
    onSuccess: async (guardado) => {
      toast.success(cliente ? 'Cambios guardados' : `Se registró a ${contacto.trim()}`)
      if (!cliente) onCreado?.(guardado)
      onCerrar()
      // Los diseños muestran el nombre del cliente.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['clientes'] }),
        queryClient.invalidateQueries({ queryKey: ['disenos'] }),
      ])
    },
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cliente ? 'Editar cliente' : 'Nuevo cliente'}</DialogTitle>
          <DialogDescription>Solo el nombre de contacto es obligatorio.</DialogDescription>
        </DialogHeader>

        <form onSubmit={enviar} className="space-y-4">
          <Campo etiqueta="Nombre de contacto">
            {(a) => (
              <Input
                {...a}
                required
                pattern=".*\S.*"
                title="Escribe el nombre de contacto"
                autoComplete="off"
                className="h-11"
                value={contacto}
                onChange={(e) => setContacto(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Empresa">
            {(a) => (
              <Input {...a} autoComplete="off" className="h-11" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
            )}
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Teléfono">
              {(a) => (
                <Input
                  {...a}
                  type="tel"
                  autoComplete="off"
                  className="h-11"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Correo">
              {(a) => (
                <Input
                  {...a}
                  type="email"
                  autoComplete="off"
                  className="h-11"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              )}
            </Campo>
          </div>
          <Campo etiqueta="Dirección de entrega">
            {(a) => <Textarea {...a} value={direccion} onChange={(e) => setDireccion(e.target.value)} />}
          </Campo>
          <Campo etiqueta="Notas generales">
            {(a) => <Textarea {...a} value={notas} onChange={(e) => setNotas(e.target.value)} />}
          </Campo>

          <Casilla
            interruptor
            etiqueta="Requiere factura"
            ayuda="Los datos fiscales completos (CFDI 4.0) se capturarán en la Fase 3."
            marcada={factura}
            onCambiar={setFactura}
          />
          {esAdmin && (
            <Casilla
              etiqueta="Crédito autorizado"
              ayuda="Podrá pasar a preparación sin pagar el anticipo. Solo un administrador lo ve y lo cambia."
              marcada={credito}
              onCambiar={setCredito}
            />
          )}

          <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />

          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : cliente ? 'Guardar cambios' : 'Registrar cliente'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
