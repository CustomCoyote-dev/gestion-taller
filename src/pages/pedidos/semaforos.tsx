import { useMutation } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { actualizarSemaforos } from '@/hooks/use-gestion'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_ARTE, ETIQUETA_ESTADO, ETIQUETA_PIEZAS } from '@/lib/etiquetas'
import { textoONulo } from '@/lib/texto'
import type { EstadoArte, EstadoPiezas } from '@/types/database'

type CambiosSemaforo = { arte?: EstadoArte; piezas?: EstadoPiezas; notas?: string }

/** Diseño, piezas y nota de recepción de un producto. Solo admin y encargado, con el pedido en el taller. */
export function Semaforos({ pedido, partida: p }: { pedido: PedidoDetalle; partida: PartidaDetalle }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  // Solo lo que se tocó: lo demás sigue al día con lo que cambien otros.
  const [cambios, setCambios] = useState<CambiosSemaforo>({})
  const arte = cambios.arte ?? p.estado_arte
  const piezas = cambios.piezas ?? p.estado_piezas
  const notas = cambios.notas ?? p.notas_recepcion ?? ''
  const parcial = piezas === 'recibido_parcial'
  const sinArchivo = p.ubicaciones_partida.filter(
    (u) => u.tipo === 'diseno' && !u.disenos_boveda?.vigentes[0]?.archivo_produccion_path,
  )
  const cambiar = (nuevos: CambiosSemaforo) => setCambios({ ...cambios, ...nuevos })

  const guardar = useMutation({
    mutationFn: () => {
      return actualizarSemaforos(
        pedido,
        p.id,
        {
          estado_arte: arte,
          estado_piezas: piezas,
          cantidad_piezas_recibidas: piezas === 'completo_en_taller' ? p.cantidad_total_piezas : 0,
          notas_recepcion: textoONulo(notas),
        },
        yo.id,
      )
    },
    onSuccess: async ({ estado, promovido }) => {
      toast.success(
        promovido
          ? `Diseño y piezas en verde: ${pedido.folio} pasó a “${ETIQUETA_ESTADO[estado]}”`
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
          <Campo etiqueta="Diseño">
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
        </div>
        {cambios.arte === 'listo' && sinArchivo.length > 0 && (
          <p className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
            Sin archivo para descargar en: {sinArchivo.map((u) => u.ubicacion).join(', ')}.
          </p>
        )}
        <details open={p.notas_recepcion !== null || parcial || undefined} className="rounded-md border px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Nota de recepción</summary>
          <Textarea
            aria-label="Nota de recepción"
            placeholder={parcial ? 'Qué falta por llegar. Ej. 1 playera talla S' : 'Daños, manchas o faltantes'}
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
