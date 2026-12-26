import { Plus, UserRoundCheck } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { coincideCliente, nombreCliente, useClientes, useClientesRecientes } from '@/hooks/use-clientes'
import { useSucursales } from '@/hooks/use-sucursales'
import { entregaNueva } from '@/lib/entrega'
import { FormularioCliente } from '@/pages/clientes/formulario-cliente'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import type { Cliente } from '@/types/database'

const MAX_RESULTADOS = 8

export function PasoCliente({ b, cambiar }: PropsPaso) {
  const { rol } = usePerfil()
  const clientes = useClientes()
  const { recientes, cargando } = useClientesRecientes(clientes.data)
  const sucursales = useSucursales()
  const [busqueda, setBusqueda] = useState('')
  const [creando, setCreando] = useState(false)

  function elegir(cliente: Cliente) {
    cambiar({
      cliente,
      // Los diseños y los datos de envío son de cada cliente: los de antes ya no aplican.
      ...(cliente.id !== b.cliente?.id && {
        entrega: entregaNueva(),
        partidas: b.partidas.map((p) => ({
          ...p,
          estadoArte: null,
          ubicaciones: p.ubicaciones.map((u) => ({ ...u, disenoId: '' })),
        })),
      }),
    })
    setBusqueda('')
  }

  const buscando = busqueda.trim() !== ''
  const resultados = buscando ? (clientes.data ?? []).filter((c) => coincideCliente(c, busqueda)) : recientes

  return (
    <>
      {b.cliente ? (
        <Card className="flex-row flex-wrap items-center justify-between gap-4 border-primary p-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserRoundCheck className="size-6 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Cliente del pedido</p>
              <p className="font-medium break-words">{nombreCliente(b.cliente)}</p>
              {b.cliente.telefono && <p className="text-sm text-muted-foreground">{b.cliente.telefono}</p>}
            </div>
          </div>
          <Button variant="outline" className="h-11" onClick={() => cambiar({ cliente: null })}>
            Cambiar cliente
          </Button>
        </Card>
      ) : (
        <>
          <div className="flex gap-2">
            <Input
              type="search"
              aria-label="Buscar cliente por nombre, empresa o teléfono"
              placeholder="Buscar cliente"
              className="h-12 min-w-0 flex-1 bg-card"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            {(rol === 'admin' || rol === 'tienda') && (
              <Button className="h-12" onClick={() => setCreando(true)}>
                <Plus aria-hidden />
                Nuevo cliente
              </Button>
            )}
          </div>

          {clientes.data === undefined || (cargando && !buscando) ? (
            clientes.isError ? (
              <ListaError error={clientes.error} reintentar={() => void clientes.refetch()} />
            ) : (
              <ListaCargando />
            )
          ) : resultados.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-muted-foreground">
              {clientes.data.length === 0 ? 'Todavía no hay clientes registrados.' : 'Ningún cliente coincide.'}
              {rol === 'encargado_taller' && ' Tienda o un administrador puede registrarlo.'}
            </p>
          ) : (
            <section aria-label={buscando ? 'Clientes encontrados' : 'Clientes recientes'} className="space-y-2">
              {!buscando && <h2 className="text-sm font-medium text-muted-foreground">Clientes recientes</h2>}
              <ul className="space-y-2">
                {resultados.slice(0, MAX_RESULTADOS).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="min-h-14 w-full rounded-md border bg-card p-3 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      onClick={() => elegir(c)}
                    >
                      <span className="block font-medium break-words">{nombreCliente(c)}</span>
                      {c.telefono && <span className="text-sm text-muted-foreground">{c.telefono}</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {buscando && resultados.length > MAX_RESULTADOS && (
                <p className="text-sm text-muted-foreground">
                  Hay {resultados.length - MAX_RESULTADOS} más. Escribe para encontrar al cliente.
                </p>
              )}
            </section>
          )}
        </>
      )}

      {sucursales.activas.length > 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ['Sucursal que recibe el pedido', 'sucursalOrigenId'],
              ['Sucursal que lo produce', 'sucursalProduccionId'],
            ] as const
          ).map(([etiqueta, clave]) => (
            <Campo key={clave} etiqueta={etiqueta}>
              {(a) => (
                <NativeSelect {...a} className="h-11" value={b[clave]} onChange={(e) => cambiar({ [clave]: e.target.value })}>
                  {!b[clave] && <OpcionTitulo>Elige una sucursal</OpcionTitulo>}
                  {sucursales.activas.map((s) => (
                    <NativeSelectOption key={s.id} value={s.id}>
                      {s.nombre}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
          ))}
        </div>
      )}

      {creando && <FormularioCliente cliente={null} onCreado={elegir} onCerrar={() => setCreando(false)} />}
    </>
  )
}
