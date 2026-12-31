import { useMutation } from '@tanstack/react-query'
import { ArrowRight, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Casilla } from '@/components/casilla'
import { Participantes } from '@/components/participantes'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { avanzarPedido, cambiarPrioridad } from '@/hooks/use-gestion'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { useMotivoPausa } from '@/hooks/use-taller'
import { enTaller, siguienteEstado, todoTerminado } from '@/lib/cola'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { esUrgente } from '@/lib/pedidos'
import type { EstadoGeneral } from '@/types/database'

/** Lo que admin y encargado resuelven del trabajo, dentro del mismo pedido. */
export function GestionTaller({ pedido }: { pedido: PedidoDetalle }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  const terminado = todoTerminado(pedido)
  const siguiente = siguienteEstado(pedido.estado_general, terminado)
  const sinTerminar = pedido.partidas_pedido.filter((p) => p.estado_produccion !== 'terminado')

  const urgente = useMutation({
    mutationFn: (si: boolean) => cambiarPrioridad(pedido.id, si ? 'urgente' : 'normal'),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })
  const avanzar = useMutation({
    mutationFn: (nuevo: EstadoGeneral) => avanzarPedido(pedido, nuevo, yo.id),
    onSuccess: (_, nuevo) => toast.success(`${pedido.folio} pasó a “${ETIQUETA_ESTADO[nuevo]}”`),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })

  return (
    <section aria-label={enTaller(pedido) ? 'Trabajo del taller' : 'Prioridad'} className="space-y-3">
      {pedido.partidas_pedido
        .filter((p) => p.estado_produccion === 'pausado_con_problema')
        .map((p) => (
          <Problema key={p.id} partida={p} />
        ))}

      {/* Entregar tiene su propio botón arriba, con el aviso de saldo. */}
      {siguiente && siguiente !== 'entregado' && (
        <>
          {siguiente === 'listo_entrega' && !terminado ? (
            <p className="text-sm break-words text-muted-foreground">
              Pasará solo a “{ETIQUETA_ESTADO.listo_entrega}” al terminar: {sinTerminar.map((p) => p.tipo_producto).join(', ')}.
            </p>
          ) : (
            <Button
              className="h-auto min-h-12 w-full whitespace-normal sm:w-auto"
              disabled={avanzar.isPending || (pedido.tiene_cambios_pendientes && siguiente === 'listo_entrega')}
              onClick={() => avanzar.mutate(siguiente)}
            >
              <ArrowRight aria-hidden />
              {avanzar.isPending ? 'Guardando…' : `Pasar a “${ETIQUETA_ESTADO[siguiente]}”`}
            </Button>
          )}
        </>
      )}

      {enTaller(pedido) && <Participantes pedidoId={pedido.id} participantes={pedido.participantes_pedido} terminado={terminado} />}
      {!terminado && (
        <div className="rounded-xl bg-card">
          <Casilla
            interruptor
            etiqueta="Urgente"
            marcada={urgente.isPending ? urgente.variables : esUrgente(pedido)}
            onCambiar={(si) => urgente.mutate(si)}
          />
        </div>
      )}
    </section>
  )
}

function Problema({ partida }: { partida: PartidaDetalle }) {
  const motivo = useMotivoPausa(partida.id, true).data
  return (
    <div className="flex items-start gap-2 rounded-md bg-destructive p-3 text-white">
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <p className="min-w-0 break-words whitespace-pre-line">
        <span className="font-semibold">{partida.tipo_producto} en pausa{motivo && '. Pendiente por: '}</span>
        {motivo}
      </p>
    </div>
  )
}
