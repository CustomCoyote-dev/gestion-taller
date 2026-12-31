import { useMutation } from '@tanstack/react-query'
import { ChevronRight, CircleCheck, ImagePlus, Palette, Pencil, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { BarraFiltros } from '@/components/barra-filtros'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { faltaPonchado, GaleriaDisenos } from '@/components/galeria-disenos'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { EncabezadoPagina, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { useClientesDeBoveda } from '@/hooks/use-clientes'
import { useDisenos, usePorPonchar, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { clienteEnLinea, contactoCliente, nombreCliente } from '@/lib/clientes'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { tagsUsados } from '@/lib/tags'
import { plural, sinAcentos } from '@/lib/texto'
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
  const porPonchar = usePorPonchar()
  const [parametros, setParametros] = useSearchParams()
  const clienteId = parametros.get('cliente') ?? ''
  const enCarpeta = clienteId !== ''
  const enPonchado = !enCarpeta && parametros.get('ver') === 'ponchado'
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
  const lugar = enPonchado ? 'ponchado' : clienteId
  const [lugarVisto, setLugarVisto] = useState(lugar)
  if (lugar !== lugarVisto) {
    setLugarVisto(lugar)
    setBusqueda('')
  }

  const buscado = sinAcentos(busqueda.trim())
  const todos = disenos.data ?? []
  const tags = tagsUsados(todos)
  const deCarpeta = todos.filter((d) => !enCarpeta || d.cliente_id === clienteId)
  const coincide = (d: DisenoConDetalle) => sinAcentos([d.nombre_diseno, ...d.tags].join(' ')).includes(buscado)

  // El que lleva más tiempo esperando, primero.
  const sinPonchado = todos.filter(faltaPonchado).sort((a, b) => a.creado_en.localeCompare(b.creado_en))

  const esperados = (porPonchar.data ?? []).flatMap((x) => sinPonchado.find((d) => d.id === x.diseno_id) ?? [])
  const urgentes = new Set(porPonchar.data?.filter((x) => x.urgente).map((x) => x.diseno_id))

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
  } else if (enPonchado) {
    const grupos = [
      { titulo: 'Los espera un pedido', disenos: esperados.filter(coincide) },
      {
        // Sin saber cuáles espera un pedido, no se afirma que estos no.
        titulo: porPonchar.data ? 'Sin pedido aprobado' : 'Diseños',
        disenos: sinPonchado.filter((d) => coincide(d) && !esperados.includes(d)),
      },
    ].filter((g) => g.disenos.length > 0)
    lista =
      grupos.length > 0 ? (
        <div className="space-y-6">
          {porPonchar.isError && !porPonchar.data && (
            <ListaError error={porPonchar.error} reintentar={() => void porPonchar.refetch()} />
          )}
          {grupos.map((g) => (
            <section key={g.titulo} aria-label={g.titulo} className="space-y-3">
              <h2 className="font-semibold">
                {g.titulo} ({g.disenos.length})
              </h2>
              <GaleriaDisenos conServicio buscador={false} disenos={g.disenos} urgentes={urgentes} onElegir={setDetalleId} />
            </section>
          ))}
        </div>
      ) : (
        <PantallaMensaje
          icono={buscado ? SearchX : CircleCheck}
          titulo={buscado ? 'Nada coincide' : 'No falta ningún ponchado'}
          acciones={
            buscado && (
              <Button variant="outline" className="h-12 px-6" onClick={() => setBusqueda('')}>
                Quitar búsqueda
              </Button>
            )
          }
        >
          {buscado ? 'Prueba con otro diseño o tag.' : 'Todos los diseños tienen su archivo de producción.'}
        </PantallaMensaje>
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
        {!buscado && sinPonchado.length > 0 && (
          <Link
            to="/boveda?ver=ponchado"
            className="flex min-h-12 items-center gap-2 rounded-xl border bg-card px-4 py-2 font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex-1">
              Falta ponchado: {plural(sinPonchado.length, 'diseño')}
              {esperados.length > 0 && (
                <span className="block text-sm font-normal text-red-800">
                  {esperados.length === 1 ? '1 lo espera un pedido' : `${esperados.length} los espera un pedido`}
                </span>
              )}
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        )}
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
      {enPonchado ? (
        <EncabezadoDetalle volverA="/boveda" textoVolver="Volver a la bóveda" titulo="Falta ponchado" accion={<MenuUsuario />} />
      ) : enCarpeta ? (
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
      <BarraFiltros textoBusqueda={enCarpeta || enPonchado ? 'Diseño o tag' : 'Cliente, diseño o tag'} busqueda={busqueda} onBusqueda={setBusqueda} />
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
