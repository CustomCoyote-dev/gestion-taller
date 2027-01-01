import { useMutation } from '@tanstack/react-query'
import { ChevronRight, CircleCheck, ImagePlus, Palette, Pencil, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { BarraFiltros } from '@/components/barra-filtros'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { faseDe, GaleriaDisenos } from '@/components/galeria-disenos'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { EncabezadoPagina, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { useClientesDeBoveda } from '@/hooks/use-clientes'
import { useDisenos, usePorPonchar, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { useRecordado } from '@/hooks/use-recordado'
import { clienteEnLinea, contactoCliente, nombreCliente } from '@/lib/clientes'
import { mensajeError } from '@/lib/errores'
import { supabase } from '@/lib/supabase'
import { tagsUsados } from '@/lib/tags'
import { plural, sinAcentos } from '@/lib/texto'
import { Carpetas, ordenarCarpetas, type Carpeta } from '@/pages/boveda/carpetas'
import { CLAVES_ORDEN, ControlesBoveda, type Orden } from '@/pages/boveda/controles-boveda'
import { DetalleDiseno } from '@/pages/boveda/detalle-diseno'
import { DialogoTag } from '@/pages/boveda/dialogo-tag'
import { EnPrueba } from '@/pages/boveda/en-prueba'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'

const COMPARAR: Record<Orden, (a: DisenoConDetalle, b: DisenoConDetalle) => number> = {
  nombre: (a, b) => a.nombre_diseno.localeCompare(b.nombre_diseno, 'es', { numeric: true }),
  recientes: (a, b) => b.creado_en.localeCompare(a.creado_en),
  antiguos: (a, b) => a.creado_en.localeCompare(b.creado_en),
}

/** Una carpeta por cliente, y un buscador que también encuentra diseños por su nombre o tag. */
export default function PaginaBoveda() {
  const { rol } = usePerfil()
  const esAdmin = rol === 'admin'
  // Taller crea diseños y sube versiones, pero no edita ni elimina el diseño.
  const puedeEditar = rol !== 'operario'
  const refrescar = useRefrescarBoveda()
  const disenos = useDisenos()
  const clientes = useClientesDeBoveda()
  const porPonchar = usePorPonchar()
  const [parametros, setParametros] = useSearchParams()
  const clienteId = parametros.get('cliente') ?? ''
  const enCarpeta = clienteId !== ''
  const enPonchado = !enCarpeta && parametros.get('ver') === 'ponchado'
  const tag = parametros.get('tag') ?? ''
  // Desde el aviso de un tag nuevo.
  const revisando = esAdmin && tag !== '' && parametros.has('revisar')
  const [orden, setOrden] = useRecordado('boveda-orden', CLAVES_ORDEN, 'nombre')
  const [busqueda, setBusqueda] = useState('')
  const [editandoTag, setEditandoTag] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<'nuevo' | DisenoConDetalle | null>(null)
  // En la dirección: el aviso de una prueba abre su diseño.
  const detalleId = parametros.get('diseno')
  const [subiendoId, setSubiendoId] = useState<string | null>(null)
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

  function setDetalleId(id: string | null, subir = false) {
    const p = new URLSearchParams(parametros)
    if (id) p.set('diseno', id)
    else p.delete('diseno')
    setSubiendoId(subir ? id : null)
    setParametros(p, { replace: true, preventScrollReset: true })
  }

  /** Conserva la carpeta o la lista en la que se está. */
  function filtrar(nuevo: string) {
    const p = new URLSearchParams(parametros)
    p.delete('revisar')
    if (nuevo) p.set('tag', nuevo)
    else p.delete('tag')
    setParametros(p, { replace: true })
  }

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
  const coincide = (d: DisenoConDetalle) =>
    (!tag || d.tags.includes(tag)) && sinAcentos([d.nombre_diseno, ...d.tags].join(' ')).includes(buscado)

  // El que lleva más tiempo esperando, primero.
  const sinPonchado = todos.filter((d) => faseDe(d) !== 'listo').sort((a, b) => a.creado_en.localeCompare(b.creado_en))

  const esperados = (porPonchar.data ?? []).flatMap((x) => sinPonchado.find((d) => d.id === x.diseno_id) ?? [])
  const urgentes = new Set(porPonchar.data?.filter((x) => x.urgente).map((x) => x.diseno_id))

  // Siempre a la vista, aunque esté vacía: es donde se guardan los diseños propios.
  const taller = clientes.data?.find((c) => c.es_taller)
  // Un tag junta diseños de varios clientes: se ven los diseños, no las carpetas.
  const carpetas = enCarpeta || tag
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
        orden,
        COMPARAR[orden],
      )
  // Fuera de una carpeta solo al buscar: quien busca puede no recordar de qué cliente era.
  const visibles = enCarpeta || buscado || tag ? deCarpeta.filter(coincide).sort(COMPARAR[orden]) : []
  // El que se está viendo, por filtro o por haberlo escrito completo, se puede cambiar en todos sus diseños.
  const tagEditable = esAdmin && !enCarpeta ? tags.find((t) => (tag ? t === tag : sinAcentos(t) === buscado)) : undefined
  const tagAbierto = editandoTag ?? (revisando ? tagEditable : undefined)

  const cliente = clientes.data?.find((c) => c.id === clienteId)
  const tituloCarpeta = cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando…' : 'Cliente no disponible'
  // Se toma de la lista (no una copia) para que refleje cada cambio.
  const detalle = disenos.data?.find((d) => d.id === detalleId)

  const botonNuevo = (
    <Button className="h-11" aria-label="Nuevo diseño" onClick={() => setFormulario('nuevo')}>
      <ImagePlus aria-hidden />
      {/* En celular, el nombre de la carpeta necesita ese espacio. */}
      <span className={enCarpeta ? 'hidden sm:inline' : undefined}>Nuevo diseño</span>
    </Button>
  )

  const tagSinUso = tag !== '' && !tags.includes(tag)
  const hayFiltro = buscado !== '' || tag !== ''
  function quitarFiltros() {
    setBusqueda('')
    if (tag) filtrar('')
  }

  let lista
  // Al llegar desde un aviso, lo guardado puede ser de antes de que existiera el tag.
  if (disenos.data === undefined || (tagSinUso && disenos.isFetching)) {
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
    // En cada sección, primero lo que detiene un pedido.
    const enOrden = [...esperados, ...sinPonchado.filter((d) => !esperados.includes(d))].filter(coincide)
    const sinArchivo = enOrden.filter((d) => faseDe(d) === 'sin_archivo')
    const idsEsperados = new Set(esperados.map((d) => d.id))
    const grupos = [
      { titulo: 'Los espera un pedido', disenos: sinArchivo.filter((d) => idsEsperados.has(d.id)) },
      {
        // Sin saber cuáles espera un pedido, no se afirma que estos no.
        titulo: porPonchar.data ? 'Sin pedido aprobado' : 'Diseños',
        disenos: sinArchivo.filter((d) => !idsEsperados.has(d.id)),
      },
    ].filter((g) => g.disenos.length > 0)
    const secciones = (
      [
        { fase: 'sin_archivo', titulo: 'Falta archivo' },
        { fase: 'por_probar', titulo: 'Por probar' },
        { fase: 'esperando_cliente', titulo: 'Esperando al cliente' },
      ] as const
    )
      .map((s) => ({ ...s, disenos: enOrden.filter((d) => faseDe(d) === s.fase) }))
      .filter((s) => s.disenos.length > 0)
    lista =
      secciones.length > 0 ? (
        <div className="space-y-6">
          {porPonchar.isError && !porPonchar.data && (
            <ListaError error={porPonchar.error} reintentar={() => void porPonchar.refetch()} />
          )}
          {secciones.map((s) => (
            <section key={s.fase} aria-label={s.titulo} className="space-y-3">
              <h2 className="text-lg font-semibold">
                {s.titulo} ({s.disenos.length})
              </h2>
              {s.fase === 'sin_archivo' ? (
                grupos.map((g) => (
                  <div key={g.titulo} className="space-y-2">
                    <h3 className="text-sm font-medium text-muted-foreground">
                      {g.titulo} ({g.disenos.length})
                    </h3>
                    <GaleriaDisenos
                      conServicio
                      buscador={false}
                      disenos={g.disenos}
                      urgentes={urgentes}
                      onElegir={(id) => setDetalleId(id)}
                    />
                  </div>
                ))
              ) : (
                <EnPrueba
                  disenos={s.disenos}
                  urgentes={urgentes}
                  esperados={idsEsperados}
                  onAbrir={(id) => setDetalleId(id)}
                  onSubir={(id) => setDetalleId(id, true)}
                />
              )}
            </section>
          ))}
        </div>
      ) : (
        <PantallaMensaje
          icono={hayFiltro ? SearchX : CircleCheck}
          titulo={hayFiltro ? 'Nada coincide' : 'No hay ponchados pendientes'}
          acciones={
            hayFiltro && (
              <Button variant="outline" className="h-12 px-6" onClick={quitarFiltros}>
                {tag ? 'Quitar filtro' : 'Quitar búsqueda'}
              </Button>
            )
          }
        >
          {hayFiltro ? 'Prueba con otro diseño o tag.' : 'Todos los diseños tienen su archivo listo.'}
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
        {cliente?.es_taller
          ? 'Los que guardes aquí se podrán usar en el pedido de cualquier cliente.'
          : 'Guarda un logo para tener sus versiones siempre a la mano.'}
      </PantallaMensaje>
    )
  } else if (carpetas.length + visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo={tagSinUso ? `El tag ${tag} ya no se usa` : 'Nada coincide'}
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => (hayFiltro ? quitarFiltros() : setParametros({}, { replace: true }))}
          >
            {tag ? 'Quitar filtro' : buscado ? 'Quitar búsqueda' : 'Ver todos los clientes'}
          </Button>
        }
      >
        {tagSinUso ? 'Se quitó o se reemplazó por otro.' : 'Prueba con otro cliente, diseño o tag.'}
      </PantallaMensaje>
    )
  } else if (enCarpeta) {
    lista = <GaleriaDisenos key={clienteId} buscador={false} disenos={visibles} onElegir={(id) => setDetalleId(id)} />
  } else {
    lista = (
      <div className="space-y-6">
        {!hayFiltro && sinPonchado.length > 0 && (
          <Link
            to="/boveda?ver=ponchado"
            className="flex min-h-12 items-center gap-2 rounded-xl border bg-card px-4 py-2 font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex-1">
              Ponchados pendientes: {plural(sinPonchado.length, 'diseño')}
              {esperados.length > 0 && (
                <span className="block text-sm font-normal text-amber-900">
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
              {tagEditable && (
                <Button variant="outline" className="h-11 min-w-0 shrink" onClick={() => setEditandoTag(tagEditable)}>
                  <Pencil aria-hidden />
                  <span className="truncate">Editar tag {tagEditable}</span>
                </Button>
              )}
            </div>
            <GaleriaDisenos conCliente buscador={false} disenos={visibles} onElegir={(id) => setDetalleId(id)} />
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {enPonchado ? (
        <EncabezadoDetalle volverA="/boveda" textoVolver="Volver a la bóveda" titulo="Ponchados pendientes" accion={<MenuUsuario />} />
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
      {todos.length > 0 && (
        <ControlesBoveda
          disenos={enPonchado ? sinPonchado : deCarpeta}
          tag={tag}
          onTag={filtrar}
          // Ponchados pendientes lleva primero lo que un pedido espera.
          orden={enPonchado ? undefined : orden}
          onOrden={setOrden}
        />
      )}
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
          subirAlAbrir={subiendoId === detalle.id}
          onCerrar={() => setDetalleId(null)}
          acciones={
            puedeEditar && (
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
      {tagAbierto && (
        <DialogoTag
          key={tagAbierto}
          tag={tagAbierto}
          cantidad={todos.filter((d) => d.tags.includes(tagAbierto)).length}
          existentes={tags}
          onListo={(nuevo) => {
            setEditandoTag(null)
            setBusqueda('')
            filtrar(nuevo ?? '')
          }}
          onCerrar={() => {
            setEditandoTag(null)
            if (revisando) filtrar(tag)
          }}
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
