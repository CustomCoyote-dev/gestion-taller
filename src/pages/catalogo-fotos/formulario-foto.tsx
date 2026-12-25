import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { BotonesFoto } from '@/components/botones-foto'
import { Campo } from '@/components/campo'
import { FotoLocal } from '@/components/foto-local'
import { MensajeError } from '@/components/mensaje-error'
import { Miniatura } from '@/components/miniatura'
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
import { subirFotoCatalogo } from '@/lib/archivos'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { TIPOS_PRODUCTO } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import type { FotoCatalogo } from '@/types/database'

export function FormularioFoto({ foto, onCerrar }: { foto: FotoCatalogo | null; onCerrar: () => void }) {
  const yo = usePerfil()
  const queryClient = useQueryClient()
  const [archivo, setArchivo] = useState<File | null>(null)
  const [nombre, setNombre] = useState(foto?.nombre ?? '')
  const [tipo, setTipo] = useState(foto?.tipo_producto ?? '')

  const guardar = useMutation({
    mutationFn: async () => {
      if (!foto && !archivo) throw new ErrorUsuario('Falta la foto: tómala o elígela de tu galería')
      const id = foto?.id ?? crypto.randomUUID()
      const datos = { nombre: nombre.trim(), tipo_producto: tipo }
      // Cada foto estrena ruta: los pedidos que usan la anterior no cambian.
      const ruta = archivo && (await subirFotoCatalogo(id, archivo))
      const { error } = await (foto
        ? supabase
            .from('catalogo_fotos')
            .update({ ...datos, ...(ruta && { foto_path: ruta }) })
            .eq('id', id)
            .select('id')
            .single()
        : supabase
            .from('catalogo_fotos')
            .insert({ id, ...datos, foto_path: ruta!, subido_por: yo.id })
            .select('id')
            .single())
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(foto ? 'Cambios guardados' : `Se agregó ${nombre.trim()}`)
      onCerrar()
      return queryClient.invalidateQueries({ queryKey: ['catalogo-fotos'] })
    },
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{foto ? 'Editar foto' : 'Agregar foto'}</DialogTitle>
          <DialogDescription className="sr-only">Foto, nombre y tipo de producto</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            guardar.mutate()
          }}
        >
          {archivo ? (
            <FotoLocal foto={archivo} className="h-40 w-full" />
          ) : (
            foto && <Miniatura ruta={foto.foto_path} alt="Foto actual" className="h-40 w-full" />
          )}
          <fieldset disabled={guardar.isPending} className="min-w-0 space-y-4">
            <BotonesFoto onElegir={setArchivo} />
            <Campo etiqueta="Nombre">
              {(a) => (
                <Input
                  {...a}
                  required
                  pattern=".*\S.*"
                  title="Escribe el nombre del producto"
                  autoComplete="off"
                  placeholder="Ej. Gorra trucker negra"
                  className="h-11"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Tipo de producto">
              {(a) => (
                <NativeSelect {...a} required className="h-11" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <NativeSelectOption value="" disabled>
                    Elige un tipo
                  </NativeSelectOption>
                  {TIPOS_PRODUCTO.map((t) => (
                    <NativeSelectOption key={t} value={t}>
                      {t}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
          </fieldset>
          <MensajeError mensaje={guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-12" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar foto'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
