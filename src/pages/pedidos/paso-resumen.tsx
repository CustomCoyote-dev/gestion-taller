import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { Casilla } from '@/components/casilla'
import { SemaforoDual } from '@/components/insignias-pedido'
import { MasDetalles } from '@/components/mas-detalles'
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
  anticipoFaltanteDe,
  cotizableDe,
  estadoArteDe,
  estadoPiezasDe,
  hoy,
  llevaMarca,
  puedeCobrar,
  redondear,
  totalesDe,
  totalNombresDe,
  totalPiezas,
} from '@/lib/pedidos'
import { esperadosDe, filasUsadas, textoFaltantes } from '@/lib/nombres'
import { pesos, plural } from '@/lib/texto'
import { CampoReferencia } from '@/pages/pedidos/campo-referencia'
import { CamposEntrega } from '@/pages/pedidos/campos-entrega'
import { EditorPrecios } from '@/pages/pedidos/editor-precios'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { SelectorAprobador } from '@/pages/pedidos/selector-aprobador'
import { SelectorIva } from '@/pages/pedidos/selector-iva'
import type { MetodoPago, Prioridad } from '@/types/database'

export function PasoResumen({ b, cambiar }: PropsPaso) {
  const cobra = puedeCobrar(usePerfil().rol)
  const disenos = useDisenos().data ?? []
  const { subtotal, iva, total } = totalesDe(b)
  const falta = cobra ? anticipoFaltanteDe(b) : 0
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
                  {p.tipo}
                  {llevaMarca(p.tipo) && p.marca && ` ${p.marca.trim()}`} · {ETIQUETA_SERVICIO[p.servicio]} · {plural(totalPiezas(p), 'pieza')}
                </p>
                <p className="text-sm break-words text-muted-foreground">
                  {p.ubicaciones.map((u) => u.ubicacion.trim() + (u.tipo === 'etiqueta' ? ' (etiqueta cosida)' : '')).join(', ')}
                </p>
                {totalNombresDe(p) > 0 && (
                  <p className="text-sm">
                    {plural(totalNombresDe(p), 'pieza')} con nombre
                    {esperadosDe(p) !== null && (
                      <span className="font-medium text-red-800">
                        {' '}
                        · {textoFaltantes(totalNombresDe(p) - filasUsadas(p.nombres).length)}
                      </span>
                    )}
                  </p>
                )}
                <SemaforoDual arte={estadoArteDe(p, disenos)} piezas={estadoPiezasDe(p)} />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="gap-4 p-4">
        <h2 className="font-semibold">Entrega</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha de entrega" ayuda="Si todavía no la sabes, déjala vacía y ponla después en el pedido.">
            {(a) => (
              <Input
                {...a}
                type="date"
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
        <CamposEntrega
          valor={b.entrega}
          cliente={b.cliente}
          sucursalSugerida={b.sucursalOrigenId || null}
          onCambiar={(cambios) => cambiar({ entrega: { ...b.entrega, ...cambios } })}
        />
      </Card>

      {cobra ? (
        <Card className="gap-4 p-4">
          <h2 className="font-semibold">Presupuesto</h2>
          {b.partidas.map((p, i) => (
            <EditorPrecios
              key={p.id}
              titulo={[b.partidas.length > 1 && `${i + 1}.`, p.tipo, llevaMarca(p.tipo) && p.marca?.trim()].filter(Boolean).join(' ')}
              cotizable={cotizableDe(p, disenos)}
              valor={p.precios}
              onCambiar={(precios) => cambiar({ partidas: b.partidas.map((x) => (x.id === p.id ? { ...x, precios } : x)) })}
            />
          ))}
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="text-right">{pesos(subtotal)}</dd>
            {b.iva > 0 && (
              <>
                <dt className="text-muted-foreground">IVA ({b.iva}%)</dt>
                <dd className="text-right">{pesos(iva)}</dd>
              </>
            )}
            <dt className="text-lg font-semibold">Total</dt>
            <dd className="text-right text-lg font-semibold">{pesos(total)}</dd>
          </dl>
          <MasDetalles titulo="IVA" resumen={b.iva ? `${b.iva}%` : 'Sin IVA'}>
            <SelectorIva valor={b.iva} onCambiar={(iva) => cambiar({ iva })} />
          </MasDetalles>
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
              <CampoReferencia
                metodo={b.abono.metodo}
                valor={b.abono.referencia}
                onCambiar={(referencia) => cambiarAbono({ referencia })}
              />
            </div>
          )}
          {abono > total && (
            <p className="text-sm font-medium text-amber-900">El abono es mayor que el total del pedido. Revísalo antes de guardar.</p>
          )}
          {falta > 0 && (
            <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              Faltan {pesos(falta)} del anticipo. Puedes guardar el pedido así: queda <strong>en espera de anticipo</strong>. Cuando
              el cliente lo confirme, registra el pago y ponle fecha de entrega.
            </p>
          )}
        </Card>
      ) : (
        <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          Los precios y abonos de este pedido los captura Tienda o un Administrador.
        </p>
      )}

      <Card className="gap-4 p-4">
        <MasDetalles titulo="Nota de turno" resumen={b.nota.trim() || 'Opcional'} abierto={b.nota !== ''}>
          <Campo etiqueta="Nota de turno" ayuda="Queda en la bitácora para quien siga con el pedido.">
            {(a) => <Textarea {...a} value={b.nota} onChange={(e) => cambiar({ nota: e.target.value })} />}
          </Campo>
        </MasDetalles>
        {falta === 0 && <SelectorAprobador valor={b.aprobadoPor} onCambiar={(aprobadoPor) => cambiar({ aprobadoPor })} />}
      </Card>
    </>
  )
}
