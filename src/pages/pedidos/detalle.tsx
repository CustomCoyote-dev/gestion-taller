import { useMutation } from '@tanstack/react-query'
import { Ban, ClipboardCheck, Ellipsis, HandCoins, Lock, Phone, Plus, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaEntrega } from '@/components/fecha-entrega'
import { InsigniaEstado, InsigniaPrioridad } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { nombreParticipante } from '@/hooks/use-participantes'
import { cambiarEstado, registrarEvento, usePedido, useRefrescarPedido, type PedidoDetalle } from '@/hooks/use-pedidos'
import { enTaller } from '@/lib/cola'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { admiteSolicitudes, anticipoEnEspera, congeladoParaTienda, diaLocal, fechaCompromisoIso, hoy, puedeCambiarProductos, puedeCobrar } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { fechaHora, pesos } from '@/lib/texto'
import { BotonHojaProduccion, MenuEnviarCliente } from '@/pages/documentos/botones'
import { BitacoraPedido } from '@/pages/pedidos/bitacora'
import { BloqueFinanciero, DialogoAbono } from '@/pages/pedidos/bloque-financiero'
import { EntregaPedido } from '@/pages/pedidos/editar-entrega'
import { EntregaCliente } from '@/pages/pedidos/entrega-cliente'
import { GestionTaller } from '@/pages/pedidos/gestion-taller'
import { mensajeAprobacion } from '@/pages/pedidos/guardar-pedido'
import { SelectorAprobador } from '@/pages/pedidos/selector-aprobador'
import { SolicitudesCambio } from '@/pages/pedidos/solicitudes-cambio'
import { TarjetaPartida } from '@/pages/pedidos/tarjeta-partida'

export default function PaginaDetallePedido() {
  const { id = '' } = useParams()
  const pedido = usePedido(id)

  if (pedido.data === undefined) {
    return pedido.isError ? (
      <ListaError error={pedido.error} reintentar={() => void pedido.refetch()} />
    ) : (
      <ListaCargando />
    )
  }
  if (pedido.data === null) {
    return (
      <PantallaMensaje
        icono={SearchX}
        titulo="No encontramos este pedido"
        acciones={
          <Button asChild className="h-12 px-6">
            <Link to="/pedidos">Ver todos los pedidos</Link>
          </Button>
        }
      >
        Puede haberse eliminado o la dirección está incompleta.
      </PantallaMensaje>
    )
  }
  return <Detalle key={id} pedido={pedido.data} />
}

function Detalle({ pedido }: { pedido: PedidoDetalle }) {
  const yo = usePerfil()
  const esAdmin = yo.rol === 'admin'
  const navigate = useNavigate()
  const refrescar = useRefrescarPedido()
  const [dialogo, setDialogo] = useState<'aprobar' | 'anticipo' | 'cancelar' | 'eliminar' | null>(null)
  const cerrar = () => setDialogo(null)

  const estado = pedido.estado_general
  const congelado = yo.rol === 'tienda' && congeladoParaTienda(estado)
  const gestiona = (esAdmin || yo.rol === 'encargado_taller') && enTaller(pedido)
  const falta = anticipoEnEspera(pedido)
  const puedeCancelar = !congelado && estado !== 'cancelado' && estado !== 'entregado'

  const cancelar = useMutation({
    mutationFn: async () => {
      await cambiarEstado(pedido, { estado_general: 'cancelado' })
      await registrarEvento({
        pedido_id: pedido.id,
        usuario_id: yo.id,
        tipo_evento: 'cambio_estado',
        mensaje: `Pedido cancelado. Estaba en “${ETIQUETA_ESTADO[estado]}”.`,
        datos_anteriores: { estado_general: estado },
        datos_nuevos: { estado_general: 'cancelado' },
      })
    },
    onSuccess: () => toast.success(`Se canceló el pedido ${pedido.folio}`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })

  const eliminar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('pedidos')
        .update({ eliminado_en: new Date().toISOString() })
        .eq('id', pedido.id)
        .select('id')
        .single()
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(`Se eliminó el pedido ${pedido.folio}`)
      void navigate('/pedidos', { replace: true })
      return refrescar(pedido.id)
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  return (
    <div className="space-y-4 lg:space-y-6">
      <EncabezadoDetalle
        volverA="/pedidos"
        textoVolver="Volver a pedidos"
        titulo={pedido.folio}
        insignias={
          <>
            <InsigniaEstado estado={estado} esperaAnticipo={falta > 0} />
            {pedido.prioridad !== 'normal' && <InsigniaPrioridad prioridad={pedido.prioridad} />}
            {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </>
        }
        accion={
          (puedeCancelar || esAdmin) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="-mr-3 size-12 shrink-0" aria-label="Más acciones">
                  <Ellipsis className="size-6" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {puedeCancelar && (
                  <DropdownMenuItem
                    className="min-h-12 text-base"
                    disabled={cancelar.isPending}
                    onSelect={() => setDialogo('cancelar')}
                  >
                    <Ban aria-hidden />
                    Cancelar
                  </DropdownMenuItem>
                )}
                {esAdmin && (
                  <DropdownMenuItem
                    variant="destructive"
                    className="min-h-12 text-base"
                    disabled={eliminar.isPending}
                    onSelect={() => setDialogo('eliminar')}
                  >
                    <Trash2 aria-hidden />
                    Eliminar
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />

      <Card className="gap-1.5 p-4">
        <p className="text-lg font-medium break-words">
          {pedido.clientes ? nombreCliente(pedido.clientes) : 'Cliente no disponible'}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <FechaEntrega pedido={pedido} />
          {pedido.clientes?.telefono && (
            <a
              href={`tel:${pedido.clientes.telefono}`}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm hover:underline"
            >
              <Phone className="size-4 text-muted-foreground" aria-hidden />
              {pedido.clientes.telefono}
            </a>
          )}
        </div>
        <EntregaPedido pedido={pedido} />
        {!gestiona && pedido.participantes_pedido.length > 0 && (
          <p className="text-sm break-words">
            Trabajan en el pedido: {pedido.participantes_pedido.map(nombreParticipante).join(', ')}
          </p>
        )}
        {/* Para cotejar con la Hoja de Producción impresa. */}
        <p className="text-sm text-muted-foreground">
          Versión v{pedido.version_orden} · Última modificación: {fechaHora(pedido.ultima_modificacion_en)}
        </p>
        {pedido.aprobacion_cliente && (
          <p className="text-sm text-muted-foreground">
            Aprobado{pedido.aprobado_por_nombre && ` por ${pedido.aprobado_por_nombre}`}
            {pedido.fecha_aprobacion && ` · ${fechaHora(pedido.fecha_aprobacion)}`}
          </p>
        )}
      </Card>

      {falta > 0 && (
        <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Faltan {pesos(falta)} del anticipo.{' '}
          {puedeCobrar(yo.rol)
            ? 'Cuando el cliente lo confirme, toca “Anticipo” para registrarlo.'
            : 'Tienda o un Administrador debe registrarlo para poder aprobar.'}
        </p>
      )}

      <div role="group" aria-label="Acciones del pedido" className="flex flex-wrap gap-2">
        {estado === 'listo_entrega' && <EntregaCliente pedido={pedido} />}
        {falta > 0 && puedeCobrar(yo.rol) ? (
          <Button className="h-11 max-sm:has-[>svg]:px-2" onClick={() => setDialogo('anticipo')}>
            <HandCoins aria-hidden />
            Anticipo
          </Button>
        ) : (
          estado === 'cotizacion' && (
            <Button className="h-11" onClick={() => setDialogo('aprobar')}>
              <ClipboardCheck aria-hidden />
              Aprobar
            </Button>
          )
        )}
        {puedeCobrar(yo.rol) && <MenuEnviarCliente pedidoId={pedido.id} corto={estado === 'cotizacion'} />}
        <BotonHojaProduccion pedidoId={pedido.id} />
      </div>

      {congelado && admiteSolicitudes(estado) && (
        <p className="flex items-start gap-2 rounded-md border border-sky-300 bg-sky-50 p-3 text-sky-900">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          Este pedido está congelado porque ya entró a producción. Para cambiar algo usa “Solicitar cambio”. Puedes seguir
          registrando abonos y notas.
        </p>
      )}

      <SolicitudesCambio pedido={pedido} />
      {gestiona && <GestionTaller pedido={pedido} />}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Productos</h2>
          {puedeCambiarProductos(yo.rol, pedido) && (
            <Button asChild variant="outline" className="h-11 bg-card">
              <Link to={`/pedidos/${pedido.id}/agregar`}>
                <Plus aria-hidden />
                Agregar producto
              </Link>
            </Button>
          )}
        </div>
        {pedido.partidas_pedido.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-muted-foreground">
            Este pedido no tiene productos. Su captura quedó incompleta.
          </p>
        ) : (
          <ul className="space-y-3">
            {pedido.partidas_pedido.map((p) => (
              <li key={p.id}>
                <TarjetaPartida pedido={pedido} partida={p} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <BloqueFinanciero pedido={pedido} congelado={congelado} />
      <BitacoraPedido pedidoId={pedido.id} />

      {dialogo === 'anticipo' && (
        <DialogoAbono
          pedido={pedido}
          montoInicial={falta}
          onCerrar={cerrar}
          // Cubierto: sigue poner la fecha y aprobar, sin buscar otro botón.
          onRegistrado={(monto) => monto >= falta && setDialogo('aprobar')}
        />
      )}
      {dialogo === 'aprobar' && <DialogoAprobar pedido={pedido} onCerrar={cerrar} />}
      <ConfirmarAccion
        abierto={dialogo === 'cancelar'}
        titulo={`¿Cancelar el pedido ${pedido.folio}?`}
        descripcion="Saldrá del trabajo pendiente del taller. Sus productos, abonos y bitácora se conservan."
        textoConfirmar="Cancelar pedido"
        onConfirmar={() => cancelar.mutate()}
        onCerrar={cerrar}
      />
      <ConfirmarEliminar
        nombre={dialogo === 'eliminar' ? pedido.folio : null}
        descripcion="Dejará de aparecer para todos. La información no se borra de la base de datos."
        onConfirmar={() => eliminar.mutate()}
        onCerrar={cerrar}
      />
    </div>
  )
}

function DialogoAprobar({ pedido, onCerrar }: { pedido: PedidoDetalle; onCerrar: () => void }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  const [nombre, setNombre] = useState('')
  const f = pedido.pedidos_financiero
  const falta = anticipoEnEspera(pedido)
  const [fecha, setFecha] = useState(pedido.fecha_compromiso ? diaLocal(pedido.fecha_compromiso) : '')

  const aprobar = useMutation({
    mutationFn: async () => {
      if (fecha && fecha < hoy()) throw new ErrorUsuario('La fecha de entrega ya pasó. Elige hoy o una fecha posterior')
      const aprobadoPor = nombre || yo.nombre_completo
      const final = await cambiarEstado(pedido, {
        estado_general: 'en_preparacion',
        aprobacion_cliente: true,
        fecha_compromiso: fecha ? fechaCompromisoIso(fecha) : null,
        aprobado_por_nombre: aprobadoPor,
        fecha_aprobacion: new Date().toISOString(),
      })
      await registrarEvento({
        pedido_id: pedido.id,
        usuario_id: yo.id,
        tipo_evento: 'aprobacion',
        mensaje: mensajeAprobacion(aprobadoPor, final),
        datos_anteriores: { estado_general: pedido.estado_general },
        datos_nuevos: { estado_general: final },
      })
      return final
    },
    onSuccess: (final) => {
      toast.success(`${pedido.folio} pasó a “${ETIQUETA_ESTADO[final]}”`)
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !aprobar.isPending && onCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Aprobar {pedido.folio}</DialogTitle>
          <DialogDescription>Confirma que el cliente aceptó la cotización. El pedido pasará a preparación.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            aprobar.mutate()
          }}
        >
          <Campo etiqueta="Fecha de entrega">
            {(a) => (
              <Input {...a} type="date" min={hoy()} className="h-11" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            )}
          </Campo>
          {!fecha && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              No has elegido la fecha de entrega. Puedes aprobar así: el pedido quedará marcado “Falta la fecha de entrega” hasta que
              la pongas.
            </p>
          )}
          <SelectorAprobador valor={nombre} onCambiar={setNombre} />
          {falta > 0 && (
            <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              Falta cubrir {pesos(falta)} del anticipo requerido.{' '}
              {puedeCobrar(yo.rol)
                ? 'Regístralo en “Presupuesto y pagos” para poder aprobar.'
                : 'Tienda o un Administrador debe registrar el abono para poder aprobar.'}
            </p>
          )}
          {!f && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Este pedido todavía no tiene precios ni anticipo capturados.
            </p>
          )}
          <MensajeError mensaje={aprobar.error && mensajeError(aprobar.error)} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={aprobar.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-11" disabled={aprobar.isPending || falta > 0}>
              {aprobar.isPending ? 'Guardando…' : fecha ? 'Aprobar y preparar' : 'Aprobar sin fecha'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
