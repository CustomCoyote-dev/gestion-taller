import { useMutation } from '@tanstack/react-query'
import { ChevronRight, ImagePlus, Palette, Pencil, SearchX, Tag, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { BarraFiltros, opcionesDe } from '@/components/barra-filtros'
import { BotonDescargar } from '@/components/boton-descargar'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { GaleriaDisenos, imagenDe } from '@/components/galeria-disenos'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { EncabezadoPagina, ListaError } from '@/components/lista-admin'
import { MenuUsuario } from '@/components/menu-usuario'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente, useClientesDeBoveda } from '@/hooks/use-clientes'
import { useDisenos, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { extensionDe } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { tagsUsados } from '@/lib/tags'
import { fecha, sinAcentos } from '@/lib/texto'
import { Carpetas, ordenarCarpetas, type Carpeta } from '@/pages/boveda/carpetas'
import { DetalleDiseno } from '@/pages/boveda/detalle-diseno'
import { DialogoTag } from '@/pages/boveda/dialogo-tag'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'

const VISTAS = [
  { valor: 'clientes', texto: 'Clientes' },
  { valor: 'tags', texto: 'Tags' },
  { valor: 'todos', texto: 'Todos' },
] as const

const ORDENES = [
  { valor: 'nombre', texto: 'Nombre' },
  { valor: 'recientes', texto: 'Más recientes' },
  { valor: 'antiguos', texto: 'Más antiguos' },
] as const
type Orden = (typeof ORDENES)[number]['valor']

const porNombre = (a: DisenoConDetalle, b: DisenoConDetalle) => a.nombre_diseno.localeCompare(b.nombre_diseno, 'es', { numeric: true })
const COMPARAR: Record<Orden, (a: DisenoConDetalle, b: DisenoConDetalle) => number> = {
  nombre: porNombre,
  recientes: (a, b) => b.creado_en.localeCompare(a.creado_en) || porNombre(a, b),
  antiguos: (a, b) => a.creado_en.localeCompare(b.creado_en) || porNombre(a, b),
}

/** Carpetas por cliente o por tag, o todos los diseños juntos. */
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
  const tag = parametros.get('tag') ?? ''
  const enCarpeta = clienteId !== '' || tag !== ''
  const ver = VISTAS.find((v) => v.valor === parametros.get('ver'))?.valor ?? 'clientes'
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState({ servicio: '', tag: '' })
  const [orden, setOrden] = useState<Orden>('nombre')
  const [editandoTag, setEditandoTag] = useState(false)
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

  // Al entrar o salir de una carpeta se empieza sin búsqueda ni filtros.
  const lugar = parametros.toString()
  const [lugarVisto, setLugarVisto] = useState(lugar)
  if (lugar !== lugarVisto) {
    setLugarVisto(lugar)
    setBusqueda('')
    setFiltros({ servicio: '', tag: '' })
  }

  const buscado = sinAcentos(busqueda.trim())
  const todos = disenos.data ?? []
  const tags = tagsUsados(todos)
  const deCarpeta = todos.filter((d) => (!clienteId || d.cliente_id === clienteId) && (!tag || d.tags.includes(tag)))
  const filtrados = deCarpeta.filter(
    (d) => (!filtros.servicio || d.tipo_servicio === filtros.servicio) && (!filtros.tag || d.tags.includes(filtros.tag)),
  )
  const visibles = filtrados
    .filter((d) => sinAcentos([d.nombre_diseno, nombreCliente(d.clientes), ...d.tags].join(' ')).includes(buscado))
    .sort(COMPARAR[orden])
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  // Siempre a la vista, aunque esté vacía: es donde se guardan los diseños propios.
  const taller = clientes.data?.find((c) => c.es_taller)
  // Carpetas de clientes o de tags, con los diseños que pasan los filtros.
  const enCarpetas = !enCarpeta && ver !== 'todos'
  const carpetas = enCarpetas
    ? ordenarCarpetas(
        [...new Set(ver === 'tags' ? tags : [...(taller ? [taller.id] : []), ...filtrados.map((d) => d.cliente_id)])]
          .map((clave): Carpeta => {
            const suyos = filtrados.filter((d) => (ver === 'tags' ? d.tags.includes(clave) : d.cliente_id === clave))
            return ver === 'tags'
              ? { clave, nombre: clave, a: `/boveda?${new URLSearchParams({ tag: clave })}`, disenos: suyos }
              : {
                  clave,
                  nombre: nombreCliente(suyos[0]?.clientes ?? taller!),
                  a: `/boveda?cliente=${clave}`,
                  disenos: suyos,
                  primero: clave === taller?.id,
                }
          })
          .filter((c) => (c.disenos.length > 0 || (c.primero && !filtros.servicio && !filtros.tag)) && sinAcentos(c.nombre).includes(buscado)),
        orden === 'recientes',
      )
    : []
  // Quien busca puede no recordar de qué cliente era: también se buscan los diseños por su nombre.
  const sueltos = enCarpetas && buscado ? visibles.filter((d) => sinAcentos([d.nombre_diseno, ...d.tags].join(' ')).includes(buscado)) : []

  const cliente = clientes.data?.find((c) => c.id === clienteId)
  const tituloCarpeta = tag || (cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando…' : 'Cliente no disponible')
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
        {soloConsulta ? 'Tienda o el encargado suben los logos.' : cliente?.es_taller ? 'Los que guardes aquí se podrán usar en el pedido de cualquier cliente.' : 'Guarda un logo para tener sus versiones siempre a la mano.'}
      </PantallaMensaje>
    )
  } else if (enCarpetas && ver === 'tags' && tags.length === 0) {
    lista = (
      <PantallaMensaje icono={Tag} titulo="Todavía no hay tags">
        {soloConsulta
          ? 'Tienda o el encargado los agregan a los diseños.'
          : 'Al crear o editar un diseño puedes ponerle uno, por ejemplo Vaquero, y aquí verás juntos todos los que lo lleven.'}
      </PantallaMensaje>
    )
  } else if (enCarpetas ? carpetas.length + sueltos.length === 0 : visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Nada coincide"
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => {
              setBusqueda('')
              setFiltros({ servicio: '', tag: '' })
              if (deCarpeta.length === 0) setParametros({}, { replace: true })
            }}
          >
            {deCarpeta.length === 0 ? 'Ver todos los clientes' : 'Quitar filtros'}
          </Button>
        }
      >
        Cambia la búsqueda o los filtros.
      </PantallaMensaje>
    )
  } else if (enCarpetas) {
    lista = (
      <div className="space-y-6">
        {carpetas.length > 0 && <Carpetas key={ver} carpetas={carpetas} deTags={ver === 'tags'} />}
        {sueltos.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-semibold">Diseños</h2>
            <GaleriaDisenos conCliente buscador={false} disenos={sueltos} onElegir={setDetalleId} />
          </section>
        )}
      </div>
    )
  } else if (enCarpeta) {
    // En una carpeta basta la imagen: las acciones están al abrir cada uno.
    lista = <GaleriaDisenos key={lugar} conCliente={!clienteId} buscador={false} disenos={visibles} onElegir={setDetalleId} />
  } else {
    lista = (
      <>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {mostrados.map((d) => {
            const vigente = d.versiones_diseno.find((v) => v.es_vigente)
            return (
              <li key={d.id} className="min-w-0">
                <Card className="h-full gap-3 p-4">
                  {/* Toda la parte de arriba abre el detalle; abajo quedan solo las acciones. */}
                  <button
                    type="button"
                    className="-m-2 min-w-0 flex-1 rounded-lg p-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={() => setDetalleId(d.id)}
                  >
                    <Miniatura
                      ruta={imagenDe(d)}
                      alt=""
                      className="h-40 w-full"
                    />
                    <span className="mt-3 flex items-center gap-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium break-words">{d.nombre_diseno}</span>
                        <span className="block text-sm break-words text-muted-foreground">
                          {nombreCliente(d.clientes)}
                          {orden !== 'nombre' && ` · ${fecha(d.creado_en)}`}
                        </span>
                      </span>
                      <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
                    </span>
                    <span className="mt-2 flex flex-wrap gap-2">
                      <Badge variant="secondary">{ETIQUETA_SERVICIO[d.tipo_servicio]}</Badge>
                      {vigente ? (
                        <Badge>v{vigente.numero_version} · Vigente</Badge>
                      ) : (
                        <Badge variant="outline">Sin versión vigente</Badge>
                      )}
                      {d.tags.map((t) => (
                        <Badge key={t} variant="outline" className="max-w-full whitespace-normal">
                          {t}
                        </Badge>
                      ))}
                    </span>
                  </button>
                  <div className="flex flex-wrap gap-2 empty:hidden">
                    {vigente?.archivo_produccion_path && (
                      <BotonDescargar
                        variante="default"
                        ruta={vigente.archivo_produccion_path}
                        nombre={
                          vigente.archivo_produccion_nombre ??
                          `${d.nombre_diseno} v${vigente.numero_version}.${extensionDe(vigente.archivo_produccion_path)}`
                        }
                      >
                        Descargar
                      </BotonDescargar>
                    )}
                    {soloConsulta && vigente?.vista_previa_path && (
                      <BotonDescargar
                        ruta={vigente.vista_previa_path}
                        nombre={`${d.nombre_diseno} v${vigente.numero_version} - vista previa.${extensionDe(vigente.vista_previa_path)}`}
                      >
                        Vista previa
                      </BotonDescargar>
                    )}
                    {!soloConsulta && (
                      <Button variant="outline" className="h-11" onClick={() => setFormulario(d)}>
                        <Pencil aria-hidden />
                        Editar
                      </Button>
                    )}
                    {esAdmin && (
                      <Button
                        variant="outline"
                        className="size-11 text-destructive"
                        aria-label={`Eliminar ${d.nombre_diseno}`}
                        disabled={eliminar.isPending && eliminar.variables.id === d.id}
                        onClick={() => setPorEliminar(d)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
        {botonMas}
      </>
    )
  }

  return (
    <div className="space-y-3">
      {enCarpeta ? (
        <EncabezadoDetalle
          volverA={tag ? '/boveda?ver=tags' : '/boveda'}
          textoVolver={tag ? 'Volver a los tags' : 'Volver a los clientes'}
          titulo={tituloCarpeta}
          accion={
            <>
              {tag && !soloConsulta && deCarpeta.length > 0 && (
                <Button variant="ghost" className="size-11" aria-label={`Editar el tag ${tag}`} onClick={() => setEditandoTag(true)}>
                  <Pencil aria-hidden />
                </Button>
              )}
              {botonNuevo}
              <MenuUsuario />
            </>
          }
        />
      ) : (
        <>
          <EncabezadoPagina titulo="Bóveda" accion={botonNuevo} />
          <div role="group" aria-label="Cómo ver la bóveda" className="grid grid-cols-3 gap-2 sm:max-w-md">
            {VISTAS.map((v) => (
              <Button
                key={v.valor}
                variant={ver === v.valor ? 'default' : 'outline'}
                aria-pressed={ver === v.valor}
                className="h-11 px-2"
                onClick={() => setParametros(v.valor === 'clientes' ? {} : { ver: v.valor }, { replace: true })}
              >
                {v.texto}
              </Button>
            ))}
          </div>
        </>
      )}
      <BarraFiltros
        textoBusqueda={clienteId ? 'Diseño o tag' : enCarpetas && ver === 'tags' ? 'Tag o diseño' : 'Cliente, diseño o tag'}
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        filtros={[
          { clave: 'servicio', etiqueta: 'Servicio', opciones: opcionesDe(ETIQUETA_SERVICIO) },
          ...(tags.length > 0 && !tag && !(enCarpetas && ver === 'tags')
            ? [{ clave: 'tag' as const, etiqueta: 'Tag', opciones: tags.map((t) => ({ valor: t, texto: t })) }]
            : []),
        ]}
        valores={filtros}
        onCambiar={setFiltros}
      />
      <label className="flex items-center gap-3 text-sm text-muted-foreground sm:max-w-xs">
        <span className="shrink-0">Ordenar por</span>
        <NativeSelect className="h-11 w-full text-foreground" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
          {ORDENES.map((o) => (
            <NativeSelectOption key={o.valor} value={o.valor}>
              {o.texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {lista}

      {formulario && (
        <FormularioDiseno
          diseno={formulario === 'nuevo' ? null : formulario}
          clienteInicial={cliente ? clienteId : ''}
          tagsIniciales={tag ? [tag] : []}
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
                    variant="outline"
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
          tag={tag}
          cantidad={deCarpeta.length}
          existentes={tags}
          onListo={(nuevo) => {
            setEditandoTag(false)
            setParametros(nuevo ? { tag: nuevo } : { ver: 'tags' }, { replace: true })
          }}
          onCerrar={() => setEditandoTag(false)}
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
