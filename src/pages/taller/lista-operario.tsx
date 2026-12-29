import { ClipboardList, Scissors, SearchX } from 'lucide-react'
import { useState } from 'react'
import { BarraFiltros } from '@/components/barra-filtros'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Pestanas } from '@/components/pestanas'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { useRecordado } from '@/hooks/use-recordado'
import { useColaTaller, type PedidoDelTaller } from '@/hooks/use-taller'
import { todoTerminado } from '@/lib/cola'
import { sinAcentos } from '@/lib/texto'
import { TarjetaTaller } from '@/pages/pedidos/tarjeta-taller'

const PESTANAS = ['mios', 'disponibles'] as const

export function PedidosOperario() {
  const yo = usePerfil()
  const cola = useColaTaller()
  const [ver, setVer] = useRecordado('operario', PESTANAS, 'mios')
  const [busqueda, setBusqueda] = useState('')

  const buscado = sinAcentos(busqueda.trim())
  const todos = (cola.data ?? []).filter((p) =>
    sinAcentos([p.folio, ...p.partidas_pedido.map((x) => x.tipo_producto)].join(' ')).includes(buscado),
  )
  const esMio = (p: PedidoDelTaller) => p.participantes_pedido.some((x) => x.usuario_id === yo.id)
  const mios = todos.filter((p) => esMio(p) && !todoTerminado(p))
  // Los propios ya terminados siguen a la vista hasta que se entregan.
  const hechos = todos.filter((p) => esMio(p) && todoTerminado(p))
  const disponibles = todos.filter((p) => !esMio(p) && !todoTerminado(p))
  const visibles = ver === 'mios' ? [...mios, ...hechos] : disponibles
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  const tarjetas = (pedidos: PedidoDelTaller[]) => (
    <ul className="grid gap-3 md:grid-cols-2">
      {pedidos.map((p) => (
        <li key={p.id} className="min-w-0">
          <TarjetaTaller pedido={p} a={`/taller/pedido/${p.id}`} />
        </li>
      ))}
    </ul>
  )

  let lista
  if (cola.data === undefined) {
    lista = cola.isError ? <ListaError error={cola.error} reintentar={() => void cola.refetch()} /> : <ListaCargando />
  } else if (visibles.length === 0) {
    lista = buscado ? (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún pedido coincide"
        acciones={
          <Button variant="outline" className="h-12 px-6" onClick={() => setBusqueda('')}>
            Quitar búsqueda
          </Button>
        }
      />
    ) : ver === 'mios' ? (
      <PantallaMensaje
        icono={Scissors}
        titulo="No tienes pedidos en curso"
        acciones={
          <Button className="h-14 px-6 text-lg" onClick={() => setVer('disponibles')}>
            <ClipboardList aria-hidden />
            Ver los disponibles
          </Button>
        }
      >
        Abre un pedido y toca “Trabajar en este pedido”.
      </PantallaMensaje>
    ) : (
      <PantallaMensaje icono={ClipboardList} titulo="No hay más pedidos disponibles">
        Aparecerán aquí en cuanto lleguen al taller.
      </PantallaMensaje>
    )
  } else {
    const dibujados = new Set(mostrados)
    const pendientes = (ver === 'mios' ? mios : disponibles).filter((p) => dibujados.has(p))
    const terminados = ver === 'mios' ? hechos.filter((p) => dibujados.has(p)) : []
    lista = (
      <>
        {pendientes.length > 0 && tarjetas(pendientes)}
        {terminados.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Ya terminados</h2>
            {tarjetas(terminados)}
          </section>
        )}
        {botonMas}
      </>
    )
  }

  return (
    <div className="space-y-3">
      <EncabezadoPagina titulo="Pedidos" />
      <Pestanas
        etiqueta="Qué pedidos ver"
        opciones={[
          { valor: 'mios', texto: 'Míos', cuantos: mios.length },
          { valor: 'disponibles', texto: 'Disponibles', cuantos: disponibles.length },
        ]}
        elegida={ver}
        onElegir={setVer}
      />
      <BarraFiltros textoBusqueda="Folio o producto" busqueda={busqueda} onBusqueda={setBusqueda} />
      {lista}
    </div>
  )
}
