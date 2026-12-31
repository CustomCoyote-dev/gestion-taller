import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Ellipsis, Mail, Palette, Pencil, Phone, SearchX, StickyNote, Trash2, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { BarraFiltros } from '@/components/barra-filtros'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { NombreCliente } from '@/components/nombre-cliente'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { usePerfil } from '@/contexts/auth-context'
import { useClientes } from '@/hooks/use-clientes'
import { clienteEnLinea, coincideCliente, nombreCliente } from '@/lib/clientes'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { FormularioCliente } from '@/pages/clientes/formulario-cliente'
import type { Cliente } from '@/types/database'

export default function PaginaClientes() {
  const { rol } = usePerfil()
  const esAdmin = rol === 'admin'
  const puedeEditar = esAdmin || rol === 'tienda'
  const queryClient = useQueryClient()
  const clientes = useClientes()
  const [busqueda, setBusqueda] = useState('')
  const [formulario, setFormulario] = useState<'nuevo' | Cliente | null>(null)
  const [porEliminar, setPorEliminar] = useState<Cliente | null>(null)

  const eliminar = useMutation({
    mutationFn: async (cliente: Cliente) => {
      const { error } = await supabase
        .from('clientes')
        .update({ eliminado_en: new Date().toISOString() })
        .eq('id', cliente.id)
        .select('id')
        .single()
      if (error) throw error
    },
    onSuccess: (_, cliente) => {
      toast.success(`Se eliminó a ${nombreCliente(cliente)}`)
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['clientes'] }),
        queryClient.invalidateQueries({ queryKey: ['disenos'] }),
      ])
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const visibles = (clientes.data ?? []).filter((c) => coincideCliente(c, busqueda))
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  const botonNuevo = puedeEditar && (
    <Button className="h-11" onClick={() => setFormulario('nuevo')}>
      <UserPlus aria-hidden />
      Nuevo cliente
    </Button>
  )

  let lista
  if (clientes.data === undefined) {
    lista = clientes.isError ? (
      <ListaError error={clientes.error} reintentar={() => void clientes.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (clientes.data.length === 0) {
    lista = (
      <PantallaMensaje icono={Users} titulo="Todavía no hay clientes" acciones={botonNuevo}>
        {puedeEditar ? 'Registra al primero para empezar a guardar sus diseños.' : 'Tienda o un administrador los registra.'}
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún cliente coincide"
        acciones={
          <Button variant="outline" className="h-12 px-6" onClick={() => setBusqueda('')}>
            Quitar búsqueda
          </Button>
        }
      >
        Prueba con otra empresa, contacto o teléfono.
      </PantallaMensaje>
    )
  } else {
    lista = (
      <>
        <ul className="space-y-3">
          {mostrados.map((c) => (
            <li key={c.id}>
              <Card className="flex-row flex-wrap items-start justify-between gap-4 p-4">
                <div className="min-w-0 flex-1 basis-64 space-y-2">
                  <NombreCliente cliente={c} />
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {c.telefono && (
                      <a href={`tel:${c.telefono}`} className="inline-flex items-center gap-1.5 hover:underline">
                        <Phone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        {c.telefono}
                      </a>
                    )}
                    {c.correo && (
                      <a href={`mailto:${c.correo}`} className="inline-flex min-w-0 items-center gap-1.5 hover:underline">
                        <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 break-all">{c.correo}</span>
                      </a>
                    )}
                  </div>
                  {c.notas_generales && (
                    <p className="flex gap-1.5 text-sm text-muted-foreground">
                      <StickyNote className="mt-0.5 size-4 shrink-0" aria-label="Notas" />
                      <span className="min-w-0 break-words whitespace-pre-line">{c.notas_generales}</span>
                    </p>
                  )}
                  {c.es_taller && (
                    <p className="text-sm text-muted-foreground">Sus diseños se pueden usar en el pedido de cualquier cliente.</p>
                  )}
                  {esAdmin && c.credito_autorizado && <Badge variant="secondary">Crédito autorizado</Badge>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="h-11">
                    <Link to={`/boveda?cliente=${c.id}`}>
                      <Palette aria-hidden />
                      Diseños
                    </Link>
                  </Button>
                  {puedeEditar && (
                    <Button variant="outline" className="h-11" onClick={() => setFormulario(c)}>
                      <Pencil aria-hidden />
                      Editar
                    </Button>
                  )}
                  {esAdmin && !c.es_taller && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="size-11" aria-label={`Más acciones de ${nombreCliente(c)}`}>
                          <Ellipsis className="size-5" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          variant="destructive"
                          className="min-h-12 text-base"
                          disabled={eliminar.isPending && eliminar.variables.id === c.id}
                          onSelect={() => setPorEliminar(c)}
                        >
                          <Trash2 aria-hidden />
                          Eliminar cliente
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
        {botonMas}
      </>
    )
  }

  return (
    <div className="space-y-3">
      <EncabezadoPagina titulo="Clientes" accion={botonNuevo} />
      <BarraFiltros textoBusqueda="Empresa, contacto o teléfono" busqueda={busqueda} onBusqueda={setBusqueda} />
      {lista}

      {formulario && (
        <FormularioCliente cliente={formulario === 'nuevo' ? null : formulario} onCerrar={() => setFormulario(null)} />
      )}
      <ConfirmarEliminar
        nombre={porEliminar && clienteEnLinea(porEliminar)}
        descripcion="Dejará de aparecer en las listas y sus diseños se ocultarán de la bóveda. La información no se borra de la base de datos."
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
      />
    </div>
  )
}
