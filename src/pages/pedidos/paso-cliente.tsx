import { ArrowDownUp, Check, Plus, UserRoundCheck } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { useMostrarMas } from '@/components/mostrar-mas'
import { NombreCliente } from '@/components/nombre-cliente'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ZonaError } from '@/components/zona-error'
import { usePerfil } from '@/contexts/auth-context'
import { useClientes } from '@/hooks/use-clientes'
import { useSucursales } from '@/hooks/use-sucursales'
import { coincideCliente, porNombreCliente } from '@/lib/clientes'
import { entregaNueva } from '@/lib/entrega'
import { CAMPO, type Borrador } from '@/lib/pedidos'
import { FormularioCliente } from '@/pages/clientes/formulario-cliente'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import type { Cliente } from '@/types/database'

const ORDENES = {
  az: { texto: 'Nombre, de la A a la Z', comparar: porNombreCliente },
  za: { texto: 'Nombre, de la Z a la A', comparar: (a: Cliente, b: Cliente) => porNombreCliente(b, a) },
  nuevos: {
    texto: 'Registrados más recientes',
    comparar: (a: Cliente, b: Cliente) => b.creado_en.localeCompare(a.creado_en) || porNombreCliente(a, b),
  },
}
type Orden = keyof typeof ORDENES

export function PasoCliente({
  b,
  cambiar,
  onElegido,
}: PropsPaso & {
  /** Con una sola sucursal no queda nada más que elegir aquí: sigue el paso 2. */
  onElegido: (cambios: Partial<Borrador>) => void
}) {
  const { rol } = usePerfil()
  const clientes = useClientes()
  const sucursales = useSucursales()
  const [busqueda, setBusqueda] = useState('')
  const variasSucursales = sucursales.activas.length > 1
  // Con varias sucursales, ya elegido el cliente, lo que falta es la sucursal: la lista se pliega.
  const [cambiando, setCambiando] = useState(false)
  const abierta = !b.cliente || !variasSucursales || cambiando
  const [orden, setOrden] = useState<Orden>('az')
  const [creando, setCreando] = useState(false)

  function elegir(cliente: Cliente) {
    const cambios: Partial<Borrador> = {
      cliente,
      // Los diseños y los datos de envío son de cada cliente: los de antes ya no aplican.
      ...(cliente.id !== b.cliente?.id && {
        entrega: entregaNueva(),
        disenosPrevios: [],
        partidas: b.partidas.map((p) => ({
          ...p,
          ubicaciones: p.ubicaciones.map((u) => ({ ...u, disenoId: '' })),
        })),
      }),
    }
    if (!variasSucursales) return onElegido(cambios)
    cambiar(cambios)
    setBusqueda('')
    setCambiando(false)
  }

  const resultados = (clientes.data ?? []).filter((c) => coincideCliente(c, busqueda)).sort(ORDENES[orden].comparar)
  const { mostrados, boton: botonMas } = useMostrarMas(resultados)

  return (
    <>
      {b.cliente && (
        <Card className="flex-row flex-wrap items-center justify-between gap-4 border-primary p-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserRoundCheck className="size-6 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Cliente del pedido</p>
              <NombreCliente cliente={b.cliente} />
              {b.cliente.telefono && <p className="text-sm text-muted-foreground">{b.cliente.telefono}</p>}
            </div>
          </div>
          {!abierta && (
            <Button variant="outline" className="h-11" onClick={() => setCambiando(true)}>
              Cambiar cliente
            </Button>
          )}
        </Card>
      )}
      {abierta && (
        <ZonaError campo={CAMPO.cliente} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1">
              <Input
                type="search"
                aria-label="Buscar cliente por empresa, contacto o teléfono"
                autoComplete="off"
                placeholder="Buscar cliente"
                className="h-12 min-w-0 flex-1 rounded-r-none bg-card focus-visible:z-10"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="-ml-px size-12 shrink-0 rounded-l-none bg-card"
                    aria-label={`Ordenar clientes. Ahora: ${ORDENES[orden].texto}`}
                    title="Ordenar"
                  >
                    <ArrowDownUp aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Ordenar por</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={orden}
                    onValueChange={(valor) => setOrden(valor as Orden)}
                  >
                    {Object.entries(ORDENES).map(([valor, { texto }]) => (
                      <DropdownMenuRadioItem key={valor} value={valor} className="min-h-11">
                        {texto}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {(rol === 'admin' || rol === 'tienda') && (
              <Button variant="outline" className="h-12" onClick={() => setCreando(true)}>
                <Plus aria-hidden />
                Nuevo cliente
              </Button>
            )}
          </div>

          <section aria-label="Clientes" className="space-y-3">
            {clientes.data === undefined ? (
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
              <>
                <ul className="divide-y overflow-hidden rounded-md border bg-card">
                  {mostrados.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        aria-current={c.id === b.cliente?.id || undefined}
                        className="relative min-h-14 w-full px-3 py-2 text-left outline-none aria-[current]:bg-primary/5 aria-[current]:pr-11 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                        onClick={() => elegir(c)}
                      >
                        <NombreCliente cliente={c} />
                        {c.telefono && <span className="text-sm text-muted-foreground">{c.telefono}</span>}
                        {c.id === b.cliente?.id && <Check className="absolute top-1/2 right-3 size-5 -translate-y-1/2 text-primary" aria-hidden />}
                      </button>
                    </li>
                  ))}
                </ul>
                {botonMas}
              </>
            )}
          </section>
        </ZonaError>
      )}

      {variasSucursales && (
        <ZonaError campo={CAMPO.sucursales} className="grid gap-4 space-y-0 sm:grid-cols-2">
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
        </ZonaError>
      )}

      {creando && <FormularioCliente cliente={null} onCreado={elegir} onCerrar={() => setCreando(false)} />}
    </>
  )
}
