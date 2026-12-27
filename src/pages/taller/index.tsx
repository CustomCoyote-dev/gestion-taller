import { CircleCheckBig, Kanban, Scissors, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { nombreParticipante } from '@/hooks/use-participantes'
import { todoTerminado, usePizarron } from '@/hooks/use-pizarron'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { TarjetaPizarron } from '@/pages/pizarron/tarjeta-pizarron'

const NADIE = 'nadie'

/** Pedidos completos. El operario ve aquí los que tomó; los demás están en el Pizarrón. */
export default function PaginaTaller() {
  const yo = usePerfil()
  const esOperario = yo.rol === 'operario'
  const [terminados, setTerminados] = useState(false)
  const [persona, setPersona] = useState('')
  const [estacion, setEstacion] = useState('')
  const enTaller = usePizarron(false, { delTaller: true })
  const entregados = usePizarron(true, { delTaller: true, habilitado: terminados })
  const consulta = terminados && enTaller.data ? entregados : enTaller

  const mios = [...(enTaller.data ?? []), ...(terminados ? (entregados.data ?? []) : [])].filter(
    (p) =>
      p.partidas_pedido.length > 0 &&
      todoTerminado(p) === terminados &&
      (!esOperario || p.participantes_pedido.some((x) => x.usuario_id === yo.id)),
  )
  const personas = [...new Map(mios.flatMap((p) => p.participantes_pedido).map((x) => [x.usuario_id, nombreParticipante(x)]))].sort(
    (a, b) => a[1].localeCompare(b[1], 'es'),
  )
  const sinNadie = mios.filter((p) => p.participantes_pedido.length === 0).length
  const visibles = mios.filter(
    (p) =>
      (persona === '' ||
        (persona === NADIE
          ? p.participantes_pedido.length === 0
          : p.participantes_pedido.some((x) => x.usuario_id === persona))) &&
      (estacion === '' || p.partidas_pedido.some((x) => x.estacion_asignada === estacion)),
  )
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  let lista
  if (consulta.data === undefined) {
    lista = consulta.isError ? (
      <ListaError error={consulta.error} reintentar={() => void consulta.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (mios.length === 0) {
    lista = terminados ? (
      <PantallaMensaje icono={CircleCheckBig} titulo="Todavía no hay trabajos terminados" />
    ) : (
      <PantallaMensaje
        icono={Scissors}
        titulo={esOperario ? 'No tienes trabajos en curso' : 'No hay trabajos pendientes'}
        acciones={
          esOperario && (
            <Button asChild className="h-14 px-6 text-lg">
              <Link to="/pizarron">
                <Kanban aria-hidden />
                Elegir en el Pizarrón
              </Link>
            </Button>
          )
        }
      >
        {esOperario ? 'Abre un pedido y toca “Trabajar en este pedido”.' : 'Aparecerán aquí al aprobarse su cotización.'}
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún trabajo coincide"
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => {
              setPersona('')
              setEstacion('')
            }}
          >
            Quitar filtros
          </Button>
        }
      />
    )
  } else {
    lista = (
      <>
        <ul className="grid gap-3 md:grid-cols-2">
          {mostrados.map((p) => (
            <li key={p.id} className="min-w-0">
              <TarjetaPizarron pedido={p} a={`/taller/pedido/${p.id}`} />
            </li>
          ))}
        </ul>
        {botonMas}
      </>
    )
  }

  return (
    <div className="space-y-4">
      <EncabezadoPagina titulo={esOperario ? 'Mis trabajos' : 'Modo Taller'} />
      <div className="grid items-end gap-4 md:grid-cols-2">
        <div role="group" aria-label="Qué trabajos ver" className="flex gap-3">
          {[
            { valor: false, texto: 'Pendientes' },
            { valor: true, texto: 'Terminados' },
          ].map(({ valor, texto }) => (
            <Button
              key={texto}
              variant={terminados === valor ? 'default' : 'outline'}
              aria-pressed={terminados === valor}
              className="h-12 flex-1 text-base"
              onClick={() => {
                setTerminados(valor)
                setPersona('')
              }}
            >
              {texto}
            </Button>
          ))}
        </div>
        {!esOperario && (
          <div className="grid grid-cols-2 gap-3">
            <NativeSelect aria-label="Quién trabaja" className="h-12" value={persona} onChange={(e) => setPersona(e.target.value)}>
              <NativeSelectOption value="">Personas</NativeSelectOption>
              <NativeSelectOption value={NADIE}>Nadie todavía{sinNadie > 0 && ` (${sinNadie})`}</NativeSelectOption>
              {personas.map(([id, nombre]) => (
                <NativeSelectOption key={id} value={id}>
                  {nombre}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <NativeSelect aria-label="Estación" className="h-12" value={estacion} onChange={(e) => setEstacion(e.target.value)}>
              <NativeSelectOption value="">Estaciones</NativeSelectOption>
              {Object.entries(ETIQUETA_SERVICIO).map(([valor, texto]) => (
                <NativeSelectOption key={valor} value={valor}>
                  {texto}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>
      {lista}
    </div>
  )
}
