import { useMutation } from '@tanstack/react-query'
import { ImagePlus, Palette, Pencil, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { BarraFiltros } from '@/components/barra-filtros'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { GaleriaDisenos } from '@/components/galeria-disenos'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { EncabezadoPagina, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { useClientesDeBoveda } from '@/hooks/use-clientes'
import { useDisenos, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { clienteEnLinea, contactoCliente, nombreCliente } from '@/lib/clientes'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { tagsUsados } from '@/lib/tags'
import { sinAcentos } from '@/lib/texto'
import { Carpetas, ordenarCarpetas, type Carpeta } from '@/pages/boveda/carpetas'
import { DetalleDiseno } from '@/pages/boveda/detalle-diseno'
import { DialogoTag } from '@/pages/boveda/dialogo-tag'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'

const porNombre = (a: DisenoConDetalle, b: DisenoConDetalle) => a.nombre_diseno.localeCompare(b.nombre_diseno, 'es', { numeric: true })

/** Una carpeta por cliente, y un buscador que también encuentra diseños por su nombre o tag. */
export default function PaginaBoveda() {
  const { rol } = usePerfil()
  const esAdmin = rol === 'admin'
  // El operario consulta y descarga: nada de crear, editar ni eliminar.
  const soloConsulta = rol === 'operario'
  const refrescar = useRefrescarBoveda()
  const disenos = useDisenos()
  const clientes = useClientesDeBoveda()
  const [parametros, setParametros] = useSearchParams()
  const clienteId = parametros.get('cliente') ?? ''
  const enCarpeta = clienteId !== ''
  const [busqueda, setBusqueda] = useState('')
  const [editandoTag, setEditandoTag] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<'nuevo' | DisenoConDetalle | null>(null)
  const [detalleId, setDetalleId] = useState<string | null>(null)
  const [porEliminar, setPorEliminar] = useState<DisenoConDetalle | null>(null)

  const eliminar = useMutation({
    mutationFn: async (diseno: DisenoConDetalle) => {
      const { error } = await supabase
        .from('disenos_boveda')
        .update({ eliminado_en: new Date().toISOString() })
        .eq('id', diseno.id)
        .select('id')
        .single()
      if (error) throw error
    },
    onSuccess: (_, diseno) => {
      toast.success(`Se eliminó ${diseno.nombre_diseno}`)
      return refrescar()
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  // Al entrar o salir de una carpeta se empieza sin búsqueda.
  const [lugarVisto, setLugarVisto] = useState(clienteId)
  if (clienteId !== lugarVisto) {
    setLugarVisto(clienteId)
    setBusqueda('')
  }

  const buscado = sinAcentos(busqueda.trim())
  const todos = disenos.data ?? []
  const tags = tagsUsados(todos)
  const deCarpeta = todos.filter((d) => !enCarpeta || d.cliente_id === clienteId)
  const coincide = (d: DisenoConDetalle) => sinAcentos([d.nombre_diseno, ...d.tags].join(' ')).includes(buscado)

  // Siempre a la vista, aunque esté vacía: es donde se guardan los diseños propios.
  const taller = clientes.data?.find((c) => c.es_taller)
  const carpetas = enCarpeta
    ? []
    : ordenarCarpetas(
        [...new Set([...(taller ? [taller.id] : []), ...todos.map((d) => d.cliente_id)])]
          .map((clave): Carpeta => {
            const suyos = todos.filter((d) => d.cliente_id === clave)
            return {
              clave,
              cliente: suyos[0]?.clientes ?? taller!,
              a: `/boveda?cliente=${clave}`,
              disenos: suyos,
              primero: clave === taller?.id,
            }
          })
          .filter((c) => sinAcentos(clienteEnLinea(c.cliente)).includes(buscado)),
      )
  // Fuera de una carpeta solo al buscar: quien busca puede no recordar de qué cliente era.
  const visibles = enCarpeta || buscado ? deCarpeta.filter(coincide).sort(porNombre) : []
  // Escribir un tag completo es la forma de corregirlo en todos sus diseños.
  const tag = soloConsulta || enCarpeta ? undefined : tags.find((t) => sinAcentos(t) === buscado)

  const cliente = clientes.data?.find((c) => c.id === clienteId)
  const tituloCarpeta = cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando…' : 'Cliente no disponible'
  // Se toma de la lista (no una copia) para que refleje cada cambio.
  const detalle = disenos.data?.find((d) => d.id === detalleId)

  const botonNuevo = !soloConsulta && (
    <Button className="h-11" aria-label="Nuevo diseño" onClick={() => setFormulario('nuevo')}>
      <ImagePlus aria-hidden />
      {/* En celular, el nombre de la carpeta necesita ese espacio. */}
      <span className={enCarpeta ? 'hidden sm:inline' : undefined}>Nuevo diseño</span>
    </Button>
  )

  let lista
  if (disenos.data === undefined) {
    lista = disenos.isError ? (
      <ListaError error={disenos.error} reintentar={() => void disenos.refetch()} />
    ) : (
      <div role="status" aria-label="Cargando" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 rounded-xl" />
        ))}
      </div>
    )
  } else if (disenos.data.length === 0 || (cliente && deCarpeta.length === 0)) {
    lista = (
      <PantallaMensaje
        icono={Palette}
        titulo={
          disenos.data.length === 0
            ? 'La bóveda está vacía'
            : cliente?.es_taller
              ? 'El taller todavía no tiene diseños propios'
              : 'Este cliente todavía no tiene diseños'
        }
        acciones={botonNuevo}
      >
        {soloConsulta ? 'Tienda o un administrador suben los logos.' : cliente?.es_taller ? 'Los que guardes aquí se podrán usar en el pedido de cualquier cliente.' : 'Guarda un logo para tener sus versiones siempre a la mano.'}
      </PantallaMensaje>
    )
  } else if (carpetas.length + visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Nada coincide"
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => (buscado ? setBusqueda('') : setParametros({}, { replace: true }))}
          >
            {buscado ? 'Quitar búsqueda' : 'Ver todos los clientes'}
          </Button>
        }
      >
        Prueba con otro cliente, diseño o tag.
      </PantallaMensaje>
    )
  } else if (enCarpeta) {
    lista = <GaleriaDisenos key={clienteId} buscador={false} disenos={visibles} onElegir={setDetalleId} />
  } else {
    lista = (
      <div className="space-y-6">
        {carpetas.length > 0 && <Carpetas carpetas={carpetas} />}
        {visibles.length > 0 && (
          <section className="space-y-3">
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h2 className="font-semibold">Diseños</h2>
              {tag && (
                <Button variant="outline" className="h-11 min-w-0" onClick={() => setEditandoTag(tag)}>
                  <Pencil aria-hidden />
                  <span className="truncate">Editar tag {tag}</span>
                </Button>
              )}
            </div>
            <GaleriaDisenos conCliente buscador={false} disenos={visibles} onElegir={setDetalleId} />
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {enCarpeta ? (
        <EncabezadoDetalle
          volverA="/boveda"
          textoVolver="Volver a los clientes"
          titulo={tituloCarpeta}
          insignias={
            contactoCliente(cliente) && (
              <span className="w-full text-sm break-words text-muted-foreground">{contactoCliente(cliente)}</span>
            )
          }
          accion={
            <>
              {botonNuevo}
              <MenuUsuario />
            </>
          }
        />
      ) : (
        <EncabezadoPagina titulo="Bóveda" accion={botonNuevo} />
      )}
      <BarraFiltros textoBusqueda={enCarpeta ? 'Diseño o tag' : 'Cliente, diseño o tag'} busqueda={busqueda} onBusqueda={setBusqueda} />
      {lista}

      {formulario && (
        <FormularioDiseno
          diseno={formulario === 'nuevo' ? null : formulario}
          clienteInicial={cliente ? clienteId : ''}
          onCerrar={() => setFormulario(null)}
        />
      )}
      {detalle && (
        <DetalleDiseno
          key={detalle.id}
          diseno={detalle}
          onCerrar={() => setDetalleId(null)}
          acciones={
            !soloConsulta && (
              <>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => {
                    // Uno u otro, nunca encimados.
                    setDetalleId(null)
                    setFormulario(detalle)
                  }}
                >
                  <Pencil aria-hidden />
                  Editar
                </Button>
                {esAdmin && (
                  <Button
                    variant="destructive"
                    className="h-11"
                    onClick={() => {
                      setDetalleId(null)
                      setPorEliminar(detalle)
                    }}
                  >
                    <Trash2 aria-hidden />
                    Eliminar diseño
                  </Button>
                )}
              </>
            )
          }
        />
      )}
      {editandoTag && (
        <DialogoTag
          tag={editandoTag}
          cantidad={todos.filter((d) => d.tags.includes(editandoTag)).length}
          existentes={tags}
          onListo={(nuevo) => {
            setEditandoTag(null)
            setBusqueda(nuevo ?? '')
          }}
          onCerrar={() => setEditandoTag(null)}
        />
      )}
      <ConfirmarEliminar
        nombre={porEliminar?.nombre_diseno ?? null}
        descripcion="Dejará de aparecer en la bóveda para todos. Sus versiones y archivos se conservan en la base de datos."
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
      />
    </div>
  )
}
