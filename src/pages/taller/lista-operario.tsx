import { CircleCheckBig, ClipboardList, Scissors, SearchX, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { BarraFiltros } from '@/components/barra-filtros'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Pestanas } from '@/components/pestanas'
import { Button } from '@/components/ui/button'
import { useRecordado } from '@/hooks/use-recordado'
import { useColaTaller, type PedidoDelTaller } from '@/hooks/use-taller'
import { empezado, todoTerminado } from '@/lib/cola'
import { esUrgente } from '@/lib/pedidos'
import { sinAcentos } from '@/lib/texto'
import { TarjetaTaller } from '@/pages/pedidos/tarjeta-taller'

const PESTANAS = ['pendientes', 'en_curso', 'terminados'] as const
type Ver = (typeof PESTANAS)[number]

const VACIO: Record<Ver, { icono: LucideIcon; titulo: string; texto: string }> = {
  pendientes: { icono: ClipboardList, titulo: 'No hay pedidos por empezar', texto: 'Aparecerán aquí en cuanto lleguen al taller.' },
  en_curso: { icono: Scissors, titulo: 'No hay pedidos en curso', texto: 'Abre uno de Pendientes y toca “Empezar”.' },
  terminados: { icono: CircleCheckBig, titulo: 'No hay pedidos terminados', texto: 'Los terminados se quedan aquí hasta que se entregan.' },
}

export function PedidosOperario() {
  const cola = useColaTaller()
  const [ver, setVer] = useRecordado('modo-taller', PESTANAS, 'pendientes')
  const [busqueda, setBusqueda] = useState('')

  const buscado = sinAcentos(busqueda.trim())
  const todos = (cola.data ?? []).filter((p) =>
    sinAcentos([p.folio, ...p.partidas_pedido.map((x) => x.tipo_producto)].join(' ')).includes(buscado),
  )
  const grupos: Record<Ver, PedidoDelTaller[]> = { pendientes: [], en_curso: [], terminados: [] }
  for (const p of todos) grupos[todoTerminado(p) ? 'terminados' : empezado(p) ? 'en_curso' : 'pendientes'].push(p)
  // Los urgentes hasta arriba. `sort` es estable: entre iguales sigue el orden de entrega.
  for (const g of [grupos.pendientes, grupos.en_curso]) g.sort((a, b) => Number(esUrgente(b)) - Number(esUrgente(a)))
  const visibles = grupos[ver]
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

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
    ) : (
      <PantallaMensaje icono={VACIO[ver].icono} titulo={VACIO[ver].titulo}>
        {VACIO[ver].texto}
      </PantallaMensaje>
    )
  } else {
    lista = (
      <>
        <ul className="grid gap-3 md:grid-cols-2">
          {mostrados.map((p) => (
            <li key={p.id} className="min-w-0">
              <TarjetaTaller pedido={p} a={`/taller/pedido/${p.id}`} />
            </li>
          ))}
        </ul>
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
          { valor: 'pendientes', texto: 'Pendientes', cuantos: grupos.pendientes.length },
          { valor: 'en_curso', texto: 'En curso', cuantos: grupos.en_curso.length },
          { valor: 'terminados', texto: 'Terminados', cuantos: grupos.terminados.length },
        ]}
        elegida={ver}
        onElegir={setVer}
      />
      <BarraFiltros textoBusqueda="Folio o producto" busqueda={busqueda} onBusqueda={setBusqueda} />
      {lista}
    </div>
  )
}
