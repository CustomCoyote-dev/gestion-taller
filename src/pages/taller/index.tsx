import { CircleCheckBig, Scissors, SearchX } from 'lucide-react'
import { useState } from 'react'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useOperarios } from '@/hooks/use-operarios'
import { useClientesDeMisPartidas, useTrabajos } from '@/hooks/use-taller'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { TarjetaTrabajo } from '@/pages/taller/tarjeta-trabajo'

const SIN_ASIGNAR = 'sin_asignar'

export default function PaginaTaller() {
  const yo = usePerfil()
  const esOperario = yo.rol === 'operario'
  const [terminados, setTerminados] = useState(false)
  const [operarioId, setOperarioId] = useState('')
  const [estacion, setEstacion] = useState('')
  const trabajos = useTrabajos(terminados, esOperario ? yo.id : null)
  const clientes = useClientesDeMisPartidas()
  const operarios = useOperarios(!esOperario)
  const visibles = (trabajos.data ?? []).filter(
    (t) =>
      (operarioId === '' || (t.operario_asignado_id ?? SIN_ASIGNAR) === operarioId) &&
      (estacion === '' || t.estacion_asignada === estacion),
  )
  const sinAsignar = (trabajos.data ?? []).filter((t) => !t.operario_asignado_id).length
  const { mostrados, boton: botonMas } = useMostrarMas(visibles)

  let lista
  if (trabajos.data === undefined) {
    lista = trabajos.isError ? (
      <ListaError error={trabajos.error} reintentar={() => void trabajos.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (trabajos.data.length === 0) {
    lista = terminados ? (
      <PantallaMensaje icono={CircleCheckBig} titulo="Todavía no hay trabajos terminados" />
    ) : (
      <PantallaMensaje icono={Scissors} titulo="No hay trabajos pendientes">
        {esOperario
          ? 'Cuando el encargado te asigne uno, aparecerá aquí.'
          : 'Aparecerán aquí al aprobarse su cotización.'}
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
              setOperarioId('')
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
        <ul className="grid gap-4 md:grid-cols-2">
          {mostrados.map((t) => {
            const cliente = clientes.data?.[t.pedidos.id]
            // Un operario desactivado ya no viene en la lista, pero el trabajo sigue siendo suyo.
            const operario = t.operario_asignado_id
              ? (operarios.data?.find((o) => o.id === t.operario_asignado_id)?.nombre_completo ?? 'No disponible')
              : null
            return (
              <li key={t.id} className="min-w-0">
                <TarjetaTrabajo
                  trabajo={t}
                  cliente={cliente && nombreCliente(cliente)}
                  operario={esOperario ? undefined : operario}
                />
              </li>
            )
          })}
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
              onClick={() => setTerminados(valor)}
            >
              {texto}
            </Button>
          ))}
        </div>
        {!esOperario && (
          <div className="grid grid-cols-2 gap-3">
            <NativeSelect aria-label="Operario" className="h-12" value={operarioId} onChange={(e) => setOperarioId(e.target.value)}>
              <NativeSelectOption value="">Operarios</NativeSelectOption>
              <NativeSelectOption value={SIN_ASIGNAR}>Sin asignar{sinAsignar > 0 && ` (${sinAsignar})`}</NativeSelectOption>
              {operarios.data?.map((o) => (
                <NativeSelectOption key={o.id} value={o.id}>
                  {o.nombre_completo}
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
