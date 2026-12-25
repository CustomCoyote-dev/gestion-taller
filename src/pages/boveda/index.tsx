import { useMutation } from '@tanstack/react-query'
import { History, ImagePlus, Palette, Pencil, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { BotonDescargar } from '@/components/boton-descargar'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoPagina, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente, useClientesDeBoveda } from '@/hooks/use-clientes'
import { useDisenos, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { extensionDe } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { sinAcentos } from '@/lib/texto'
import { DetalleDiseno } from '@/pages/boveda/detalle-diseno'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import type { Servicio } from '@/types/database'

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
  const [busqueda, setBusqueda] = useState('')
  const [servicio, setServicio] = useState<Servicio | ''>('')
  const [formulario, setFormulario] = useState<'nuevo' | DisenoConDetalle | null>(null)
  const [detalleId, setDetalleId] = useState<string | null>(null)
  const [porEliminar, setPorEliminar] = useState<DisenoConDetalle | null>(null)

  function elegirCliente(id: string) {
    setParametros(id ? { cliente: id } : {}, { replace: true })
  }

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

  const buscado = sinAcentos(busqueda.trim())
  const visibles = (disenos.data ?? []).filter(
    (d) =>
      (clienteId === '' || d.cliente_id === clienteId) &&
      (servicio === '' || d.tipo_servicio === servicio) &&
      sinAcentos(`${d.nombre_diseno} ${nombreCliente(d.clientes)}`).includes(buscado),
  )
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)
  const clienteConocido = clientes.data?.some((c) => c.id === clienteId) ?? false
  // Se toma de la lista (no una copia) para que refleje cada cambio.
  const detalle = disenos.data?.find((d) => d.id === detalleId)

  const botonNuevo = !soloConsulta && (
    <Button className="h-12 px-6" onClick={() => setFormulario('nuevo')}>
      <ImagePlus aria-hidden />
      Nuevo diseño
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
  } else if (disenos.data.length === 0 || (visibles.length === 0 && clienteConocido && !buscado && !servicio)) {
    lista = (
      <PantallaMensaje
        icono={Palette}
        titulo={disenos.data.length === 0 ? 'La bóveda está vacía' : 'Este cliente todavía no tiene diseños'}
        acciones={botonNuevo}
      >
        {soloConsulta ? 'Tienda o el encargado suben los logos.' : 'Guarda un logo para tener sus versiones siempre a la mano.'}
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún diseño coincide"
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => {
              setBusqueda('')
              setServicio('')
              elegirCliente('')
            }}
          >
            Quitar filtros
          </Button>
        }
      >
        Cambia la búsqueda o los filtros.
      </PantallaMensaje>
    )
  } else {
    lista = (
      <>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {mostrados.map((d) => {
            const vigente = d.versiones_diseno.find((v) => v.es_vigente)
            return (
              <li key={d.id} className="min-w-0">
                <Card className="h-full gap-3 p-4">
                  <Miniatura
                    ruta={vigente?.vista_previa_path ?? d.imagen_referencia_path}
                    alt={`Vista de ${d.nombre_diseno}`}
                    className="h-40 w-full"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <h2 className="font-medium break-words">{d.nombre_diseno}</h2>
                      <p className="text-sm break-words text-muted-foreground">{nombreCliente(d.clientes)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{ETIQUETA_SERVICIO[d.tipo_servicio]}</Badge>
                      {vigente ? (
                        <Badge>v{vigente.numero_version} · Vigente</Badge>
                      ) : (
                        <Badge variant="outline">Sin versión vigente</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {vigente?.archivo_produccion_path && (
                      <BotonDescargar
                        variante="default"
                        ruta={vigente.archivo_produccion_path}
                        nombre={
                          vigente.archivo_produccion_nombre ??
                          `${d.nombre_diseno} v${vigente.numero_version}.${extensionDe(vigente.archivo_produccion_path)}`
                        }
                      >
                        Descargar vigente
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
                    <Button variant="outline" className="h-11" onClick={() => setDetalleId(d.id)}>
                      <History aria-hidden />
                      {soloConsulta ? 'Ver detalle' : 'Versiones / Detalle'}
                    </Button>
                    {!soloConsulta && (
                      <Button variant="outline" className="h-11" onClick={() => setFormulario(d)}>
                        <Pencil aria-hidden />
                        Editar
                      </Button>
                    )}
                    {esAdmin && (
                      <Button
                        variant="outline"
                        className="h-11 text-destructive"
                        disabled={eliminar.isPending && eliminar.variables.id === d.id}
                        onClick={() => setPorEliminar(d)}
                      >
                        <Trash2 aria-hidden />
                        Eliminar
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
    <div className="space-y-6">
      <EncabezadoPagina titulo="Bóveda de diseños" descripcion="Logos de cada cliente y sus versiones." accion={botonNuevo} />

      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <Input
          type="search"
          aria-label="Buscar por diseño o cliente"
          placeholder="Buscar por diseño o cliente"
          className="h-11"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <NativeSelect
          aria-label="Filtrar por cliente"
          className="h-11"
          value={clienteId}
          onChange={(e) => elegirCliente(e.target.value)}
        >
          <NativeSelectOption value="">Todos los clientes</NativeSelectOption>
          {clienteId && !clienteConocido && (
            <NativeSelectOption value={clienteId}>
              {clientes.isPending ? 'Cargando…' : 'Cliente no disponible'}
            </NativeSelectOption>
          )}
          {clientes.data?.map((c) => (
            <NativeSelectOption key={c.id} value={c.id}>
              {nombreCliente(c)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por servicio"
          className="h-11"
          value={servicio}
          onChange={(e) => setServicio(e.target.value as Servicio | '')}
        >
          <NativeSelectOption value="">Todos los servicios</NativeSelectOption>
          {Object.entries(ETIQUETA_SERVICIO).map(([valor, texto]) => (
            <NativeSelectOption key={valor} value={valor}>
              {texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {lista}

      {formulario && (
        <FormularioDiseno
          diseno={formulario === 'nuevo' ? null : formulario}
          clienteInicial={clienteConocido ? clienteId : ''}
          onCerrar={() => setFormulario(null)}
        />
      )}
      {detalle && <DetalleDiseno key={detalle.id} diseno={detalle} onCerrar={() => setDetalleId(null)} />}
      <ConfirmarEliminar
        nombre={porEliminar?.nombre_diseno ?? null}
        descripcion="Dejará de aparecer en la bóveda para todos. Sus versiones y archivos se conservan en la base de datos."
        onCerrar={() => setPorEliminar(null)}
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
      />
    </div>
  )
}
