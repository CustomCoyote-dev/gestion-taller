import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookImage, Ellipsis, ImagePlus, Images, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { BarraFiltros } from '@/components/barra-filtros'
import { TarjetasModelo, useFiltrosCatalogo } from '@/components/catalogo-visual'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { usePerfil } from '@/contexts/auth-context'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { agruparPorModelo } from '@/lib/catalogo'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { FormularioFoto } from '@/pages/catalogo-fotos/formulario-foto'
import { SubirVarias } from '@/pages/catalogo-fotos/subir-varias'
import { VistaModelo } from '@/pages/catalogo-fotos/vista-modelo'
import type { FotoCatalogo } from '@/types/database'

export default function PaginaCatalogoFotos() {
  const esAdmin = usePerfil().rol === 'admin'
  const queryClient = useQueryClient()
  const catalogo = useCatalogoFotos()
  const [viendo, setViendo] = useState<{ clave: string; foto: string } | null>(null)
  const [formulario, setFormulario] = useState<'nueva' | FotoCatalogo | null>(null)
  const [enLote, setEnLote] = useState(false)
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

  const modelos = agruparPorModelo(catalogo.data ?? [])
  const filtros = useFiltrosCatalogo(modelos)
  const abierto = viendo && modelos.find((m) => m.clave === viendo.clave)

  const menu = (f: FotoCatalogo) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-11 shrink-0" aria-label={`Acciones de ${f.nombre}`}>
          <Ellipsis className="size-5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem className="min-h-12 text-base" onSelect={() => setFormulario(f)}>
          <Pencil aria-hidden />
          Editar foto
        </DropdownMenuItem>
        {esAdmin && (
          <DropdownMenuItem
            variant="destructive"
            className="min-h-12 text-base"
            disabled={eliminar.isPending && eliminar.variables.id === f.id}
            onSelect={() => setPorEliminar(f)}
          >
            <Trash2 aria-hidden />
            Eliminar foto
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const botones = (
    <>
      <Button variant="outline" className="h-11 bg-card" aria-label="Subir varias fotos" onClick={() => setEnLote(true)}>
        <Images aria-hidden />
        <span className="max-sm:hidden">Subir varias fotos</span>
        <span className="sm:hidden">Subir varias</span>
      </Button>
      <Button className="h-11" onClick={() => setFormulario('nueva')}>
        <ImagePlus aria-hidden />
        Agregar foto
      </Button>
    </>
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
      <PantallaMensaje icono={BookImage} titulo="Todavía no hay fotos" acciones={botones}>
        Guarda aquí tus productos para reutilizar su foto en los pedidos.
      </PantallaMensaje>
    )
  } else {
    lista = (
      <>
        <div className="space-y-2">
          {filtros.tipos}
          {filtros.marcas}
        </div>
        <TarjetasModelo
          encontrados={filtros.encontrados}
          className="xl:grid-cols-4"
          onElegir={(m, foto) => setViendo({ clave: m.clave, foto: foto.id })}
          onLimpiar={filtros.limpiar}
          // Con varias fotos, se abre el modelo y el menú es de la que se está viendo.
          menu={(m) => m.fotos.length === 1 && menu(m.portada)}
        />
      </>
    )
  }

  return (
    <div className="space-y-3">
      <EncabezadoPagina titulo="Catálogo" accion={botones} />
      <BarraFiltros textoBusqueda="Modelo, marca o color" busqueda={filtros.busqueda} onBusqueda={filtros.setBusqueda} />
      {lista}
      {abierto && <VistaModelo key={abierto.clave} modelo={abierto} inicial={viendo.foto} menu={menu} onCerrar={() => setViendo(null)} />}
      {formulario && (
        <FormularioFoto foto={formulario === 'nueva' ? null : formulario} onCerrar={() => setFormulario(null)} />
      )}
      {enLote && <SubirVarias onCerrar={() => setEnLote(false)} />}
      <ConfirmarEliminar
        nombre={porEliminar?.nombre ?? null}
        descripcion="Ya no se podrá elegir en pedidos nuevos. Los pedidos que la usan la conservan."
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
      />
    </div>
  )
}
