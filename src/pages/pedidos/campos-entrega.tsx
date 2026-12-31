import { Store, Truck } from 'lucide-react'
import { useEffect } from 'react'
import { Campo } from '@/components/campo'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useSucursales } from '@/hooks/use-sucursales'
import { datosDeEnvio, sucursalesDeEntrega, type EntregaBorrador } from '@/lib/entrega'
import type { Cliente } from '@/types/database'

/** En tienda pide la sucursal; en envío, los datos de quien recibe. Lo usan el asistente y el pedido. */
export function CamposEntrega({
  valor: e,
  cliente,
  sucursalSugerida,
  onCambiar,
}: {
  valor: EntregaBorrador
  cliente: Partial<Pick<Cliente, 'nombre_contacto' | 'nombre_empresa' | 'telefono' | 'direccion_entrega'>> | null
  sucursalSugerida: string | null
  onCambiar: (cambios: Partial<EntregaBorrador>) => void
}) {
  const { todas, activas } = useSucursales()
  const tiendas = sucursalesDeEntrega(activas)
  // Una sucursal que se desactivó después se sigue viendo en su pedido.
  const elegida = todas.find((s) => s.id === e.sucursalId)
  const opciones = elegida && !tiendas.includes(elegida) ? [...tiendas, elegida] : tiendas
  const inicial =
    e.sucursalId || tiendas.length === 0
      ? null
      : (tiendas.find((s) => s.id === sucursalSugerida) ?? (tiendas.length === 1 ? tiendas[0] : null))?.id

  useEffect(() => {
    if (inicial) onCambiar({ sucursalId: inicial })
    // Solo al proponer la sucursal: `onCambiar` cambia en cada dibujo.
  }, [inicial])

  return (
    <>
      <div role="group" aria-label="Tipo de entrega" className="grid grid-cols-2 gap-2 sm:max-w-md">
        <Button
          type="button"
          variant={e.tipo === 'tienda' ? 'default' : 'outline'}
          aria-pressed={e.tipo === 'tienda'}
          className="h-12"
          onClick={() => onCambiar({ tipo: 'tienda' })}
        >
          <Store aria-hidden />
          En tienda
        </Button>
        <Button
          type="button"
          variant={e.tipo === 'envio' ? 'default' : 'outline'}
          aria-pressed={e.tipo === 'envio'}
          className="h-12"
          onClick={() => onCambiar(datosDeEnvio(e, cliente))}
        >
          <Truck aria-hidden />
          Envío
        </Button>
      </div>

      {e.tipo === 'tienda' ? (
        <div className="sm:max-w-md">
          <Campo etiqueta="Sucursal donde recoge">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={e.sucursalId}
                onChange={(ev) => onCambiar({ sucursalId: ev.target.value })}
              >
                {!e.sucursalId && <OpcionTitulo>Elige una sucursal</OpcionTitulo>}
                {opciones.map((s) => (
                  <NativeSelectOption key={s.id} value={s.id}>
                    {s.nombre}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Quién recibe">
            {(a) => (
              <Input {...a} autoComplete="off" className="h-11" value={e.recibe} onChange={(ev) => onCambiar({ recibe: ev.target.value })} />
            )}
          </Campo>
          <Campo etiqueta="Teléfono">
            {(a) => (
              <Input
                {...a}
                type="tel"
                autoComplete="off"
                className="h-11"
                value={e.telefono}
                onChange={(ev) => onCambiar({ telefono: ev.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Dirección de envío">
            {(a) => (
              <Textarea
                {...a}
                required
                placeholder="Calle, número, colonia, C.P., ciudad y estado"
                value={e.direccion}
                onChange={(ev) => onCambiar({ direccion: ev.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Indicaciones (opcional)">
            {(a) => (
              <Textarea
                {...a}
                placeholder="Referencias, horario…"
                value={e.indicaciones}
                onChange={(ev) => onCambiar({ indicaciones: ev.target.value })}
              />
            )}
          </Campo>
        </div>
      )}
    </>
  )
}
