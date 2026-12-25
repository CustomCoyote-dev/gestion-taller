import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookImage, ImagePlus, Pencil, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { usePerfil } from '@/contexts/auth-context'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { sinAcentos } from '@/lib/texto'
import { FormularioFoto } from '@/pages/catalogo-fotos/formulario-foto'
import type { FotoCatalogo } from '@/types/database'

export default function PaginaCatalogoFotos() {
  const esAdmin = usePerfil().rol === 'admin'
  const queryClient = useQueryClient()
  const catalogo = useCatalogoFotos()
  const [busqueda, setBusqueda] = useState('')
  const [formulario, setFormulario] = useState<'nueva' | FotoCatalogo | null>(null)
  const [porEliminar, setPorEliminar] = useState<FotoCatalogo | null>(null)

  const eliminar = useMutation({
    // Solo se oculta: los pedidos que ya usan la foto la siguen mostrando.
    mutationFn: async (foto: FotoCatalogo) => {
      const { error } = await supabase
        .from('catalogo_fotos')
        .update({ eliminado_en: new Date().toISOString() })
        .eq('id', foto.id)
        .select('id')
        .single()
      if (error) throw error
    },
    onSuccess: (_, foto) => {
      toast.success(`Se eliminó ${foto.nombre}`)
      return queryClient.invalidateQueries({ queryKey: ['catalogo-fotos'] })
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const buscado = sinAcentos(busqueda.trim())
  const visibles = (catalogo.data ?? []).filter((f) => sinAcentos(`${f.nombre} ${f.tipo_producto}`).includes(buscado))
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  const botonNueva = (
    <Button className="h-12 px-6" onClick={() => setFormulario('nueva')}>
      <ImagePlus aria-hidden />
      Agregar foto
    </Button>
  )

  let lista
  if (catalogo.data === undefined) {
    lista = catalogo.isError ? (
      <ListaError error={catalogo.error} reintentar={() => void catalogo.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (catalogo.data.length === 0) {
    lista = (
      <PantallaMensaje icono={BookImage} titulo="Todavía no hay fotos" acciones={botonNueva}>
        Guarda aquí tus productos para reutilizar su foto en los pedidos.
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ninguna foto coincide"
        acciones={
          <Button variant="outline" className="h-12 px-6" onClick={() => setBusqueda('')}>
            Quitar búsqueda
          </Button>
        }
      />
    )
  } else {
    lista = (
      <>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {mostrados.map((f) => (
            <li key={f.id} className="min-w-0">
              <Card className="h-full gap-3 p-3">
                <Miniatura ruta={f.foto_path} alt={`Foto de ${f.nombre}`} className="aspect-square w-full" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-medium break-words">{f.nombre}</h2>
                  <p className="text-sm text-muted-foreground">{f.tipo_producto}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="h-11 min-w-0 flex-1"
                    aria-label={`Editar ${f.nombre}`}
                    onClick={() => setFormulario(f)}
                  >
                    <Pencil aria-hidden />
                    Editar
                  </Button>
                  {esAdmin && (
                    <Button
                      variant="outline"
                      className="size-11 text-destructive"
                      aria-label={`Eliminar ${f.nombre}`}
                      disabled={eliminar.isPending && eliminar.variables.id === f.id}
                      onClick={() => setPorEliminar(f)}
                    >
                      <Trash2 aria-hidden />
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
      <EncabezadoPagina titulo="Catálogo de fotos" descripcion="Productos del taller." accion={botonNueva} />
      <Input
        type="search"
        aria-label="Buscar por nombre o tipo de producto"
        placeholder="Buscar foto"
        className="h-11"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
      {lista}
      {formulario && (
        <FormularioFoto foto={formulario === 'nueva' ? null : formulario} onCerrar={() => setFormulario(null)} />
      )}
      <ConfirmarEliminar
        nombre={porEliminar?.nombre ?? null}
        descripcion="Ya no se podrá elegir en pedidos nuevos. Los pedidos que la usan la conservan."
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
      />
    </div>
  )
}
