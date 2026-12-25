import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Palette, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import {
  FechaCompromiso,
  InsigniaEstado,
  InsigniaPrioridad,
  InsigniaProduccion,
  SemaforoDual,
} from '@/components/insignias-pedido'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import {
  actualizarPedido,
  asignarOperario,
  avanzarPedido,
  type PartidaPizarron,
  type PedidoPizarron,
} from '@/hooks/use-pizarron'
import { exigeTodoTerminado, SIGUIENTE_ESTADO } from '@/lib/cola'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_ESTACION, ETIQUETA_ESTADO, ETIQUETA_PRIORIDAD } from '@/lib/etiquetas'
import { plural } from '@/lib/texto'
import { DialogoDiseno } from '@/pages/boveda/dialogo-diseno'
import { BotonHojaProduccion } from '@/pages/documentos/botones'
import { AsignarDiseno } from '@/pages/pedidos/asignar-diseno'
import { EsperaPonchador, FichaPonchador } from '@/pages/pedidos/ficha-ponchador'
import { TarjetaSolicitud } from '@/pages/pedidos/solicitudes-cambio'
import { DialogoSemaforos } from '@/pages/pizarron/dialogo-semaforos'
import type { EstadoGeneral, PerfilUsuario, Prioridad } from '@/types/database'

type Operario = Pick<PerfilUsuario, 'id' | 'nombre_completo' | 'estacion_principal'>

export function TarjetaPizarron({
  pedido,
  gestiona,
  operarios,
}: {
  pedido: PedidoPizarron
  gestiona: boolean
  operarios: Operario[]
}) {
  const [semaforosId, setSemaforosId] = useState<string | null>(null)
  const [disenoId, setDisenoId] = useState<string | null>(null)
  const entregado = pedido.estado_general === 'entregado'
  const conProblema = pedido.partidas_pedido.filter((p) => p.estado_produccion === 'pausado_con_problema')
  const partidaSemaforos = pedido.partidas_pedido.find((p) => p.id === semaforosId)

  return (
    <Card className={conProblema.length > 0 || pedido.tiene_cambios_pendientes ? 'gap-4 border-red-400 p-4' : 'gap-4 p-4'}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">
            <Link to={`/pedidos/${pedido.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
              {pedido.folio}
            </Link>
          </h2>
          <InsigniaEstado estado={pedido.estado_general} />
          <InsigniaPrioridad prioridad={pedido.prioridad} />
          {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
        </div>
        <p className="font-medium break-words">
          {pedido.clientes ? nombreCliente(pedido.clientes) : 'Cliente no disponible'}
        </p>
        <FechaCompromiso iso={pedido.fecha_compromiso} cumplido={entregado} />
        <BotonHojaProduccion pedidoId={pedido.id} />
      </div>

      {conProblema.map((p) => (
        <Problema key={p.id} pedido={pedido} partida={p} />
      ))}
      {pedido.solicitudes_cambio.map((s) => (
        <TarjetaSolicitud key={s.id} pedido={pedido} solicitud={s} />
      ))}

      {pedido.partidas_pedido.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          Este pedido no tiene productos.
        </p>
      ) : (
        <ul className="space-y-3">
          {pedido.partidas_pedido.map((p) => (
            <li key={p.id} className="space-y-3 rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium">{p.tipo_producto}</h3>
                <Badge variant="secondary">{ETIQUETA_ESTACION[p.estacion_asignada]}</Badge>
                <span className="text-sm">{plural(p.cantidad_total_piezas, 'pieza')}</span>
                <InsigniaProduccion estado={p.estado_produccion} />
              </div>
              <SemaforoDual arte={p.estado_arte} piezas={p.estado_piezas} />
              {p.estado_piezas === 'recibido_parcial' && (
                <p className="text-sm">
                  {p.cantidad_piezas_recibidas} de {p.cantidad_total_piezas} recibidas
                </p>
              )}
              {p.notas_recepcion && (
                <p className="text-sm break-words whitespace-pre-line text-muted-foreground">
                  Recepción: {p.notas_recepcion}
                </p>
              )}
              {gestiona && !entregado ? (
                <SelectorOperario pedidoId={pedido.id} partida={p} operarios={operarios} />
              ) : (
                <p className="text-sm">
                  Operario: <span className="font-medium">{p.operario?.nombre_completo ?? 'Sin asignar'}</span>
                </p>
              )}
              {gestiona && !entregado && (
                <Button className="h-11" onClick={() => setSemaforosId(p.id)}>
                  <SlidersHorizontal aria-hidden />
                  Actualizar semáforos
                </Button>
              )}
              {p.ubicaciones_partida.map((u) => {
                const vigente = u.disenos_boveda?.vigentes[0]
                return (
                  <div key={u.id} className="flex flex-wrap items-center gap-2">
                    {u.diseno_id && u.disenos_boveda ? (
                      <Button
                        variant="outline"
                        className="h-auto min-h-11 max-w-full text-left whitespace-normal"
                        onClick={() => setDisenoId(u.diseno_id)}
                      >
                        <Palette aria-hidden />
                        <span className="min-w-0 break-words">
                          {u.ubicacion}: {u.disenos_boveda.nombre_diseno} ·{' '}
                          {vigente ? `v${vigente.numero_version}` : 'sin versión'}
                        </span>
                      </Button>
                    ) : (
                      <p className="flex min-h-11 items-center text-sm text-muted-foreground">
                        {u.ubicacion}: {u.diseno_id ? 'diseño eliminado' : 'sin diseño'}
                      </p>
                    )}
                    <AsignarDiseno pedido={pedido} partida={p} ubicacion={u} />
                    <FichaPonchador pedido={pedido} partida={p} ubicacion={u} />
                    <EsperaPonchador partida={p} ubicacion={u} />
                  </div>
                )
              })}
            </li>
          ))}
        </ul>
      )}

      {gestiona && !entregado && <GestionPedido pedido={pedido} />}

      {partidaSemaforos && (
        <DialogoSemaforos pedido={pedido} partida={partidaSemaforos} onCerrar={() => setSemaforosId(null)} />
      )}
      {disenoId && <DialogoDiseno id={disenoId} onCerrar={() => setDisenoId(null)} />}
    </Card>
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

function GestionPedido({ pedido }: { pedido: PedidoPizarron }) {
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
    onSuccess: (_, nuevo) => toast.success(`${pedido.folio} pasó a “${ETIQUETA_ESTADO[nuevo]}”`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })

  function guardarOrden(texto: string) {
    const orden = Number(texto)
    if (texto !== '' && Number.isInteger(orden) && orden !== pedido.orden_cola) editar.mutate({ orden_cola: orden })
  }

  return (
    <div className="space-y-3 border-t pt-4">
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
              Acepta o rechaza la solicitud de cambio antes de avanzar el pedido.
            </p>
          )}
          {faltaTerminar && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Para pasar a “{ETIQUETA_ESTADO[siguiente]}”, {sinTerminar.length === 1 ? 'falta' : 'faltan'} por terminar:{' '}
              {sinTerminar.map((p) => p.tipo_producto).join(', ')}.
            </p>
          )}
          <Button
            className="h-auto min-h-12 w-full whitespace-normal"
            disabled={faltaTerminar || faltaResolver || avanzar.isPending}
            onClick={() => (siguiente === 'entregado' ? setConfirmarEntrega(true) : avanzar.mutate(siguiente))}
          >
            <ArrowRight aria-hidden />
            {avanzar.isPending ? 'Guardando…' : `Pasar a “${ETIQUETA_ESTADO[siguiente]}”`}
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Pasará solo a “{ETIQUETA_ESTADO.listo_para_producir}” cuando un producto tenga arte y piezas en verde.
        </p>
      )}

      <ConfirmarAccion
        abierto={confirmarEntrega}
        titulo={`¿Entregar ${pedido.folio}?`}
        descripcion="Confirma que el cliente ya recibió su pedido. Saldrá del pizarrón."
        textoConfirmar="Marcar como entregado"
        destructiva={false}
        onConfirmar={() => avanzar.mutate('entregado')}
        onCerrar={() => setConfirmarEntrega(false)}
      />
    </div>
  )
}
