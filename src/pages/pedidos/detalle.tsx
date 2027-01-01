import { useMutation } from '@tanstack/react-query'
import { Ban, ClipboardCheck, Ellipsis, HandCoins, Lock, Phone, Plus, SearchX, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { CampoFechaCarga } from '@/components/campo-fecha-carga'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaEntrega } from '@/components/fecha-entrega'
import { InsigniaEstado, InsigniaProduccion, InsigniaUrgente } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { NombreCliente } from '@/components/nombre-cliente'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Pestanas } from '@/components/pestanas'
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
import { usePerfil } from '@/contexts/auth-context'
import { nombreParticipante } from '@/hooks/use-participantes'
import { cambiarEstado, registrarEvento, usePedido, useRefrescarPedido, type PedidoDetalle } from '@/hooks/use-pedidos'
import { enTaller } from '@/lib/cola'
import { faltasDe, faltasParaFecha, porCompletar } from '@/lib/completo'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { admiteSolicitudes, anticipoEnEspera, congeladoParaTienda, diaLocal, fechaCompromisoIso, hoy, puedeCambiarProductos, puedeCobrar, textoProducto } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { fechaHora, pesos } from '@/lib/texto'
import { BotonHojaProduccion, MenuEnviarCliente } from '@/pages/documentos/botones'
import { BitacoraPedido } from '@/pages/pedidos/bitacora'
import { BloqueFinanciero, DialogoAbono } from '@/pages/pedidos/bloque-financiero'
import { EntregaPedido } from '@/pages/pedidos/editar-entrega'
import { EntregaCliente } from '@/pages/pedidos/entrega-cliente'
import { Faltantes, type PestanaPedido } from '@/pages/pedidos/faltantes'
import { GestionTaller } from '@/pages/pedidos/gestion-taller'
import { mensajeAprobacion } from '@/pages/pedidos/guardar-pedido'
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

  // En la dirección: al regresar de la guía o de agregar un producto se sigue en la misma pestaña.
  const [parametros, setParametros] = useSearchParams()
  const veHistorial = yo.rol !== 'operario'
  const pedida = parametros.get('ver')
  const pestana: PestanaPedido = pedida === 'productos' || (pedida === 'historial' && veHistorial) ? pedida : 'resumen'
  const [destino, setDestino] = useState<{ ancla: string } | null>(null)
  function irA(nueva: PestanaPedido, ancla?: string) {
    setParametros(nueva === 'resumen' ? {} : { ver: nueva }, { replace: true, preventScrollReset: true })
    setDestino(ancla ? { ancla } : null)
  }
  useEffect(() => {
    const elemento = destino && document.getElementById(destino.ancla)
    // Mientras su pestaña siga oculta no hay a dónde ir.
    if (!elemento || pestana !== 'productos') return
    elemento.scrollIntoView({ block: 'start' })
    elemento.focus({ preventScroll: true })
  }, [destino, pestana])

  const estado = pedido.estado_general
  const congelado = yo.rol === 'tienda' && congeladoParaTienda(estado)
  const gestiona = (esAdmin || yo.rol === 'encargado_taller') && enTaller(pedido)
  const falta = anticipoEnEspera(pedido)
  const faltas = faltasDe(pedido)
  const sinTrabas = faltasParaFecha(pedido).length === 0
  const fechaArriba = porCompletar(pedido) && sinTrabas && !pedido.fecha_compromiso
  const puedeCancelar = !congelado && estado !== 'cancelado' && estado !== 'entregado'
  // Igual que `eliminar_pedido` en la base. Con abonos, Tienda ve la opción y por qué no puede.
  const veEliminar = esAdmin || (yo.rol === 'tienda' && estado === 'cancelado')
  const tieneAbonos = !esAdmin && (pedido.pedidos_financiero?.anticipo_pagado ?? 0) > 0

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
      const { error } = await supabase.rpc('eliminar_pedido', { p_pedido_id: pedido.id })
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
            <InsigniaUrgente pedido={pedido} />
            {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </>
        }
        accion={
          (puedeCancelar || veEliminar) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="-mr-3 size-12 shrink-0" aria-label="Más acciones">
                  <Ellipsis className="size-6" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {puedeCancelar && (
                  <DropdownMenuItem
                    variant="destructive"
                    className="min-h-12 text-base"
                    disabled={cancelar.isPending}
                    onSelect={() => setDialogo('cancelar')}
                  >
                    <Ban aria-hidden />
                    Cancelar pedido
                  </DropdownMenuItem>
                )}
                {veEliminar && (
                  <DropdownMenuItem
                    variant="destructive"
                    className="min-h-12 text-base"
                    disabled={eliminar.isPending || tieneAbonos}
                    onSelect={() => setDialogo('eliminar')}
                  >
                    <Trash2 aria-hidden />
                    Eliminar pedido
                  </DropdownMenuItem>
                )}
                {veEliminar && tieneAbonos && (
                  <p className="px-2 pb-2 text-sm text-muted-foreground">Tiene abonos: solo un administrador puede eliminarlo.</p>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />

      <Card className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
        <NombreCliente cliente={pedido.clientes} className="text-lg" />
        {pedido.clientes?.telefono && (
          <a href={`tel:${pedido.clientes.telefono}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm hover:underline">
            <Phone className="size-4 text-muted-foreground" aria-hidden />
            {pedido.clientes.telefono}
          </a>
        )}
      </Card>

      <Pestanas
        etiqueta="Partes del pedido"
        opciones={[
          { valor: 'resumen', texto: 'Resumen' },
          { valor: 'productos', texto: 'Productos', cuantos: pedido.partidas_pedido.length },
          ...(veHistorial ? ([{ valor: 'historial', texto: 'Pagos e historial' }] as const) : []),
        ]}
        elegida={pestana}
        onElegir={(v) => irA(v)}
      />

      {/* Las tres siguen montadas: cambiar de pestaña no borra lo que se estaba escribiendo. */}
      <div hidden={pestana !== 'resumen'} className="space-y-4">
        {falta > 0 && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Faltan {pesos(falta)} del anticipo.{' '}
            {puedeCobrar(yo.rol)
              ? 'Cuando el cliente lo confirme, toca “Anticipo” para registrarlo.'
              : 'Tienda o un Administrador debe registrarlo para poder aprobar.'}
          </p>
        )}
        {porCompletar(pedido) && <Faltantes pedido={pedido} irA={irA} />}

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
            El taller ya empezó este pedido. Para cambiar algo usa “Solicitar cambio”.
          </p>
        )}

        <Card className="gap-1.5 p-4">
          {/* Si ya se puede poner, está arriba, entre lo que falta. */}
          {!fechaArriba && <FechaEntrega pedido={pedido} sinTrabas={sinTrabas} completo={faltas.length === 0} />}
          <EntregaPedido pedido={pedido} />
          {pedido.partidas_pedido.length > 0 && (
            <ul className="space-y-1 border-t py-2">
              {pedido.partidas_pedido.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-0 font-medium break-words">{textoProducto(p)}</span>
                  {enTaller(pedido) && <InsigniaProduccion estado={p.estado_produccion} />}
                </li>
              ))}
            </ul>
          )}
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

        <SolicitudesCambio pedido={pedido} />
        {(gestiona || (esAdmin && porCompletar(pedido))) && <GestionTaller pedido={pedido} />}
      </div>

      <section hidden={pestana !== 'productos'} aria-label="Productos" className="space-y-3">
        {puedeCambiarProductos(yo.rol, pedido) && (
          <Button asChild variant="outline" className="h-11 bg-card">
            <Link to={`/pedidos/${pedido.id}/agregar`}>
              <Plus aria-hidden />
              Agregar producto
            </Link>
          </Button>
        )}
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

      {veHistorial && (
        <div hidden={pestana !== 'historial'} className="space-y-4 lg:space-y-6">
          <BloqueFinanciero pedido={pedido} congelado={congelado} />
          <BitacoraPedido pedidoId={pedido.id} />
        </div>
      )}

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
  const f = pedido.pedidos_financiero
  const falta = anticipoEnEspera(pedido)
  const faltas = faltasDe(pedido)
  const sinTrabas = faltasParaFecha(pedido).length === 0
  const enCero = puedeCobrar(yo.rol) && !(f && f.total > 0)
  const [confirmandoCero, setConfirmandoCero] = useState(false)
  const [fecha, setFecha] = useState(pedido.fecha_compromiso ? diaLocal(pedido.fecha_compromiso) : '')

  const aprobar = useMutation({
    mutationFn: async () => {
      if (sinTrabas && fecha && fecha < hoy()) throw new ErrorUsuario('La fecha de entrega ya pasó. Elige hoy o una fecha posterior')
      const final = await cambiarEstado(pedido, {
        estado_general: 'en_preparacion',
        aprobacion_cliente: true,
        ...(sinTrabas && { fecha_compromiso: fecha ? fechaCompromisoIso(fecha) : null }),
        aprobado_por_nombre: yo.nombre_completo,
        fecha_aprobacion: new Date().toISOString(),
      })
      await registrarEvento({
        pedido_id: pedido.id,
        usuario_id: yo.id,
        tipo_evento: 'aprobacion',
        mensaje: mensajeAprobacion(yo.nombre_completo, final),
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
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Aprobar {pedido.folio}</DialogTitle>
          <DialogDescription>Confirma que el cliente aceptó. Queda anotado a tu nombre.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (enCero) setConfirmandoCero(true)
            else aprobar.mutate()
          }}
        >
          {sinTrabas ? (
            <>
              <CampoFechaCarga valor={fecha} onCambiar={setFecha} />
              {faltas.length > 0 ? (
                <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  Falta: {faltas.join(', ')}. El taller lo prepara y lo empieza cuando esté listo.
                  {!fecha && ' Sin fecha, la fija el taller y te avisa.'}
                </p>
              ) : !fecha && (
                <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  Sin fecha, el pedido queda “Esperando fecha”: el taller la fija y te avisa, o la pones tú después.
                </p>
              )}
            </>
          ) : (
            falta === 0 && (
              <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Quedará “Por completar”: el taller no lo puede empezar todavía. Falta: {faltas.join(', ')}. La fecha de entrega se pone después.
              </p>
            )
          )}
          {falta > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Falta cubrir {pesos(falta)} del anticipo requerido.{' '}
              {puedeCobrar(yo.rol)
                ? 'Regístralo en “Pagos e historial” para poder aprobar.'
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
              {aprobar.isPending ? 'Guardando…' : faltas.length === 0 && fecha ? 'Aprobar y pasar al taller' : 'Aprobar'}
            </Button>
          </DialogFooter>
        </form>
        <ConfirmarAccion
          abierto={confirmandoCero}
          titulo="Este pedido está en $0"
          descripcion="¿Seguro que quieres confirmarlo así?"
          textoConfirmar="Sí, confirmar en $0"
          destructiva={false}
          onConfirmar={() => aprobar.mutate()}
          onCerrar={() => setConfirmandoCero(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
