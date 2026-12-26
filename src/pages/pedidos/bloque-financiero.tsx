import { useMutation } from '@tanstack/react-query'
import { HandCoins, Pencil, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { usePagos, useRefrescarPedido, type PagoConAutor, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_METODO_PAGO } from '@/lib/etiquetas'
import { totalNombres } from '@/lib/nombres'
import {
  aNumero,
  bordadoIncluido,
  calcularTotales,
  etiquetaBordado,
  importePartida,
  preciosValidos,
  puedeCobrar,
  redondear,
  tasaIvaDe,
  type Cotizable,
  type PreciosBorrador,
} from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { fechaHora, pesos, textoONulo } from '@/lib/texto'
import { CampoReferencia, llevaReferencia } from '@/pages/pedidos/campo-referencia'
import { EditorPrecios } from '@/pages/pedidos/editor-precios'
import { SelectorIva } from '@/pages/pedidos/selector-iva'
import type { MetodoPago } from '@/types/database'

export function BloqueFinanciero({ pedido, congelado }: { pedido: PedidoDetalle; congelado: boolean }) {
  const cobra = puedeCobrar(usePerfil().rol)
  const [dialogo, setDialogo] = useState<'abono' | 'precios' | null>(null)
  const f = pedido.pedidos_financiero
  const sinPrecios = !f || pedido.partidas_pedido.some((p) => !p.partidas_precios)
  const cancelado = pedido.estado_general === 'cancelado'
  // Un bordado que se agregó después de cotizar.
  const porCotizar = pedido.partidas_pedido.flatMap((p) => {
    if (p.partidas_precios?.precio_prenda == null) return []
    const incluido = bordadoIncluido(p.tipo_producto, p.origen_mercancia, p.ubicaciones_partida)
    return p.ubicaciones_partida
      .filter((u) => u.tipo === 'diseno' && !u.ubicaciones_precios && u.id !== incluido)
      .map((u) => `${p.tipo_producto}, ${u.ubicacion}`)
  })

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Presupuesto y pagos</h2>
        {cobra && !cancelado && (
          <div className="flex flex-wrap gap-2">
            {!congelado && pedido.partidas_pedido.length > 0 && (
              <Button variant="outline" className="h-11" onClick={() => setDialogo('precios')}>
                <Pencil aria-hidden />
                {sinPrecios ? 'Capturar precios' : 'Editar precios'}
              </Button>
            )}
            <Button className="h-11" onClick={() => setDialogo('abono')}>
              <HandCoins aria-hidden />
              Registrar abono
            </Button>
          </div>
        )}
      </div>

      <Card className="gap-4 p-4">
        {f ? (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Dato etiqueta="Subtotal" valor={f.subtotal} />
            <Dato etiqueta={tasaIvaDe(f) ? `IVA (${tasaIvaDe(f)}%)` : 'IVA'} valor={f.iva} />
            <Dato etiqueta="Total" valor={f.total} fuerte />
            <Dato etiqueta="Anticipo requerido" valor={f.anticipo_requerido} />
            <Dato etiqueta="Pagado" valor={f.anticipo_pagado} />
            <Dato etiqueta="Saldo pendiente" valor={f.saldo_pendiente} fuerte />
          </dl>
        ) : (
          <p className="text-muted-foreground">
            Todavía no se capturan los precios.{!cobra && ' Lo hace Tienda o un Administrador.'}
          </p>
        )}
        {porCotizar.length > 0 && !cancelado && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm break-words text-amber-900">
            Sin precio: {porCotizar.join('; ')}.
          </p>
        )}
        {/* Se monta solo para quien puede leer la tabla: al encargado se la bloquea el RLS. */}
        {cobra && <ListaPagos pedido={pedido} />}
      </Card>

      {dialogo === 'abono' && <DialogoAbono pedido={pedido} onCerrar={() => setDialogo(null)} />}
      {dialogo === 'precios' && <DialogoPrecios pedido={pedido} onCerrar={() => setDialogo(null)} />}
    </section>
  )
}

function Dato({ etiqueta, valor, fuerte = false }: { etiqueta: string; valor: number; fuerte?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{etiqueta}</dt>
      <dd className={fuerte ? 'text-lg font-semibold' : 'font-medium'}>{pesos(valor)}</dd>
    </div>
  )
}

function ListaPagos({ pedido }: { pedido: PedidoDetalle }) {
  const esAdmin = usePerfil().rol === 'admin'
  const pagos = usePagos(pedido.id)
  const refrescar = useRefrescarPedido()
  const [porEliminar, setPorEliminar] = useState<PagoConAutor | null>(null)

  const eliminar = useMutation({
    mutationFn: async (pago: PagoConAutor) => {
      const { error } = await supabase.from('pagos_pedido').delete().eq('id', pago.id).select('id').single()
      if (error) throw error
    },
    onSuccess: () => toast.success('Se eliminó el abono'),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })

  if (pagos.data === undefined) {
    return pagos.isError ? (
      <ListaError error={pagos.error} reintentar={() => void pagos.refetch()} />
    ) : (
      <ListaCargando />
    )
  }

  return (
    <div className="space-y-2 border-t pt-4">
      <h3 className="font-medium">Abonos</h3>
      {pagos.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay abonos.</p>
      ) : (
        <ul className="divide-y">
          {pagos.data.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 basis-56 text-sm">
                <p className="text-base font-medium">
                  {pesos(p.monto)} · {ETIQUETA_METODO_PAGO[p.metodo_pago]}
                </p>
                <p className="text-muted-foreground">
                  {fechaHora(p.creado_en)} · Recibió {p.perfiles_usuarios?.nombre_completo ?? 'usuario desconocido'}
                </p>
                {p.referencia && <p className="break-words">Referencia: {p.referencia}</p>}
                {p.notas && <p className="break-words whitespace-pre-line">{p.notas}</p>}
              </div>
              {esAdmin && (
                <Button
                  variant="outline"
                  className="h-11 text-destructive"
                  disabled={eliminar.isPending}
                  onClick={() => setPorEliminar(p)}
                >
                  <Trash2 aria-hidden />
                  Eliminar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmarEliminar
        nombre={porEliminar && `el abono de ${pesos(porEliminar.monto)}`}
        descripcion="Se borra definitivamente y el saldo del pedido se recalcula."
        onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
        onCerrar={() => setPorEliminar(null)}
      />
    </div>
  )
}

export function DialogoAbono({
  pedido,
  montoInicial = 0,
  onCerrar,
  onRegistrado,
}: {
  pedido: PedidoDetalle
  montoInicial?: number
  onCerrar: () => void
  onRegistrado?: (monto: number) => void
}) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  // Id fijo: reintentar tras perder la conexión no registra el abono dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [monto, setMonto] = useState(montoInicial > 0 ? String(montoInicial) : '')
  const [metodo, setMetodo] = useState<MetodoPago>(montoInicial > 0 ? 'transferencia' : 'efectivo')
  const [referencia, setReferencia] = useState('')
  const [notas, setNotas] = useState('')
  const saldo = pedido.pedidos_financiero?.saldo_pendiente ?? 0

  const guardar = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const cantidad = redondear(aNumero(monto))
      if (cantidad <= 0 || cantidad >= 1e10) throw new ErrorUsuario('Escribe un monto válido')
      const { error } = await supabase.from('pagos_pedido').upsert(
        {
          id,
          pedido_id: pedido.id,
          monto: cantidad,
          metodo_pago: metodo,
          referencia: llevaReferencia(metodo) ? textoONulo(referencia) : null,
          notas: textoONulo(notas),
          recibido_por: yo.id,
        },
        { ignoreDuplicates: true },
      )
      if (error) throw error
      return cantidad
    },
    onSuccess: (cantidad) => {
      toast.success(`Se registró el abono de ${pesos(cantidad)}`)
      onCerrar()
      onRegistrado?.(cantidad)
      // Pagado y saldo los recalcula la base: se vuelven a leer.
      return refrescar(pedido.id)
    },
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar abono</DialogTitle>
          <DialogDescription>
            {pedido.folio} · Saldo pendiente: {pesos(saldo)}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            guardar.mutate()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Monto ($)">
              {(a) => <CampoNumero {...a} required value={monto} onValor={setMonto} />}
            </Campo>
            <Campo etiqueta="Método de pago">
              {(a) => (
                <NativeSelect {...a} className="h-11" value={metodo} onChange={(e) => setMetodo(e.target.value as MetodoPago)}>
                  {Object.entries(ETIQUETA_METODO_PAGO).map(([valor, texto]) => (
                    <NativeSelectOption key={valor} value={valor}>
                      {texto}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
          </div>
          {aNumero(monto) > saldo && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              El abono es mayor que el saldo pendiente. Revísalo antes de guardar.
            </p>
          )}
          <CampoReferencia metodo={metodo} valor={referencia} onCambiar={setReferencia} />
          <Campo etiqueta="Notas">{(a) => <Textarea {...a} value={notas} onChange={(e) => setNotas(e.target.value)} />}</Campo>
          <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Registrar abono'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function cotizableGuardado(p: PartidaDetalle): Cotizable {
  const incluido = bordadoIncluido(p.tipo_producto, p.origen_mercancia, p.ubicaciones_partida)
  return {
    tipo: p.tipo_producto,
    servicio: p.servicio,
    piezas: p.cantidad_total_piezas,
    nombres: totalNombres(p),
    bordados: p.ubicaciones_partida
      .filter((u) => u.tipo === 'diseno')
      .map((u) => ({
        id: u.id,
        etiqueta: etiquetaBordado(u.ubicacion, u.disenos_boveda?.nombre_diseno),
        incluido: u.id === incluido,
      })),
  }
}

const texto = (precio: number | null | undefined) => (precio == null ? '' : String(precio))

function preciosGuardados(p: PartidaDetalle): PreciosBorrador {
  const g = p.partidas_precios
  return {
    // Los pedidos de antes tienen un solo precio por pieza: se ve completo en la prenda.
    prenda: texto(g?.precio_prenda ?? g?.precio_unitario),
    bordados: Object.fromEntries(p.ubicaciones_partida.map((u) => [u.id, texto(u.ubicaciones_precios?.precio)])),
    nombre: texto(g?.precio_nombre),
    ponchado: texto(g?.precio_ponchado),
  }
}

/** También para los pedidos que levanta el encargado, que nacen sin precios. */
function DialogoPrecios({ pedido, onCerrar }: { pedido: PedidoDetalle; onCerrar: () => void }) {
  const refrescar = useRefrescarPedido()
  const f = pedido.pedidos_financiero
  // Se fija al abrir: si otra persona cambia los productos, la base lo detecta.
  const [partidas] = useState(() => pedido.partidas_pedido.map((p) => ({ p, cotizable: cotizableGuardado(p) })))
  const [precios, setPrecios] = useState<Record<string, PreciosBorrador>>(() =>
    Object.fromEntries(pedido.partidas_pedido.map((p) => [p.id, preciosGuardados(p)])),
  )
  const [tasa, setTasa] = useState(() => tasaIvaDe(f))
  const [anticipo, setAnticipo] = useState(f?.anticipo_requerido ? String(f.anticipo_requerido) : '')

  const filas = partidas.map(({ p, cotizable }) => ({ id: p.id, ...importePartida(cotizable, precios[p.id]) }))
  const totales = calcularTotales(
    filas.map((x) => x.importe),
    tasa,
  )

  const guardar = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      if (!Object.values(precios).every(preciosValidos)) throw new ErrorUsuario('Revisa los precios')
      if (totales.total >= 1e10) throw new ErrorUsuario('El total es demasiado grande. Revisa los precios')
      const requerido = redondear(aNumero(anticipo))
      if (requerido < 0 || requerido > totales.total) {
        throw new ErrorUsuario('El anticipo requerido no puede ser mayor que el total')
      }
      const { error } = await supabase.rpc('guardar_precios', {
        p_pedido_id: pedido.id,
        p_partidas: filas.map(({ id, prenda, nombre, ponchado, bordados }) => ({
          id,
          prenda,
          nombre,
          ponchado,
          ubicaciones: bordados,
        })),
        p_tasa: tasa,
        p_anticipo: requerido,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Se guardaron los precios')
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Precios de {pedido.folio}</DialogTitle>
          <DialogDescription>Los totales se calculan solos.</DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="space-y-4">
          {partidas.map(({ p, cotizable }) => (
            <EditorPrecios
              key={p.id}
              titulo={[p.tipo_producto, p.marca].filter(Boolean).join(' ')}
              cotizable={cotizable}
              valor={precios[p.id]}
              onCambiar={(nuevos) => setPrecios((antes) => ({ ...antes, [p.id]: nuevos }))}
            />
          ))}
          <SelectorIva valor={tasa} onCambiar={setTasa} />
          <Campo etiqueta="Anticipo requerido ($)">
            {(a) => <CampoNumero {...a} value={anticipo} onValor={setAnticipo} />}
          </Campo>
          <p className="font-medium" aria-live="polite">
            Total: {pesos(totales.total)}
          </p>
          <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar precios'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
