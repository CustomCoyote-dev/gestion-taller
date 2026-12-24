import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Power, Store } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { ConfirmarDesactivar } from '@/components/confirmar-desactivar'
import { EstadoActivo } from '@/components/estado-activo'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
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
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { consultaSucursales, useSucursales } from '@/hooks/use-sucursales'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_TIPO_SUCURSAL } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import type { Sucursal, TipoSucursal } from '@/types/database'

export default function PaginaSucursales() {
  const queryClient = useQueryClient()
  const sucursales = useSucursales()
  const [formulario, setFormulario] = useState<'nueva' | Sucursal | null>(null)
  const [porDesactivar, setPorDesactivar] = useState<Sucursal | null>(null)

  const cambiarActiva = useMutation({
    mutationFn: async ({ sucursal, activa }: { sucursal: Sucursal; activa: boolean }) => {
      const { error } = await supabase
        .from('sucursales')
        .update({ activa })
        .eq('id', sucursal.id)
        .select('id')
        .single()
      if (error) throw error
    },
    onSuccess: (_, { sucursal, activa }) => {
      toast.success(`${sucursal.nombre} quedó ${activa ? 'activa' : 'inactiva'}`)
      return queryClient.invalidateQueries({ queryKey: consultaSucursales.queryKey })
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const botonNueva = (
    <Button className="h-12 px-6" onClick={() => setFormulario('nueva')}>
      <Plus aria-hidden />
      Nueva sucursal
    </Button>
  )

  let lista
  if (sucursales.data === undefined) {
    lista = sucursales.isError ? (
      <ListaError error={sucursales.error} reintentar={() => void sucursales.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (sucursales.todas.length === 0) {
    lista = (
      <PantallaMensaje icono={Store} titulo="Todavía no hay sucursales" acciones={botonNueva}>
        Registra la sucursal principal de tu taller.
      </PantallaMensaje>
    )
  } else {
    lista = (
      <ul className="space-y-3">
        {sucursales.todas.map((s) => {
          // Siempre debe quedar una activa: es la que se asigna por defecto.
          const unicaActiva = sucursales.porDefecto?.id === s.id
          const guardando = cambiarActiva.isPending && cambiarActiva.variables.sucursal.id === s.id
          return (
            <li key={s.id}>
              <Card className="flex-row flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 space-y-2">
                  <p className="font-medium break-words">{s.nombre}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{ETIQUETA_TIPO_SUCURSAL[s.tipo]}</Badge>
                    <EstadoActivo activo={s.activa} textos={['Activa', 'Inactiva']} />
                  </div>
                  {(s.direccion || s.telefono) && (
                    <p className="text-sm break-words text-muted-foreground">
                      {[s.direccion, s.telefono].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {unicaActiva && (
                    <p className="text-sm text-muted-foreground">
                      Es la única activa: se asigna automáticamente y no se puede desactivar.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="h-11" onClick={() => setFormulario(s)}>
                    <Pencil aria-hidden />
                    Editar
                  </Button>
                  {!unicaActiva && (
                    <Button
                      variant="outline"
                      className="h-11"
                      disabled={guardando}
                      onClick={() =>
                        s.activa ? setPorDesactivar(s) : cambiarActiva.mutate({ sucursal: s, activa: true })
                      }
                    >
                      <Power aria-hidden />
                      {s.activa ? 'Desactivar' : 'Activar'}
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Sucursales" descripcion="Locales donde se vende o se produce." accion={botonNueva} />
      {lista}
      {formulario && (
        <FormularioSucursal
          sucursal={formulario === 'nueva' ? null : formulario}
          onCerrar={() => setFormulario(null)}
        />
      )}
      <ConfirmarDesactivar
        nombre={porDesactivar?.nombre ?? null}
        descripcion="Ya no se podrá elegir en registros nuevos. Los usuarios y pedidos que la usan la conservan."
        onCerrar={() => setPorDesactivar(null)}
        onConfirmar={() => porDesactivar && cambiarActiva.mutate({ sucursal: porDesactivar, activa: false })}
      />
    </div>
  )
}

function FormularioSucursal({ sucursal, onCerrar }: { sucursal: Sucursal | null; onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const [nombre, setNombre] = useState(sucursal?.nombre ?? '')
  const [tipo, setTipo] = useState<TipoSucursal>(sucursal?.tipo ?? 'mixta')
  const [direccion, setDireccion] = useState(sucursal?.direccion ?? '')
  const [telefono, setTelefono] = useState(sucursal?.telefono ?? '')

  const guardar = useMutation({
    mutationFn: async () => {
      const datos = {
        nombre: nombre.trim(),
        tipo,
        direccion: direccion.trim() || null,
        telefono: telefono.trim() || null,
      }
      const tabla = supabase.from('sucursales')
      const { error } = sucursal
        ? await tabla.update(datos).eq('id', sucursal.id).select('id').single()
        : await tabla.insert(datos)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success(sucursal ? 'Cambios guardados' : `Se creó la sucursal ${nombre.trim()}`)
      onCerrar()
      await queryClient.invalidateQueries({ queryKey: consultaSucursales.queryKey })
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
          <DialogTitle>{sucursal ? 'Editar sucursal' : 'Nueva sucursal'}</DialogTitle>
          <DialogDescription>
            Con dos o más sucursales activas, la app pedirá elegir una en los formularios.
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
                className="h-11"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Tipo">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoSucursal)}
              >
                {Object.entries(ETIQUETA_TIPO_SUCURSAL).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta="Dirección (opcional)">
            {(a) => <Input {...a} className="h-11" value={direccion} onChange={(e) => setDireccion(e.target.value)} />}
          </Campo>
          <Campo etiqueta="Teléfono (opcional)">
            {(a) => (
              <Input
                {...a}
                type="tel"
                className="h-11"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            )}
          </Campo>
          <MensajeError mensaje={guardar.error ? mensajeError(guardar.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : sucursal ? 'Guardar cambios' : 'Crear sucursal'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
