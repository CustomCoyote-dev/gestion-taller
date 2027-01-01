import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { BotonesFoto } from '@/components/botones-foto'
import { Campo } from '@/components/campo'
import { FotoLocal } from '@/components/foto-local'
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
import { subirFotoCatalogo } from '@/lib/archivos'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { llevaMarca, marcaModelo, TIPOS_PRODUCTO } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { enMayusculas, textoONulo } from '@/lib/texto'
import { SelectorMarca } from '@/pages/pedidos/selector-marca'
import type { FotoCatalogo } from '@/types/database'

export function FormularioFoto({ foto, onCerrar }: { foto: FotoCatalogo | null; onCerrar: () => void }) {
  const yo = usePerfil()
  const queryClient = useQueryClient()
  const [archivo, setArchivo] = useState<File | null>(null)
  const [nombre, setNombre] = useState(foto?.nombre ?? '')
  const [tipo, setTipo] = useState(foto?.tipo_producto ?? '')
  const [marca, setMarca] = useState(foto?.marca ?? null)
  const [modelo, setModelo] = useState(foto?.modelo ?? '')
  const [color, setColor] = useState(foto?.color ?? '')
  const sugerido = [tipo, marcaModelo({ marca, modelo }), enMayusculas(color)].filter(Boolean).join(' ')
  const nombreFinal = nombre.trim() || sugerido

  const guardar = useMutation({
    mutationFn: async () => {
      if (!foto && !archivo) throw new ErrorUsuario('Falta la foto: tómala o elígela de tu galería')
      const id = foto?.id ?? crypto.randomUUID()
      const datos = { nombre: nombreFinal, tipo_producto: tipo, marca: textoONulo(marca ?? ''), modelo: textoONulo(modelo), color: textoONulo(enMayusculas(color)) }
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
      toast.success(foto ? 'Cambios guardados' : `Se agregó ${nombreFinal}`)
      onCerrar()
      return queryClient.invalidateQueries({ queryKey: ['catalogo-fotos'] })
    },
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{foto ? 'Editar foto' : 'Agregar foto'}</DialogTitle>
          <DialogDescription className="sr-only">Foto, tipo de producto, marca, modelo, color y nombre</DialogDescription>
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
            <Campo etiqueta="Tipo de producto">
              {(a) => (
                <NativeSelect {...a} required className="h-11" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  {!tipo && <OpcionTitulo>Elige un tipo</OpcionTitulo>}
                  {TIPOS_PRODUCTO.map((t) => (
                    <NativeSelectOption key={t} value={t}>
                      {t}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
            {llevaMarca(tipo) ? (
              <SelectorMarca valor={marca} onCambiar={setMarca} />
            ) : (
              <Campo etiqueta="Marca (opcional)">
                {(a) => (
                  <Input {...a} autoComplete="off" maxLength={40} className="h-11" value={marca ?? ''} onChange={(e) => setMarca(e.target.value)} />
                )}
              </Campo>
            )}
            <Campo etiqueta="Modelo" ayuda="Al elegir esta marca y modelo en un pedido, la foto se pone sola.">
              {(a) => (
                <Input
                  {...a}
                  autoComplete="off"
                  maxLength={60}
                  placeholder="Ej. 5003"
                  className="h-11"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Color (opcional)" ayuda="Con una foto por color, al elegir este modelo en un pedido salen sus colores reales.">
              {(a) => (
                <Input
                  {...a}
                  autoComplete="off"
                  // El mismo tope que el color de un pedido.
                  maxLength={40}
                  placeholder="Ej. 01 BLACK"
                  className="h-11 uppercase placeholder:normal-case"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Nombre (opcional)">
              {(a) => (
                <Input
                  {...a}
                  autoComplete="off"
                  placeholder={sugerido || 'Ej. Gorra trucker negra'}
                  className="h-11"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                />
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
