import { CalendarDays, Kanban, List, SearchX } from 'lucide-react'
import { useState } from 'react'
import { BarraFiltros, opcionesDe, type Filtro } from '@/components/barra-filtros'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useOperarios } from '@/hooks/use-operarios'
import { SITUACIONES, usePizarron, type PedidoPizarron } from '@/hooks/use-pizarron'
import { porTramos } from '@/lib/agenda'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { sinAcentos } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { DialogoDiseno } from '@/pages/boveda/dialogo-diseno'
import { Calendario } from '@/pages/pizarron/calendario'
import { PanelPedido } from '@/pages/pizarron/panel-pedido'
import { TarjetaPizarron } from '@/pages/pizarron/tarjeta-pizarron'

const FILTROS: Filtro<'situacion' | 'servicio'>[] = [
  { clave: 'situacion', etiqueta: 'Situación', opciones: SITUACIONES },
  { clave: 'servicio', etiqueta: 'Servicio', opciones: opcionesDe(ETIQUETA_SERVICIO) },
]
const SIN_FILTROS = { situacion: '', servicio: '' }

const VISTAS = [
  { valor: 'lista', texto: 'Lista', icono: List },
  { valor: 'calendario', texto: 'Calendario', icono: CalendarDays },
] as const

export default function PaginaPizarron() {
  const { rol } = usePerfil()
  const gestiona = rol === 'admin' || rol === 'encargado_taller'
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista')
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [busqueda, setBusqueda] = useState('')
  const [abiertoId, setAbiertoId] = useState<string | null>(null)
  const [disenoId, setDisenoId] = useState<string | null>(null)
  const entregados = filtros.situacion === 'entregados'
  const pizarron = usePizarron(entregados)
  const operarios = useOperarios(gestiona)

  const buscado = sinAcentos(busqueda.trim())
  const situacion = SITUACIONES.find((s) => s.valor === filtros.situacion)
  const visibles = (pizarron.data ?? []).filter(
    (p) =>
      (!situacion || situacion.pasa(p)) &&
      (filtros.servicio === '' || p.partidas_pedido.some((x) => x.servicio === filtros.servicio)) &&
      sinAcentos(`${p.folio} ${p.clientes ? nombreCliente(p.clientes) : ''}`).includes(buscado),
  )
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)
  // Se toma de la lista (no una copia) para que el panel refleje cada cambio.
  const abierto = entregados ? undefined : pizarron.data?.find((p) => p.id === abiertoId)

  const tarjetas = (pedidos: PedidoPizarron[]) => (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {pedidos.map((p) => (
        <li key={p.id} className="min-w-0">
          {/* Tienda no gestiona la cola: su toque abre el pedido, donde sí puede actuar. */}
          <TarjetaPizarron pedido={p} onAbrir={gestiona && !entregados ? () => setAbiertoId(p.id) : undefined} />
        </li>
      ))}
    </ul>
  )

  let tablero
  if (pizarron.data === undefined) {
    tablero = pizarron.isError ? (
      <ListaError error={pizarron.error} reintentar={() => void pizarron.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (pizarron.data.length === 0 && !entregados) {
    tablero = (
      <PantallaMensaje icono={Kanban} titulo="No hay pedidos en el taller">
        Aparecerán aquí al aprobarse su cotización.
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    tablero = (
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
      />
    )
  } else if (vista === 'calendario') {
    tablero = <Calendario pedidos={visibles} tarjetas={tarjetas} />
  } else {
    // El contador es del total, aunque la lista se dibuje por partes.
    const secciones = entregados ? [{ clave: 'entregados', titulo: 'Entregados', elementos: visibles }] : porTramos(visibles)
    const dibujados = new Set(mostrados)
    tablero = (
      <div className="space-y-4 lg:space-y-6">
        {secciones.map(({ clave, titulo, elementos }) => {
          const parte = elementos.filter((p) => dibujados.has(p))
          return (
            parte.length > 0 && (
              <section key={clave} aria-label={titulo} className="space-y-3">
                <h2 className={cn('text-lg font-semibold', clave === 'vencidos' && 'text-red-700')}>
                  {titulo} <span className="tabular-nums">({elementos.length})</span>
                </h2>
                {tarjetas(parte)}
              </section>
            )
          )
        })}
        {botonMas}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <EncabezadoPagina
        titulo="Pizarrón"
        accion={
          <div role="group" aria-label="Vista" className="flex rounded-lg border bg-card">
            {VISTAS.map(({ valor, texto, icono: Icono }) => (
              <Button
                key={valor}
                variant={vista === valor ? 'default' : 'ghost'}
                aria-pressed={vista === valor}
                className="h-11 gap-1.5 px-2 has-[>svg]:px-2"
                onClick={() => setVista(valor)}
              >
                <Icono aria-hidden />
                {texto}
              </Button>
            ))}
          </div>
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
      {tablero}

      {/* Uno u otro, nunca encimados: al cerrar el diseño se vuelve al panel. */}
      {disenoId ? (
        <DialogoDiseno id={disenoId} onCerrar={() => setDisenoId(null)} />
      ) : (
        abierto && (
          <PanelPedido
            key={abierto.id}
            pedido={abierto}
            operarios={operarios.data ?? []}
            onVerDiseno={setDisenoId}
            onCerrar={() => setAbiertoId(null)}
          />
        )
      )}
    </div>
  )
}
