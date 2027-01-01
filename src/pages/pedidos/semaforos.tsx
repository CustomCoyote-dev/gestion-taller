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
import { ETIQUETA_PIEZAS, etiquetasArte } from '@/lib/etiquetas'
import { archivoListo } from '@/lib/ponchado'
import { textoONulo } from '@/lib/texto'
import type { EstadoArte, EstadoPiezas } from '@/types/database'

type CambiosSemaforo = { arte?: EstadoArte; piezas?: EstadoPiezas; notas?: string }

/** Piezas y nota de recepción de un producto. El estado del diseño lo lleva la base: a mano, solo para excepciones. */
export function Semaforos({ pedido, partida: p }: { pedido: PedidoDetalle; partida: PartidaDetalle }) {
  const esTienda = usePerfil().rol === 'tienda'
  const refrescar = useRefrescarPedido()
  // Solo lo que se tocó: lo demás sigue al día con lo que cambien otros.
  const [cambios, setCambios] = useState<CambiosSemaforo>({})
  const arte = cambios.arte ?? p.estado_arte
  const piezas = cambios.piezas ?? p.estado_piezas
  const notas = cambios.notas ?? p.notas_recepcion ?? ''
  const parcial = piezas === 'recibido_parcial'
  const sinArchivo = p.ubicaciones_partida.filter(
    (u) => u.tipo === 'diseno' && !archivoListo(u.disenos_boveda?.vigentes[0]),
  )
  const cambiar = (nuevos: CambiosSemaforo) => setCambios({ ...cambios, ...nuevos })

  const guardar = useMutation({
    mutationFn: () => {
      return actualizarSemaforos(
        pedido,
        p.id,
        {
          // Se calcula solo: mandarlo sin haberlo tocado pisaría lo que la base acaba de poner.
          ...(cambios.arte && { estado_arte: cambios.arte }),
          estado_piezas: piezas,
          cantidad_piezas_recibidas: piezas === 'completo_en_taller' ? p.cantidad_total_piezas : 0,
          notas_recepcion: textoONulo(notas),
        },
      )
    },
    onSuccess: async ({ promovido }) => {
      toast.success(
        promovido
          ? `${pedido.folio} está completo y pasó al taller`
          : `Guardado en ${pedido.folio}`,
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
        <div className="sm:max-w-sm">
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
        {!esTienda && (
          <details className="text-sm text-muted-foreground">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center">Corregir el estado del diseño a mano</summary>
            <div className="space-y-3 pb-2 text-foreground sm:max-w-sm">
              <Campo etiqueta="Diseño" ayuda="Se pone solo con lo que hay en la bóveda. Cámbialo solo si no corresponde.">
                {(a) => (
                  <NativeSelect {...a} className="h-11" value={arte} onChange={(e) => cambiar({ arte: e.target.value as EstadoArte })}>
                    {Object.entries(etiquetasArte(p.servicio)).map(([valor, texto]) => (
                      <NativeSelectOption key={valor} value={valor}>
                        {texto}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Campo>
              {cambios.arte === 'listo' && sinArchivo.length > 0 && (
                <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
                  Sin archivo para descargar en: {sinArchivo.map((u) => u.ubicacion).join(', ')}.
                </p>
              )}
            </div>
          </details>
        )}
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
