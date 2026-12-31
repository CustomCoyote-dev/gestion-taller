import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoArchivo } from '@/components/campo-archivo'
import { MensajeError } from '@/components/mensaje-error'
import { Miniatura } from '@/components/miniatura'
import { OpcionTitulo } from '@/components/opcion-titulo'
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
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { useClientes } from '@/hooks/use-clientes'
import { clienteEnLinea } from '@/lib/clientes'
import { useDisenos, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { AVISO_SOLO_TALLER, subirReferencia } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { conTag, tagsUsados } from '@/lib/tags'
import { SelectorTags } from '@/pages/boveda/selector-tags'
import type { Servicio } from '@/types/database'

export function FormularioDiseno({
  diseno,
  clienteInicial = '',
  servicioInicial = '',
  onCreado,
  onCerrar,
}: {
  diseno: DisenoConDetalle | null
  clienteInicial?: string
  servicioInicial?: Servicio | ''
  /** Alta desde un pedido: el cliente queda fijo, y el servicio también si viene dado. */
  onCreado?: (id: string, servicio: Servicio) => void
  onCerrar: () => void
}) {
  const { rol } = usePerfil()
  const refrescar = useRefrescarBoveda()
  const clientes = useClientes()

  const [clienteId, setClienteId] = useState(diseno?.cliente_id ?? clienteInicial)
  const [nombre, setNombre] = useState(diseno?.nombre_diseno ?? '')
  const [servicio, setServicio] = useState<Servicio | ''>(diseno?.tipo_servicio ?? servicioInicial)
  const [referencia, setReferencia] = useState<File | null>(null)
  const [tags, setTags] = useState(diseno?.tags ?? [])
  const [tagNuevo, setTagNuevo] = useState('')
  const existentes = tagsUsados(useDisenos().data ?? [])

  const tieneVersiones = (diseno?.versiones_diseno.length ?? 0) > 0
  // Los archivos viven en la carpeta del cliente y los datos técnicos de cada
  // versión dependen del servicio: con ellos guardados ya no se pueden cambiar.
  const desdePedido = onCreado !== undefined
  const clienteFijo = tieneVersiones || Boolean(diseno?.imagen_referencia_path)

  const guardar = useMutation({
    mutationFn: async () => {
      if (servicio === '') return null
      // El id se genera aquí para subir la referencia antes de crear el diseño:
      // si la subida falla, no queda un diseño a medias.
      const id = diseno?.id ?? crypto.randomUUID()
      const datos = {
        cliente_id: clienteId,
        nombre_diseno: nombre.trim(),
        tipo_servicio: servicio,
        tags: conTag(tags, tagNuevo, existentes),
        ...(referencia && { imagen_referencia_path: await subirReferencia(clienteId, id, referencia) }),
      }
      const { error } = await (diseno
        ? supabase.from('disenos_boveda').update(datos).eq('id', id).select('id').single()
        : supabase.from('disenos_boveda').insert({ id, ...datos }).select('id').single())
      if (error) throw error
      return id
    },
    onSuccess: (id) => {
      toast.success(diseno ? 'Cambios guardados' : `Se creó el diseño ${nombre.trim()}`)
      if (!diseno && id && servicio) onCreado?.(id, servicio)
      onCerrar()
      return refrescar()
    },
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  const error = clientes.isError
    ? 'No se pudieron cargar los clientes. Cierra e inténtalo de nuevo'
    : guardar.error && mensajeError(guardar.error)

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{diseno ? 'Editar diseño' : 'Nuevo diseño'}</DialogTitle>
          <DialogDescription>
            {diseno
              ? 'Los archivos de producción se manejan al abrir el diseño.'
              : 'Después podrás agregar sus versiones de producción.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={enviar} className="min-w-0 space-y-4">
          <Campo
            etiqueta="Cliente"
            ayuda={clienteFijo ? 'Ya no se puede cambiar porque el diseño tiene archivos guardados.' : undefined}
          >
            {(a) => (
              <NativeSelect
                {...a}
                required
                disabled={clienteFijo || desdePedido || !clientes.data}
                className="h-11"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
              >
                {!clienteId && <OpcionTitulo>{clientes.data ? 'Elige un cliente' : 'Cargando clientes…'}</OpcionTitulo>}
                {clientes.data?.map((c) => (
                  <NativeSelectOption key={c.id} value={c.id}>
                    {clienteEnLinea(c)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Nombre del diseño" ayuda="Ejemplo: Logo principal pecho 90 mm - Camisa">
            {(a) => (
              <Input
                {...a}
                required
                pattern=".*\S.*"
                title="Escribe el nombre del diseño"
                autoComplete="off"
                className="h-11"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            etiqueta="Servicio"
            ayuda={tieneVersiones ? 'Ya no se puede cambiar porque el diseño tiene versiones.' : undefined}
          >
            {(a) => (
              <NativeSelect
                {...a}
                required
                disabled={tieneVersiones || (desdePedido && servicioInicial !== '')}
                className="h-11"
                value={servicio}
                onChange={(e) => setServicio(e.target.value as Servicio)}
              >
                {!servicio && <OpcionTitulo>Elige un servicio</OpcionTitulo>}
                {Object.entries(ETIQUETA_SERVICIO).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>

          <SelectorTags valor={tags} texto={tagNuevo} existentes={existentes} onCambiar={setTags} onTexto={setTagNuevo} />

          {diseno?.imagen_referencia_path && (
            <Miniatura ruta={diseno.imagen_referencia_path} alt="Referencia actual" className="h-32 w-full" />
          )}
          <CampoArchivo
            uso="referencia"
            etiqueta={diseno?.imagen_referencia_path ? 'Reemplazar referencia' : 'Imagen o PDF de referencia'}
            ayuda={
              rol === 'tienda'
                ? `Sube la imagen o el PDF que te dio el cliente. ${AVISO_SOLO_TALLER}`
                : 'Las imágenes se reducen automáticamente antes de subir.'
            }
            archivo={referencia}
            onElegir={setReferencia}
          />

          <MensajeError mensaje={error} />

          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending || !clientes.data}>
              {guardar.isPending ? (referencia ? 'Subiendo…' : 'Guardando…') : diseno ? 'Guardar cambios' : 'Crear diseño'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
