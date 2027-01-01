import { CalendarDays, ChevronRight, ClipboardList, Columns3, History, Plus, SearchX, TriangleAlert, UserPlus, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BarraFiltros } from '@/components/barra-filtros'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Pestanas } from '@/components/pestanas'
import { PorPreparar } from '@/components/por-preparar'
import { Riel } from '@/components/riel'
import { TableroTaller } from '@/components/tablero-taller'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { clienteEnLinea } from '@/lib/clientes'
import { nombreParticipante } from '@/hooks/use-participantes'
import { usePedidos, type PedidoResumen } from '@/hooks/use-pedidos'
import { usePantallaAncha } from '@/hooks/use-pantalla-ancha'
import { useRecordado } from '@/hooks/use-recordado'
import { porTramos } from '@/lib/agenda'
import { agendado, compararCola, enTaller, GRUPOS_TALLER, grupoTaller, necesitaAtencion } from '@/lib/cola'
import { porCompletar } from '@/lib/completo'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { plural, sinAcentos } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { FormularioCliente } from '@/pages/clientes/formulario-cliente'
import { Calendario } from '@/pages/pedidos/calendario'
import { TarjetaPedido } from '@/pages/pedidos/tarjeta-pedido'
import { TarjetaTaller } from '@/pages/pedidos/tarjeta-taller'

const listo = (p: PedidoResumen) => p.estado_general === 'listo_entrega'

/** Todo lo que se puede ver, y qué pedidos entran en cada cosa. */
const VER = {
  // Tienda: por lo que toca hacer con el cliente.
  cobrar: { texto: 'Cotizaciones', pasa: (p) => p.estado_general === 'cotizacion' },
  completar: { texto: 'Por completar', pasa: porCompletar },
  en_taller: { texto: 'En taller', pasa: (p) => enTaller(p) && !listo(p) },
  entregar: { texto: 'Para entregar', pasa: listo },
  // Taller: las mismas pestañas que ve Taller, cada pedido en una sola.
  pendientes: { texto: GRUPOS_TALLER.pendientes, pasa: (p) => enTaller(p) && grupoTaller(p) === 'pendientes' },
  en_curso: { texto: GRUPOS_TALLER.en_curso, pasa: (p) => enTaller(p) && grupoTaller(p) === 'en_curso' },
  terminados: { texto: GRUPOS_TALLER.terminados, pasa: (p) => enTaller(p) && grupoTaller(p) === 'terminados' },
  // Aparte de las pestañas.
  atencion: { texto: 'Necesitan atención', pasa: (p) => enTaller(p) && necesitaAtencion(p) },
  cotizaciones: { texto: 'Cotizaciones', pasa: (p) => p.estado_general === 'cotizacion' },
  calendario: { texto: 'Calendario', pasa: (p) => enTaller(p) || agendado(p) },
  historial: { texto: 'Historial', pasa: (p) => p.estado_general === 'entregado' || p.estado_general === 'cancelado' },
} satisfies Record<string, { texto: string; pasa: (p: PedidoResumen) => boolean }>
type Ver = keyof typeof VER

const VISTAS = ['tienda', 'taller'] as const
type Vista = (typeof VISTAS)[number]
const PESTANAS: Record<Vista, readonly Ver[]> = {
  tienda: ['cobrar', 'completar', 'en_taller', 'entregar'],
  taller: ['pendientes', 'en_curso', 'terminados'],
}

const VACIO: Partial<Record<Ver, string>> = {
  cobrar: 'No hay cotizaciones por cobrar ni aprobar',
  completar: 'No hay pedidos por completar',
  en_taller: 'No hay pedidos en el taller',
  entregar: 'No hay pedidos por entregar',
  atencion: 'Nada necesita tu atención',
  pendientes: 'No hay pedidos por empezar',
  en_curso: 'No hay pedidos en curso',
  terminados: 'No hay pedidos terminados',
  historial: 'Todavía no hay pedidos cerrados',
}

export function PedidosGestion() {
  const { rol } = usePerfil()
  const pedidos = usePedidos()
  const ancha = usePantallaAncha()
  const [vistaAdmin, setVistaAdmin] = useRecordado('vista', VISTAS, 'tienda')
  const vista: Vista = rol === 'admin' ? vistaAdmin : rol === 'tienda' ? 'tienda' : 'taller'
  const pestanas = PESTANAS[vista]
  const [recordado, setVer] = useRecordado('pedidos', Object.keys(VER) as Ver[], pestanas[0])
  // Lo recordado puede ser de otra vista, o de quien usó antes este equipo.
  const permitidos: readonly Ver[] = [
    ...pestanas,
    'historial',
    'calendario',
    ...(vista === 'taller' ? (['atencion'] as const) : []),
    ...(rol === 'encargado_taller' ? (['cotizaciones', 'completar'] as const) : []),
  ]
  const ver = permitidos.includes(recordado) ? recordado : pestanas[0]
  // El aviso de ponchado lleva a “Por preparar”, que está en la vista de Taller.
  const preparar = useSearchParams()[0].get('preparar')
  useEffect(() => {
    if (!preparar) return
    setVistaAdmin('taller')
    setVer(PESTANAS.taller[0])
    // Solo al llegar: después se puede cambiar de vista.
  }, [preparar])
  // En PC las tres pestañas del taller se ven juntas.
  const conTablero = vista === 'taller' && ancha
  const enTablero = conTablero && pestanas.includes(ver)
  const inicio = enTablero || ver === pestanas[0]
  const [busqueda, setBusqueda] = useState('')
  const [creandoCliente, setCreandoCliente] = useState(false)

  const buscado = sinAcentos(busqueda.trim())
  const encontrados = (pedidos.data ?? []).filter((p) =>
    sinAcentos(
      [
        p.folio,
        p.clientes ? clienteEnLinea(p.clientes) : '',
        ...p.participantes_pedido.map(nombreParticipante),
        ...p.partidas_pedido.map((x) => ETIQUETA_SERVICIO[x.servicio]),
      ].join(' '),
    ).includes(buscado),
  )
  const de = (v: Ver) => encontrados.filter(VER[v].pasa)
  // Lo que está en el taller, por fecha; cotizaciones e historial, del más reciente al más antiguo.
  const porReciente = ver === 'cobrar' || ver === 'completar' || ver === 'cotizaciones' || ver === 'historial'
  const visibles = porReciente ? de(ver) : de(ver).sort(compararCola)
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)
  const cotizaciones = rol === 'encargado_taller' && inicio ? de('cotizaciones').length : 0
  const incompletos = rol === 'encargado_taller' && inicio ? de('completar').length : 0
  const atencion = vista === 'taller' && (pestanas.includes(ver) || ver === 'atencion') ? de('atencion').length : 0

  const comoTaller = ver === 'calendario' || ver === 'atencion' || PESTANAS.taller.includes(ver)
  // Quien administra ve lo mismo que Taller; de ahí pasa a la ficha. Sin productos, la vista de taller no abre.
  const enlaceTaller = (p: PedidoResumen) =>
    rol === 'admin' && vista === 'taller' && enTaller(p) && p.partidas_pedido.length > 0 ? `/taller/pedido/${p.id}` : undefined
  const tarjetas = (lista: PedidoResumen[]) => (
    <ul className={cn('grid gap-3', comoTaller && 'md:grid-cols-2 xl:grid-cols-3')}>
      {lista.map((p) => (
        <li key={p.id} className="min-w-0">
          {comoTaller ? <TarjetaTaller pedido={p} a={enlaceTaller(p)} conEstado /> : <TarjetaPedido pedido={p} />}
        </li>
      ))}
    </ul>
  )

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
        Levanta el primero: el asistente te guía en 3 pasos.
      </PantallaMensaje>
    )
  } else if (ver === 'calendario') {
    lista = <Calendario pedidos={visibles} tarjetas={tarjetas} />
  } else if (enTablero && PESTANAS.taller.some((v) => de(v).length > 0)) {
    const columna = (v: Ver) => de(v).sort(compararCola)
    lista = (
      <TableroTaller
        grupos={{ pendientes: columna('pendientes'), en_curso: columna('en_curso'), terminados: columna('terminados') }}
        // La columna ya dice en qué va.
        tarjeta={(p) => <TarjetaTaller pedido={p} a={enlaceTaller(p)} />}
      />
    )
  } else if (visibles.length === 0) {
    lista = buscado ? (
      <PantallaMensaje
        icono={SearchX}
        titulo={enTablero ? 'Ningún pedido coincide' : `Nada coincide en “${VER[ver].texto}”`}
        acciones={
          <Button variant="outline" className="h-12 px-6" onClick={() => setBusqueda('')}>
            Quitar búsqueda
          </Button>
        }
      />
    ) : (
      <PantallaMensaje icono={ClipboardList} titulo={(enTablero ? VACIO.en_taller : VACIO[ver]) ?? 'No hay pedidos'} />
    )
  } else if (comoTaller) {
    // El contador es del total, aunque la lista se dibuje por partes.
    const dibujados = new Set(mostrados)
    lista = (
      <div className="space-y-4 lg:space-y-6">
        {porTramos(visibles).map(({ clave, titulo, elementos }) => {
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
  } else {
    lista = (
      <>
        {!pestanas.includes(ver) && <h2 className="text-lg font-semibold">{VER[ver].texto}</h2>}
        {tarjetas(mostrados)}
        {botonMas}
      </>
    )
  }

  const alternar = (v: Ver) => setVer(ver === v ? pestanas[0] : v)

  return (
    <div className="space-y-3">
      <EncabezadoPagina
        titulo="Pedidos"
        accion={
          <>
            {vista === 'tienda' && (
              <Button
                variant="outline"
                className="h-11 gap-1 bg-card has-[>svg]:px-2.5 max-sm:has-[>svg]:px-2"
                onClick={() => setCreandoCliente(true)}
              >
                <UserPlus aria-hidden />
                <span className="max-sm:sr-only">Cliente</span>
              </Button>
            )}
            {botonNuevo}
          </>
        }
      />
      {rol === 'admin' && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Ver como</span>
          <Riel
            etiqueta="Cómo ver los pedidos"
            opciones={[
              { valor: 'tienda', texto: 'Tienda' },
              { valor: 'taller', texto: 'Taller' },
            ]}
            elegida={vista}
            onElegir={(v) => {
              setVistaAdmin(v)
              setVer(PESTANAS[v][0])
            }}
            claseOpcion="px-4"
          />
        </div>
      )}
      {!conTablero && (
        <Pestanas
          etiqueta="Qué pedidos ver"
          opciones={pestanas.map((v) => ({ valor: v, texto: VER[v].texto, cuantos: pedidos.data && de(v).length }))}
          elegida={pestanas.includes(ver) ? ver : null}
          onElegir={setVer}
        />
      )}
      {conTablero && !enTablero && (
        <Button variant="outline" className="h-11" onClick={() => setVer(pestanas[0])}>
          <Columns3 aria-hidden />
          Volver al tablero
        </Button>
      )}
      {rol !== 'tienda' && <PorPreparar visible={vista === 'taller' && pestanas.includes(ver)} />}
      <BarraFiltros
        textoBusqueda="Folio o cliente"
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        accion={
          <>
            <BotonVer icono={CalendarDays} texto="Calendario" activo={ver === 'calendario'} onClick={() => alternar('calendario')} />
            <BotonVer icono={History} texto="Historial" activo={ver === 'historial'} onClick={() => alternar('historial')} />
          </>
        }
      />
      {(atencion > 0 || ver === 'atencion') && (
        <button
          type="button"
          aria-pressed={ver === 'atencion'}
          className={cn(
            'flex min-h-12 w-full items-center gap-2 rounded-xl border border-amber-300 bg-card px-4 py-2 text-left font-medium text-amber-900 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
            ver === 'atencion' && 'bg-amber-50',
          )}
          onClick={() => alternar('atencion')}
        >
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          <span className="flex-1">
            {atencion === 1 ? '1 necesita atención' : `${atencion} necesitan atención`}
          </span>
          {ver === 'atencion' ? <span className="text-sm">Ver todos</span> : <ChevronRight className="size-5 shrink-0" aria-hidden />}
        </button>
      )}
      {(
        [
          ['cotizaciones', cotizaciones, `${plural(cotizaciones, 'cotización', 'cotizaciones')} sin aprobar`],
          ['completar', incompletos, `${plural(incompletos, 'pedido')} por completar`],
        ] as const
      ).map(
        ([clave, cuantos, texto]) =>
          cuantos > 0 && (
            <button
              key={clave}
              type="button"
              className="flex min-h-12 w-full items-center gap-2 rounded-xl border bg-card px-4 py-2 text-left font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => setVer(clave)}
            >
              <span className="flex-1">{texto}</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          ),
      )}
      {lista}
      {creandoCliente && <FormularioCliente cliente={null} onCerrar={() => setCreandoCliente(false)} />}
    </div>
  )
}

/** En el celular, el texto va debajo del ícono para que quepan junto a la búsqueda. */
function BotonVer({ icono: Icono, texto, activo, onClick }: { icono: LucideIcon; texto: string; activo: boolean; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      aria-pressed={activo}
      className="h-11 gap-1.5 max-sm:flex-col max-sm:gap-0.5 max-sm:px-1.5 max-sm:text-xs max-sm:has-[>svg]:px-1.5"
      onClick={onClick}
    >
      <Icono aria-hidden />
      {texto}
    </Button>
  )
}
