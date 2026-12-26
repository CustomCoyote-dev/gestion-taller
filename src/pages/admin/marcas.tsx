import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Power, Tag } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { EstadoActivo } from '@/components/estado-activo'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { consultaMarcas, useMarcas } from '@/hooks/use-marcas'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import type { Marca } from '@/types/database'

export default function PaginaMarcas() {
  const queryClient = useQueryClient()
  const marcas = useMarcas()
  const [formulario, setFormulario] = useState<'nueva' | Marca | null>(null)

  const cambiarActiva = useMutation({
    mutationFn: async ({ marca, activa }: { marca: Marca; activa: boolean }) => {
      const { error } = await supabase.from('marcas').update({ activa }).eq('id', marca.id).select('id').single()
      if (error) throw error
    },
    onSuccess: (_, { marca, activa }) => {
      toast.success(activa ? `${marca.nombre} vuelve a la lista` : `${marca.nombre} ya no aparece en la lista`)
      return queryClient.invalidateQueries({ queryKey: consultaMarcas.queryKey })
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const botonNueva = (
    <Button className="h-12 px-6" onClick={() => setFormulario('nueva')}>
      <Plus aria-hidden />
      Nueva marca
    </Button>
  )

  let lista
  if (marcas.data === undefined) {
    lista = marcas.isError ? (
      <ListaError error={marcas.error} reintentar={() => void marcas.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (marcas.data.length === 0) {
    lista = (
      <PantallaMensaje icono={Tag} titulo="Todavía no hay marcas" acciones={botonNueva}>
        Registra las marcas de gorra que manejas.
      </PantallaMensaje>
    )
  } else {
    lista = (
      <ul className="space-y-3">
        {marcas.data.map((m) => (
          <li key={m.id}>
            <Card className="flex-row flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0 space-y-2">
                <p className="font-medium break-words">{m.nombre}</p>
                <EstadoActivo activo={m.activa} textos={['Activa', 'Inactiva']} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="h-11" aria-label={`Editar ${m.nombre}`} onClick={() => setFormulario(m)}>
                  <Pencil aria-hidden />
                  Editar
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  aria-label={`${m.activa ? 'Desactivar' : 'Activar'} ${m.nombre}`}
                  disabled={cambiarActiva.isPending && cambiarActiva.variables.marca.id === m.id}
                  onClick={() => cambiarActiva.mutate({ marca: m, activa: !m.activa })}
                >
                  <Power aria-hidden />
                  {m.activa ? 'Desactivar' : 'Activar'}
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="space-y-4 lg:space-y-6">
      <EncabezadoPagina titulo="Marcas de gorra" accion={botonNueva} />
      {lista}
      {formulario && (
        <FormularioMarca marca={formulario === 'nueva' ? null : formulario} onCerrar={() => setFormulario(null)} />
      )}
    </div>
  )
}

function FormularioMarca({ marca, onCerrar }: { marca: Marca | null; onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const [nombre, setNombre] = useState(marca?.nombre ?? '')

  const guardar = useMutation({
    mutationFn: async () => {
      const datos = { nombre: nombre.trim() }
      const tabla = supabase.from('marcas')
      const { error } = marca
        ? await tabla.update(datos).eq('id', marca.id).select('id').single()
        : await tabla.insert(datos)
      if (error?.code === '23505') throw new ErrorUsuario('Esa marca ya está en la lista. Si no aparece al capturar, actívala')
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success(marca ? 'Cambios guardados' : `Se agregó la marca ${nombre.trim()}`)
      onCerrar()
      await queryClient.invalidateQueries({ queryKey: consultaMarcas.queryKey })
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
          <DialogTitle>{marca ? 'Editar marca' : 'Nueva marca'}</DialogTitle>
          <DialogDescription>
            {marca ? 'Los pedidos ya guardados conservan el nombre anterior.' : 'Aparecerá en la lista al capturar gorras.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="space-y-4">
          <Campo etiqueta="Nombre">
            {(a) => (
              <Input
                {...a}
                required
                pattern=".*\S.*"
                title="Escribe el nombre"
                maxLength={40}
                autoComplete="off"
                className="h-11"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            )}
          </Campo>
          <MensajeError mensaje={guardar.error ? mensajeError(guardar.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : marca ? 'Guardar cambios' : 'Agregar marca'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
