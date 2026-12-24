import { CircleCheckBig, Scissors } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useOperarios } from '@/hooks/use-operarios'
import { useClientesDeMisPartidas, useTrabajos } from '@/hooks/use-taller'
import { TarjetaTrabajo } from '@/pages/taller/tarjeta-trabajo'

export default function PaginaTaller() {
  const yo = usePerfil()
  const esOperario = yo.rol === 'operario'
  const [terminados, setTerminados] = useState(false)
  const [operarioId, setOperarioId] = useState('')
  const trabajos = useTrabajos(terminados, esOperario ? yo.id : operarioId)
  const clientes = useClientesDeMisPartidas()
  const operarios = useOperarios(!esOperario)
  const { mostrados, boton: botonMas } = useMostrarMas(trabajos.data ?? [])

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
          : 'Asigna un operario a cada producto desde el Pizarrón.'}
      </PantallaMensaje>
    )
  } else {
    lista = (
      <>
        <ul className="grid gap-4 md:grid-cols-2">
          {mostrados.map((t) => {
            const cliente = clientes.data?.[t.pedidos.id]
            const operario = operarios.data?.find((o) => o.id === t.operario_asignado_id)
            return (
              <li key={t.id} className="min-w-0">
                <TarjetaTrabajo
                  trabajo={t}
                  cliente={cliente && nombreCliente(cliente)}
                  operario={operario?.nombre_completo}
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
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={esOperario ? 'Mis trabajos' : 'Modo Taller'}
        descripcion={esOperario ? 'Toca un trabajo para abrirlo.' : 'Trabajos asignados a los operarios.'}
      />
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
          <Campo etiqueta="Operario">
            {(a) => (
              <NativeSelect {...a} className="h-12" value={operarioId} onChange={(e) => setOperarioId(e.target.value)}>
                <NativeSelectOption value="">Todos los operarios</NativeSelectOption>
                {operarios.data?.map((o) => (
                  <NativeSelectOption key={o.id} value={o.id}>
                    {o.nombre_completo}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
        )}
      </div>
      {lista}
    </div>
  )
}
