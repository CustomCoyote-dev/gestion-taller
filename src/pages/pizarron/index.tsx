import { Kanban, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Casilla } from '@/components/casilla'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useOperarios } from '@/hooks/use-operarios'
import { FILTROS, usePizarron, type ClaveFiltro } from '@/hooks/use-pizarron'
import { sinAcentos } from '@/lib/texto'
import { TarjetaPizarron } from '@/pages/pizarron/tarjeta-pizarron'

export default function PaginaPizarron() {
  const { rol } = usePerfil()
  const gestiona = rol === 'admin' || rol === 'encargado_taller'
  const [conEntregados, setConEntregados] = useState(false)
  const [filtro, setFiltro] = useState<ClaveFiltro>('todos')
  const [busqueda, setBusqueda] = useState('')
  const pizarron = usePizarron(conEntregados)
  const operarios = useOperarios(gestiona)

  const buscado = sinAcentos(busqueda.trim())
  const encontrados = (pizarron.data ?? []).filter((p) =>
    sinAcentos(`${p.folio} ${p.clientes ? nombreCliente(p.clientes) : ''}`).includes(buscado),
  )
  const visibles = encontrados.filter(FILTROS.find((f) => f.clave === filtro)!.pasa)
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  let tablero
  if (pizarron.data === undefined) {
    tablero = pizarron.isError ? (
      <ListaError error={pizarron.error} reintentar={() => void pizarron.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (pizarron.data.length === 0) {
    tablero = (
      <PantallaMensaje icono={Kanban} titulo="No hay pedidos en el taller">
        Aparecerán aquí en cuanto el cliente apruebe su cotización.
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
              setFiltro('todos')
            }}
          >
            Quitar filtros
          </Button>
        }
      >
        Cambia la búsqueda o el filtro.
      </PantallaMensaje>
    )
  } else {
    tablero = (
      <>
        <ul className="grid items-start gap-4 xl:grid-cols-2">
          {mostrados.map((p) => (
            <li key={p.id} className="min-w-0">
              <TarjetaPizarron pedido={p} gestiona={gestiona} operarios={operarios.data ?? []} />
            </li>
          ))}
        </ul>
        {botonMas}
      </>
    )
  }

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Pizarrón"
        descripcion={
          gestiona
            ? 'Producción por fecha compromiso y prioridad.'
            : 'Producción por fecha compromiso y prioridad. Puedes asignar diseños antes de que entren a producción.'
        }
      />

      <div className="space-y-3">
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <Input
            type="search"
            aria-label="Buscar por folio o cliente"
            placeholder="Buscar por folio o cliente"
            className="h-12"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <Casilla etiqueta="Ver también entregados" marcada={conEntregados} onCambiar={setConEntregados} />
        </div>
        <div role="group" aria-label="Filtros rápidos" className="flex flex-wrap gap-2">
          {FILTROS.map(({ clave, texto, pasa }) => (
            <Button
              key={clave}
              variant={filtro === clave ? 'default' : 'outline'}
              aria-pressed={filtro === clave}
              className="h-11"
              onClick={() => setFiltro(clave)}
            >
              {texto}
              {pizarron.data && <span className="tabular-nums">({encontrados.filter(pasa).length})</span>}
            </Button>
          ))}
        </div>
      </div>

      {tablero}
    </div>
  )
}
