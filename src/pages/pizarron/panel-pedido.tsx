import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Check, ChevronRight, ExternalLink, Palette, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { IconoServicio } from '@/components/icono-servicio'
import { FechaCompromiso, InsigniaEstado, InsigniaProduccion } from '@/components/insignias-pedido'
import { MensajeError } from '@/components/mensaje-error'
import { Miniatura } from '@/components/miniatura'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import {
  actualizarPedido,
  actualizarSemaforos,
  asignarOperario,
  avanzarPedido,
  type PartidaPizarron,
  type PedidoPizarron,
} from '@/hooks/use-pizarron'
import { esImagen } from '@/lib/archivos'
import { exigeTodoTerminado, SIGUIENTE_ESTADO } from '@/lib/cola'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_ARTE, ETIQUETA_ESTACION, ETIQUETA_ESTADO, ETIQUETA_PIEZAS, ETIQUETA_PRIORIDAD } from '@/lib/etiquetas'
import { plural, textoONulo } from '@/lib/texto'
import { BotonHojaProduccion } from '@/pages/documentos/botones'
import { EsperaPonchador } from '@/pages/pedidos/ficha-ponchador'
import type { EstadoArte, EstadoGeneral, EstadoPiezas, PerfilUsuario, Prioridad } from '@/types/database'

type Operario = Pick<PerfilUsuario, 'id' | 'nombre_completo' | 'estacion_principal'>

/** Todo lo que se hace desde el pizarrón, en una sola ventana. Lo que pide más captura vive en el pedido. */
export function PanelPedido({
  pedido,
  operarios,
  onVerDiseno,
  onCerrar,
}: {
  pedido: PedidoPizarron
  operarios: Operario[]
  onVerDiseno: (disenoId: string) => void
  onCerrar: () => void
}) {
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent
        className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto p-4 sm:max-w-2xl sm:p-6"
        // Un toque fuera no debe borrar un semáforo a medio cambiar.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-left">
          <div className="flex flex-wrap items-center gap-2 pr-10">
            <DialogTitle className="px-0 text-2xl font-bold">{pedido.folio}</DialogTitle>
            <InsigniaEstado estado={pedido.estado_general} />
            {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </div>
          <DialogDescription className="text-base font-medium break-words text-foreground">
            {pedido.clientes ? nombreCliente(pedido.clientes) : 'Cliente no disponible'}
          </DialogDescription>
          <FechaCompromiso iso={pedido.fecha_compromiso} />
        </DialogHeader>

        {pedido.partidas_pedido
          .filter((p) => p.estado_produccion === 'pausado_con_problema')
          .map((p) => (
            <Problema key={p.id} pedido={pedido} partida={p} />
          ))}
        {pedido.solicitudes_cambio.map((s) => (
          <Link
            key={s.id}
            to={`/pedidos/${pedido.id}`}
            className="flex min-h-12 items-center gap-2 rounded-md border border-red-400 bg-red-50 p-3 text-red-900 outline-none hover:bg-red-100 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="min-w-0 flex-1 break-words whitespace-pre-line">
              <span className="font-semibold">Revisar cambio:</span> {s.descripcion_cambio}
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden />
          </Link>
        ))}

        {pedido.partidas_pedido.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            Este pedido no tiene productos.
          </p>
        ) : (
          <ul className="space-y-3">
            {pedido.partidas_pedido.map((p) => (
              <li key={p.id} className="space-y-3 rounded-md border bg-card p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <IconoServicio servicio={p.servicio} />
                  <h3 className="font-semibold">{p.tipo_producto}</h3>
                  <span className="text-sm">{plural(p.cantidad_total_piezas, 'pieza')}</span>
                  <InsigniaProduccion estado={p.estado_produccion} />
                </div>
                <Semaforos pedido={pedido} partida={p} />
                <SelectorOperario pedidoId={pedido.id} partida={p} operarios={operarios} />
                {p.ubicaciones_partida.map((u) => (
                  <div key={u.id} className="space-y-2">
                    {u.diseno_id && u.disenos_boveda ? (
                      <button
                        type="button"
                        className="flex min-h-14 w-full items-center gap-3 rounded-md border bg-background p-2 text-left text-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        onClick={() => onVerDiseno(u.diseno_id!)}
                      >
                        {u.disenos_boveda.imagen_referencia_path && esImagen(u.disenos_boveda.imagen_referencia_path) ? (
                          <Miniatura ruta={u.disenos_boveda.imagen_referencia_path} alt="" className="size-12 shrink-0" />
                        ) : (
                          <Palette className="mx-2 size-6 shrink-0 text-primary" aria-hidden />
                        )}
                        <span className="min-w-0 flex-1 break-words">
                          <span className="font-medium">{u.ubicacion}</span>: {u.disenos_boveda.nombre_diseno} ·{' '}
                          {u.disenos_boveda.vigentes[0]
                            ? `v${u.disenos_boveda.vigentes[0].numero_version}`
                            : 'sin versión'}
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                      </button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {u.ubicacion}: {u.diseno_id ? 'diseño eliminado' : 'sin diseño'}
                      </p>
                    )}
                    <EsperaPonchador partida={p} ubicacion={u} />
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}

        <GestionPedido pedido={pedido} onEntregado={onCerrar} />

        <div className="flex flex-wrap gap-2 border-t pt-4 [&>*]:h-12 [&>*]:flex-1">
          <BotonHojaProduccion pedidoId={pedido.id} />
          <Button asChild variant="outline">
            <Link to={`/pedidos/${pedido.id}`}>
              <ExternalLink aria-hidden />
              Ver pedido completo
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

type CambiosSemaforo = { arte?: EstadoArte; piezas?: EstadoPiezas; recibidas?: string; notas?: string }

function Semaforos({ pedido, partida: p }: { pedido: PedidoPizarron; partida: PartidaPizarron }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  // Solo lo que se tocó: lo demás sigue al día con lo que cambien otros.
  const [cambios, setCambios] = useState<CambiosSemaforo>({})
  const total = p.cantidad_total_piezas
  const arte = cambios.arte ?? p.estado_arte
  const piezas = cambios.piezas ?? p.estado_piezas
  const recibidas =
    cambios.recibidas ?? (p.estado_piezas === 'recibido_parcial' ? String(p.cantidad_piezas_recibidas) : '')
  const notas = cambios.notas ?? p.notas_recepcion ?? ''
  const parcial = piezas === 'recibido_parcial'
  const sinArchivo = p.ubicaciones_partida.filter((u) => !u.disenos_boveda?.vigentes[0]?.archivo_produccion_path)
  const cambiar = (nuevos: CambiosSemaforo) => setCambios({ ...cambios, ...nuevos })

  const guardar = useMutation({
    mutationFn: () => {
      const cantidad = piezas === 'completo_en_taller' ? total : parcial ? Number(recibidas) : 0
      if (parcial && !(Number.isInteger(cantidad) && cantidad >= 1 && cantidad < total)) {
        throw new ErrorUsuario(
          total > 1
            ? `Las piezas recibidas deben ser entre 1 y ${total - 1}. Si ya llegaron todas, elige “${ETIQUETA_PIEZAS.completo_en_taller}”`
            : `Es una sola pieza: si ya llegó, elige “${ETIQUETA_PIEZAS.completo_en_taller}”`,
        )
      }
      return actualizarSemaforos(
        pedido,
        p.id,
        {
          estado_arte: arte,
          estado_piezas: piezas,
          cantidad_piezas_recibidas: cantidad,
          notas_recepcion: textoONulo(notas),
        },
        yo.id,
      )
    },
    onSuccess: async ({ estado, promovido }) => {
      toast.success(
        promovido
          ? `Arte y piezas en verde: ${pedido.folio} pasó a “${ETIQUETA_ESTADO[estado]}”`
          : `Semáforos actualizados en ${pedido.folio}`,
      )
      // Primero llega lo guardado: así el valor anterior no parpadea.
      await refrescar(pedido.id)
      setCambios({})
    },
    onError: () => refrescar(pedido.id),
  })

  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        guardar.mutate()
      }}
    >
      <fieldset disabled={guardar.isPending} className="min-w-0 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Arte">
            {(a) => (
              <NativeSelect {...a} className="h-11" value={arte} onChange={(e) => cambiar({ arte: e.target.value as EstadoArte })}>
                {Object.entries(ETIQUETA_ARTE).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta="Piezas">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={piezas}
                onChange={(e) => cambiar({ piezas: e.target.value as EstadoPiezas })}
              >
                {Object.entries(ETIQUETA_PIEZAS).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          {parcial && (
            <Campo etiqueta={`Recibidas (de ${total})`}>
              {(a) => (
                <Input
                  {...a}
                  type="number"
                  inputMode="numeric"
                  step={1}
                  className="h-11"
                  value={recibidas}
                  onChange={(e) => cambiar({ recibidas: e.target.value })}
                />
              )}
            </Campo>
          )}
        </div>
        {cambios.arte === 'listo' && sinArchivo.length > 0 && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Sin archivo para descargar en: {sinArchivo.map((u) => u.ubicacion).join(', ')}.
          </p>
        )}
        <details open={p.notas_recepcion !== null || undefined} className="rounded-md border px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Nota de recepción</summary>
          <Textarea
            aria-label="Nota de recepción"
            placeholder="Daños, manchas o faltantes"
            className="mb-3"
            value={notas}
            onChange={(e) => cambiar({ notas: e.target.value })}
          />
        </details>
      </fieldset>
      <MensajeError mensaje={guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null} />
      {Object.keys(cambios).length > 0 && (
        <Button type="submit" className="h-12 w-full" disabled={guardar.isPending}>
          <Check aria-hidden />
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      )}
    </form>
  )
}

function Problema({ pedido, partida }: { pedido: PedidoPizarron; partida: PartidaPizarron }) {
  const alerta = pedido.bitacora_actividad.find(
    ({ datos_nuevos: d }) => typeof d === 'object' && d !== null && !Array.isArray(d) && d.partida_id === partida.id,
  )
  return (
    <div className="flex items-start gap-2 rounded-md bg-destructive p-3 text-white">
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <p className="min-w-0 break-words whitespace-pre-line">
        <span className="font-semibold">{partida.tipo_producto} en pausa con problema</span>
        {alerta?.mensaje && `: ${alerta.mensaje}`}
      </p>
    </div>
  )
}

function SelectorOperario({
  pedidoId,
  partida,
  operarios,
}: {
  pedidoId: string
  partida: PartidaPizarron
  operarios: Operario[]
}) {
  const refrescar = useRefrescarPedido()
  const asignado = partida.operario_asignado_id ?? ''
  const asignar = useMutation({
    mutationFn: (operarioId: string) => asignarOperario(partida.id, operarioId || null),
    onSuccess: (_, operarioId) =>
      toast.success(
        operarioId
          ? `${partida.tipo_producto} asignado a ${operarios.find((o) => o.id === operarioId)?.nombre_completo ?? 'el operario'}`
          : `${partida.tipo_producto} quedó sin operario`,
      ),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedidoId),
  })

  return (
    <Campo etiqueta="Operario">
      {(a) => (
        <NativeSelect
          {...a}
          className="h-11"
          disabled={asignar.isPending}
          value={asignar.isPending ? asignar.variables : asignado}
          onChange={(e) => asignar.mutate(e.target.value)}
        >
          <NativeSelectOption value="">Sin asignar</NativeSelectOption>
          {/* Un operario desactivado ya no se ofrece, pero se sigue viendo si tiene el trabajo. */}
          {asignado && !operarios.some((o) => o.id === asignado) && (
            <NativeSelectOption value={asignado}>{partida.operario?.nombre_completo ?? 'Operario'}</NativeSelectOption>
          )}
          {operarios.map((o) => (
            <NativeSelectOption key={o.id} value={o.id}>
              {o.nombre_completo} (
              {o.estacion_principal === 'ninguna' ? 'sin estación' : ETIQUETA_ESTACION[o.estacion_principal]})
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </Campo>
  )
}

function GestionPedido({ pedido, onEntregado }: { pedido: PedidoPizarron; onEntregado: () => void }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  const [confirmarEntrega, setConfirmarEntrega] = useState(false)
  const siguiente = SIGUIENTE_ESTADO[pedido.estado_general]
  const sinTerminar = pedido.partidas_pedido.filter((p) => p.estado_produccion !== 'terminado')
  const faltaTerminar = siguiente !== undefined && exigeTodoTerminado(siguiente) && sinTerminar.length > 0
  const faltaResolver = pedido.tiene_cambios_pendientes && siguiente !== 'en_produccion'

  const editar = useMutation({
    mutationFn: (cambios: { prioridad?: Prioridad; orden_cola?: number }) => actualizarPedido(pedido.id, cambios),
    onSuccess: () => toast.success(`Se actualizó la cola de ${pedido.folio}`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })
  const avanzar = useMutation({
    mutationFn: (nuevo: EstadoGeneral) => avanzarPedido(pedido, nuevo, yo.id),
    onSuccess: (_, nuevo) => {
      toast.success(`${pedido.folio} pasó a “${ETIQUETA_ESTADO[nuevo]}”`)
      // Sale del pizarrón: sin cerrarlo, el panel reaparecería al ver los entregados.
      if (nuevo === 'entregado') onEntregado()
    },
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })

  function guardarOrden(texto: string) {
    const orden = Number(texto)
    if (texto !== '' && Number.isInteger(orden) && orden !== pedido.orden_cola) editar.mutate({ orden_cola: orden })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Prioridad">
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              disabled={editar.isPending}
              value={(editar.isPending && editar.variables.prioridad) || pedido.prioridad}
              onChange={(e) => editar.mutate({ prioridad: e.target.value as Prioridad })}
            >
              {Object.entries(ETIQUETA_PRIORIDAD).map(([valor, texto]) => (
                <NativeSelectOption key={valor} value={valor}>
                  {texto}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="Orden en la cola">
          {(a) => (
            <Input
              {...a}
              key={pedido.orden_cola}
              type="number"
              inputMode="numeric"
              min={0}
              max={9999}
              step={1}
              title="A igual fecha y prioridad, el número menor va primero"
              className="h-11"
              disabled={editar.isPending}
              defaultValue={pedido.orden_cola}
              onBlur={(e) => {
                if (e.target.validity.valid) guardarOrden(e.target.value)
                else e.target.reportValidity()
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          )}
        </Campo>
      </div>

      {siguiente ? (
        <>
          {faltaResolver && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Resuelve primero la solicitud de cambio.
            </p>
          )}
          {faltaTerminar && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Para pasar a “{ETIQUETA_ESTADO[siguiente]}”, {sinTerminar.length === 1 ? 'falta' : 'faltan'} por terminar:{' '}
              {sinTerminar.map((p) => p.tipo_producto).join(', ')}.
            </p>
          )}
          {confirmarEntrega ? (
            <div role="group" aria-label="Confirmar entrega" className="space-y-3 rounded-md border p-3">
              <p className="font-medium">¿El cliente ya recibió {pedido.folio}?</p>
              <div className="flex gap-3 [&>*]:flex-1">
                <Button variant="outline" className="h-12" onClick={() => setConfirmarEntrega(false)}>
                  Todavía no
                </Button>
                <Button className="h-12" disabled={avanzar.isPending} onClick={() => avanzar.mutate('entregado')}>
                  <Check aria-hidden />
                  Sí, entregar
                </Button>
              </div>
            </div>
          ) : (
            <Button
              className="h-auto min-h-12 w-full whitespace-normal"
              disabled={faltaTerminar || faltaResolver || avanzar.isPending}
              onClick={() => (siguiente === 'entregado' ? setConfirmarEntrega(true) : avanzar.mutate(siguiente))}
            >
              <ArrowRight aria-hidden />
              {avanzar.isPending ? 'Guardando…' : `Pasar a “${ETIQUETA_ESTADO[siguiente]}”`}
            </Button>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Pasará solo a “{ETIQUETA_ESTADO.listo_para_producir}” cuando un producto tenga arte y piezas en verde.
        </p>
      )}
    </div>
  )
}
