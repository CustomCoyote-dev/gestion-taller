import { ChevronRight, ClipboardList, Package, Plus, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { BarraFiltros, opcionesDe, type Filtro } from '@/components/barra-filtros'
import { FechaCompromiso, InsigniaEstado, InsigniaPrioridad, InsigniasPendientes } from '@/components/insignias-pedido'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { usePedidos, type PedidoResumen } from '@/hooks/use-pedidos'
import { ETIQUETA_ESTADO, ETIQUETA_PRIORIDAD } from '@/lib/etiquetas'
import { anticipoEnEspera } from '@/lib/pedidos'
import { sinPrisa } from '@/lib/retraso'
import { pesos, plural, sinAcentos } from '@/lib/texto'
import { FormularioCliente } from '@/pages/clientes/formulario-cliente'
import type { EstadoGeneral } from '@/types/database'

/** No es un estado de la base: son las cotizaciones a las que les falta el anticipo. */
const ESPERA = 'espera_anticipo'

const FILTROS: Filtro<'estado' | 'prioridad'>[] = [
  { clave: 'estado', etiqueta: 'Estado', opciones: [{ valor: ESPERA, texto: 'Espera anticipo' }, ...opcionesDe(ETIQUETA_ESTADO)] },
  { clave: 'prioridad', etiqueta: 'Prioridad', opciones: opcionesDe(ETIQUETA_PRIORIDAD) },
]
const EN_PROCESO: EstadoGeneral[] = ['en_preparacion', 'listo_para_producir', 'en_produccion']

const SIN_FILTROS = { estado: '', prioridad: '' }

export default function PaginaPedidos() {
  const pedidos = usePedidos()
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [creandoCliente, setCreandoCliente] = useState(false)
  const { rol } = usePerfil()

  const buscado = sinAcentos(busqueda.trim())
  const visibles = (pedidos.data ?? []).filter(
    (p) =>
      (filtros.estado === '' || (filtros.estado === ESPERA ? anticipoEnEspera(p) > 0 : p.estado_general === filtros.estado)) &&
      (filtros.prioridad === '' || p.prioridad === filtros.prioridad) &&
      sinAcentos(`${p.folio} ${p.clientes ? nombreCliente(p.clientes) : ''}`).includes(buscado),
  )
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  const botonNuevo = (
    <Button asChild className="h-11 gap-1 has-[>svg]:px-2.5 max-sm:has-[>svg]:px-2">
      <Link to="/pedidos/nuevo">
        <Plus aria-hidden />
        Nuevo pedido
      </Link>
    </Button>
  )

  let lista
  if (pedidos.data === undefined) {
    lista = pedidos.isError ? (
      <ListaError error={pedidos.error} reintentar={() => void pedidos.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (pedidos.data.length === 0) {
    lista = (
      <PantallaMensaje icono={ClipboardList} titulo="Todavía no hay pedidos" acciones={botonNuevo}>
        Levanta el primero: el asistente te guía en 4 pasos.
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún pedido coincide"
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => {
              setBusqueda('')
              setFiltros(SIN_FILTROS)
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
        <ul className="space-y-3">
          {mostrados.map((p) => (
            <li key={p.id}>
              <TarjetaPedido pedido={p} />
            </li>
          ))}
        </ul>
        {botonMas}
      </>
    )
  }

  return (
    <div className="space-y-3">
      <EncabezadoPagina
        titulo="Pedidos"
        accion={
          <>
            {(rol === 'admin' || rol === 'tienda') && (
              <Button
                variant="outline"
                className="h-11 gap-1 bg-card has-[>svg]:px-2.5 max-sm:has-[>svg]:px-2"
                onClick={() => setCreandoCliente(true)}
              >
                <Plus aria-hidden />
                Cliente
              </Button>
            )}
            {botonNuevo}
          </>
        }
      />
      <BarraFiltros
        textoBusqueda="Folio o cliente"
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        filtros={FILTROS}
        valores={filtros}
        onCambiar={setFiltros}
      />
      {lista}
      {creandoCliente && <FormularioCliente cliente={null} onCerrar={() => setCreandoCliente(false)} />}
    </div>
  )
}

function TarjetaPedido({ pedido: p }: { pedido: PedidoResumen }) {
  const piezas = p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0)
  const productos = [...new Set(p.partidas_pedido.map((x) => x.tipo_producto))].join(', ')
  return (
    <Link
      to={`/pedidos/${p.id}`}
      className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 basis-64 space-y-2 max-sm:w-full">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{p.folio}</h2>
            <InsigniaEstado estado={p.estado_general} esperaAnticipo={anticipoEnEspera(p) > 0} />
            {/* La prioridad normal es lo común: solo se señala lo que se sale de ahí. */}
            {p.prioridad !== 'normal' && <InsigniaPrioridad prioridad={p.prioridad} />}
            {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
            {p.partidas_pedido.some((x) => x.estado_produccion === 'pausado_con_problema') && (
              <Badge variant="destructive">PROBLEMA</Badge>
            )}
          </div>
          <p className="font-medium break-words">{p.clientes ? nombreCliente(p.clientes) : 'Cliente no disponible'}</p>
          <FechaCompromiso corta pendiente={!sinPrisa(p.estado_general)} iso={p.fecha_compromiso} cumplido={sinPrisa(p.estado_general)} />
          {/* Antes de aprobarse, lo pendiente es el anticipo; ya terminado, no falta nada. */}
          {EN_PROCESO.includes(p.estado_general) && <InsigniasPendientes partidas={p.partidas_pedido} />}
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Package className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">
              {plural(piezas, 'pieza')}
              {productos && ` · ${productos}`}
            </span>
          </p>
        </div>
        {p.pedidos_financiero ? (
          <dl className="flex flex-wrap gap-x-4 text-sm sm:grid sm:grid-cols-[auto_auto]">
            <div className="flex gap-1.5 sm:contents">
              <dt className="text-muted-foreground">Total</dt>
              <dd className="font-medium sm:text-right">{pesos(p.pedidos_financiero.total)}</dd>
            </div>
            <div className="flex gap-1.5 sm:contents">
              <dt className="text-muted-foreground">Saldo</dt>
              <dd className="font-medium sm:text-right">{pesos(p.pedidos_financiero.saldo_pendiente)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Precios sin capturar</p>
        )}
      </div>
      <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}
