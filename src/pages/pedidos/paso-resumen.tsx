import { Campo } from '@/components/campo'
import { Casilla } from '@/components/casilla'
import { SemaforoDual } from '@/components/insignias-pedido'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useDisenos } from '@/hooks/use-disenos'
import { ETIQUETA_METODO_PAGO, ETIQUETA_PRIORIDAD, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  aNumero,
  estadoArteDe,
  estadoPiezasDe,
  hoy,
  puedeCobrar,
  redondear,
  subtotalPartida,
  totalesDe,
  totalPiezas,
} from '@/lib/pedidos'
import { pesos, plural } from '@/lib/texto'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { CampoNumero } from '@/pages/pedidos/paso-productos'
import type { MetodoPago, Prioridad } from '@/types/database'

export function PasoResumen({ b, cambiar }: PropsPaso) {
  const cobra = puedeCobrar(usePerfil().rol)
  const disenos = useDisenos().data ?? []
  const { subtotal, iva, total } = totalesDe(b)
  const abono = b.abono.activo ? redondear(aNumero(b.abono.monto)) : 0
  const cambiarAbono = (cambios: Partial<typeof b.abono>) => cambiar({ abono: { ...b.abono, ...cambios } })

  return (
    <>
      <Card className="gap-3 p-4">
        <h2 className="font-semibold">Resumen</h2>
        <p className="break-words">{b.cliente && nombreCliente(b.cliente)}</p>
        <ul className="divide-y">
          {b.partidas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 basis-56 space-y-2">
                <p className="font-medium">
                  {p.tipo} · {ETIQUETA_SERVICIO[p.servicio]} · {plural(totalPiezas(p), 'pieza')}
                </p>
                <p className="text-sm break-words text-muted-foreground">
                  {p.ubicaciones.map((u) => u.ubicacion.trim()).join(', ')}
                </p>
                <SemaforoDual arte={estadoArteDe(p, disenos)} piezas={estadoPiezasDe(p)} />
              </div>
              {cobra && <p className="font-medium">{pesos(subtotalPartida(aNumero(p.precio), totalPiezas(p)))}</p>}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="gap-4 p-4">
        <h2 className="font-semibold">Entrega</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha compromiso">
            {(a) => (
              <Input
                {...a}
                type="date"
                required
                min={hoy()}
                className="h-11"
                value={b.fechaCompromiso}
                onChange={(e) => cambiar({ fechaCompromiso: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Prioridad">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={b.prioridad}
                onChange={(e) => cambiar({ prioridad: e.target.value as Prioridad })}
              >
                {Object.entries(ETIQUETA_PRIORIDAD).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
        </div>
      </Card>

      {cobra ? (
        <Card className="gap-4 p-4">
          <h2 className="font-semibold">Presupuesto</h2>
          <Casilla etiqueta="Incluir IVA (16%)" marcada={b.iva} onCambiar={(marcada) => cambiar({ iva: marcada })} />
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="text-right">{pesos(subtotal)}</dd>
            {b.iva && (
              <>
                <dt className="text-muted-foreground">IVA</dt>
                <dd className="text-right">{pesos(iva)}</dd>
              </>
            )}
            <dt className="text-lg font-semibold">Total</dt>
            <dd className="text-right text-lg font-semibold">{pesos(total)}</dd>
          </dl>
          <Campo etiqueta="Anticipo requerido ($)" ayuda="Déjalo vacío si no pides anticipo.">
            {(a) => (
              <CampoNumero {...a} className="sm:max-w-48" value={b.anticipo} onValor={(anticipo) => cambiar({ anticipo })} />
            )}
          </Campo>
          <Casilla
            etiqueta="Registrar un abono inicial"
            marcada={b.abono.activo}
            onCambiar={(activo) => cambiarAbono({ activo })}
          />
          {b.abono.activo && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo etiqueta="Monto recibido ($)">
                {(a) => <CampoNumero {...a} value={b.abono.monto} onValor={(monto) => cambiarAbono({ monto })} />}
              </Campo>
              <Campo etiqueta="Método de pago">
                {(a) => (
                  <NativeSelect
                    {...a}
                    className="h-11"
                    value={b.abono.metodo}
                    onChange={(e) => cambiarAbono({ metodo: e.target.value as MetodoPago })}
                  >
                    {Object.entries(ETIQUETA_METODO_PAGO).map(([valor, texto]) => (
                      <NativeSelectOption key={valor} value={valor}>
                        {texto}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Campo>
              <Campo etiqueta="Referencia">
                {(a) => (
                  <Input
                    {...a}
                    autoComplete="off"
                    className="h-11"
                    value={b.abono.referencia}
                    onChange={(e) => cambiarAbono({ referencia: e.target.value })}
                  />
                )}
              </Campo>
            </div>
          )}
          {abono > total && (
            <p className="text-sm font-medium text-amber-900">El abono es mayor que el total del pedido. Revísalo antes de guardar.</p>
          )}
          {!b.cliente?.credito_autorizado && abono < aNumero(b.anticipo) && (
            <p className="text-sm font-medium text-amber-900">
              Falta cubrir {pesos(redondear(aNumero(b.anticipo) - abono))} del anticipo requerido. Sin él, solo se puede guardar
              como cotización.
            </p>
          )}
        </Card>
      ) : (
        <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          Los precios y abonos de este pedido los captura Tienda o un Administrador.
        </p>
      )}

      <Card className="gap-4 p-4">
        <Campo etiqueta="Nota de turno (opcional)" ayuda="Queda en la bitácora para quien siga con el pedido.">
          {(a) => <Textarea {...a} value={b.nota} onChange={(e) => cambiar({ nota: e.target.value })} />}
        </Campo>
        <Campo etiqueta="¿Quién aprobó? (opcional)" ayuda="Solo se usa al enviar a preparación: confirma que el cliente ya aceptó.">
          {(a) => (
            <Input
              {...a}
              autoComplete="off"
              className="h-11"
              value={b.aprobadoPor}
              onChange={(e) => cambiar({ aprobadoPor: e.target.value })}
            />
          )}
        </Campo>
      </Card>
    </>
  )
}
