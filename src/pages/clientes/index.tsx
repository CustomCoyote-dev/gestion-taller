import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Mail, MapPin, Palette, Pencil, Phone, SearchX, StickyNote, Trash2, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente, useClientes } from '@/hooks/use-clientes'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { sinAcentos } from '@/lib/texto'
import { FormularioCliente } from '@/pages/clientes/formulario-cliente'
import type { Cliente } from '@/types/database'

function coincide(cliente: Cliente, busqueda: string): boolean {
  const buscado = sinAcentos(busqueda.trim())
  if ([cliente.nombre_contacto, cliente.nombre_empresa].some((t) => t && sinAcentos(t).includes(buscado))) return true
  // Teléfono: "5512" encuentra "55 1234 5678", se haya escrito como sea.
  const digitos = buscado.replace(/[\s()+.-]/g, '')
  return /^\d+$/.test(digitos) && (cliente.telefono ?? '').replace(/\D/g, '').includes(digitos)
}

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
      toast.success(`Se eliminó a ${cliente.nombre_contacto}`)
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['clientes'] }),
        queryClient.invalidateQueries({ queryKey: ['disenos'] }),
      ])
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const visibles = (clientes.data ?? []).filter((c) => coincide(c, busqueda))
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  const botonNuevo = puedeEditar && (
    <Button className="h-12 px-6" onClick={() => setFormulario('nuevo')}>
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
        Prueba con otro nombre, empresa o teléfono.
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
                  <div>
                    <p className="font-medium break-words">{c.nombre_contacto}</p>
                    {c.nombre_empresa && <p className="text-sm break-words text-muted-foreground">{c.nombre_empresa}</p>}
                  </div>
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
                  {c.direccion_entrega && (
                    <p className="flex gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0" aria-label="Dirección de entrega" />
                      <span className="min-w-0 break-words whitespace-pre-line">{c.direccion_entrega}</span>
                    </p>
                  )}
                  {c.notas_generales && (
                    <p className="flex gap-1.5 text-sm text-muted-foreground">
                      <StickyNote className="mt-0.5 size-4 shrink-0" aria-label="Notas" />
                      <span className="min-w-0 break-words whitespace-pre-line">{c.notas_generales}</span>
                    </p>
                  )}
                  {(c.requiere_factura || (esAdmin && c.credito_autorizado)) && (
                    <div className="flex flex-wrap gap-2">
                      {c.requiere_factura && <Badge variant="secondary">Requiere factura</Badge>}
                      {esAdmin && c.credito_autorizado && <Badge variant="secondary">Crédito autorizado</Badge>}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="h-11">
                    <Link to={`/boveda?cliente=${c.id}`}>
                      <Palette aria-hidden />
                      Ver bóveda
                    </Link>
                  </Button>
                  {puedeEditar && (
                    <Button variant="outline" className="h-11" onClick={() => setFormulario(c)}>
                      <Pencil aria-hidden />
                      Editar
                    </Button>
                  )}
                  {esAdmin && (
                    <Button
                      variant="outline"
                      className="h-11 text-destructive"
                      disabled={eliminar.isPending && eliminar.variables.id === c.id}
                      onClick={() => setPorEliminar(c)}
                    >
                      <Trash2 aria-hidden />
                      Eliminar
                    </Button>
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
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Clientes"
        descripcion={puedeEditar ? 'Datos de contacto y entrega.' : 'Datos de contacto y entrega (solo consulta).'}
        accion={botonNuevo}
      />
      <Input
        type="search"
        aria-label="Buscar por contacto, empresa o teléfono"
        placeholder="Buscar por contacto, empresa o teléfono"
        className="h-11"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />

      {lista}

      {formulario && (
        <FormularioCliente cliente={formulario === 'nuevo' ? null : formulario} onCerrar={() => setFormulario(null)} />
      )}
      <ConfirmarEliminar
        nombre={porEliminar && nombreCliente(porEliminar)}
        descripcion="Dejará de aparecer en las listas y sus diseños se ocultarán de la bóveda. La información no se borra de la base de datos."
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
      />
    </div>
  )
}
