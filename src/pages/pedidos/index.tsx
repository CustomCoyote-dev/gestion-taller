import { CalendarClock, ClipboardList, ClipboardPlus, Eye, Package, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { InsigniaEstado, InsigniaPrioridad } from '@/components/insignias-pedido'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { nombreCliente } from '@/hooks/use-clientes'
import { usePedidos, type PedidoResumen } from '@/hooks/use-pedidos'
import { ETIQUETA_ESTADO, ETIQUETA_PRIORIDAD } from '@/lib/etiquetas'
import { fecha, pesos, plural, sinAcentos } from '@/lib/texto'
import type { EstadoGeneral, Prioridad } from '@/types/database'

export default function PaginaPedidos() {
  const pedidos = usePedidos()
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState<EstadoGeneral | ''>('')
  const [prioridad, setPrioridad] = useState<Prioridad | ''>('')

  const buscado = sinAcentos(busqueda.trim())
  const visibles = (pedidos.data ?? []).filter(
    (p) =>
      (estado === '' || p.estado_general === estado) &&
      (prioridad === '' || p.prioridad === prioridad) &&
      sinAcentos(`${p.folio} ${p.clientes ? nombreCliente(p.clientes) : ''}`).includes(buscado),
  )
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  const botonNuevo = (
    <Button asChild className="h-12 px-6">
      <Link to="/pedidos/nuevo">
        <ClipboardPlus aria-hidden />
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
              setEstado('')
              setPrioridad('')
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
    <div className="space-y-6">
      <EncabezadoPagina titulo="Pedidos" descripcion="Cotizaciones y órdenes del taller." accion={botonNuevo} />

      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr]">
        <Input
          type="search"
          aria-label="Buscar por folio, contacto o empresa"
          placeholder="Buscar por folio, contacto o empresa"
          className="h-11 sm:col-span-2 md:col-span-1"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <NativeSelect
          aria-label="Filtrar por estado"
          className="h-11"
          value={estado}
          onChange={(e) => setEstado(e.target.value as EstadoGeneral | '')}
        >
          <NativeSelectOption value="">Todos los estados</NativeSelectOption>
          {Object.entries(ETIQUETA_ESTADO).map(([valor, texto]) => (
            <NativeSelectOption key={valor} value={valor}>
              {texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por prioridad"
          className="h-11"
          value={prioridad}
          onChange={(e) => setPrioridad(e.target.value as Prioridad | '')}
        >
          <NativeSelectOption value="">Todas las prioridades</NativeSelectOption>
          {Object.entries(ETIQUETA_PRIORIDAD).map(([valor, texto]) => (
            <NativeSelectOption key={valor} value={valor}>
              {texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {lista}
    </div>
  )
}

function TarjetaPedido({ pedido: p }: { pedido: PedidoResumen }) {
  const piezas = p.partidas_pedido.reduce((suma, x) => suma + x.cantidad_total_piezas, 0)
  const productos = [...new Set(p.partidas_pedido.map((x) => x.tipo_producto))].join(', ')
  return (
    <Card className="flex-row flex-wrap items-start justify-between gap-4 p-4">
      <div className="min-w-0 flex-1 basis-64 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{p.folio}</h2>
          <InsigniaEstado estado={p.estado_general} />
          <InsigniaPrioridad prioridad={p.prioridad} />
          {p.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
        </div>
        <p className="font-medium break-words">{p.clientes ? nombreCliente(p.clientes) : 'Cliente no disponible'}</p>
        <p className="flex items-center gap-1.5 text-sm">
          <CalendarClock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          Compromiso: {fecha(p.fecha_compromiso)}
        </p>
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Package className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">
            {plural(p.partidas_pedido.length, 'producto')} · {plural(piezas, 'pieza')}
            {productos && ` (${productos})`}
          </span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {p.pedidos_financiero ? (
          <dl className="grid grid-cols-[auto_auto] gap-x-3 text-sm">
            <dt className="text-muted-foreground">Total</dt>
            <dd className="text-right font-medium">{pesos(p.pedidos_financiero.total)}</dd>
            <dt className="text-muted-foreground">Saldo</dt>
            <dd className="text-right font-medium">{pesos(p.pedidos_financiero.saldo_pendiente)}</dd>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Precios sin capturar</p>
        )}
        <Button asChild variant="outline" className="h-11">
          <Link to={`/pedidos/${p.id}`} aria-label={`Ver pedido ${p.folio}`}>
            <Eye aria-hidden />
            Ver pedido
          </Link>
        </Button>
      </div>
    </Card>
  )
}
