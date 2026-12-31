import { useMutation } from '@tanstack/react-query'
import { CalendarPlus, Pencil } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { FechaCompromiso } from '@/components/insignias-pedido'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePerfil } from '@/contexts/auth-context'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { porCompletar } from '@/lib/completo'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { congeladoParaTienda, diaLocal, fechaCompromisoIso, hoy } from '@/lib/pedidos'
import { sinPrisa } from '@/lib/retraso'
import { supabase } from '@/lib/supabase'
import type { Pedido } from '@/types/database'

/** La fecha del pedido y, ahí mismo, cómo anotarla o cambiarla. */
export function FechaEntrega({
  pedido: p,
  completo,
}: {
  pedido: Pick<Pedido, 'id' | 'folio' | 'fecha_compromiso' | 'estado_general'>
  /** Solo se agenda lo que ya tiene todo lo demás. */
  completo: boolean
}) {
  const { rol } = usePerfil()
  const refrescar = useRefrescarPedido()
  const [dia, setDia] = useState<string | null>(null)
  const falta = p.fecha_compromiso === null
  const cerrado = p.estado_general === 'entregado' || p.estado_general === 'cancelado'
  // Tienda anota la que falta aunque ya esté en producción; para cambiarla solicita el cambio.
  const agendable = completo || (p.estado_general !== 'cotizacion' && !porCompletar(p))
  const editable = !cerrado && agendable && (falta || rol !== 'tienda' || !congeladoParaTienda(p.estado_general))

  const guardar = useMutation({
    mutationFn: async (nuevo: string) => {
      if (!nuevo) throw new ErrorUsuario('Elige la fecha de entrega')
      if (nuevo < hoy()) throw new ErrorUsuario('La fecha de entrega ya pasó. Elige hoy o una fecha posterior')
      const { error } = await supabase.rpc('poner_fecha_entrega', {
        p_pedido_id: p.id,
        p_antes: p.fecha_compromiso,
        p_fecha: fechaCompromisoIso(nuevo),
      })
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success(porCompletar(p) ? `${p.folio} está completo y pasó al taller` : `Se guardó la fecha de entrega de ${p.folio}`)
      await refrescar(p.id)
      setDia(null)
    },
    onError: () => refrescar(p.id),
  })

  if (dia !== null) {
    return (
      <form
        noValidate
        className="w-full space-y-3 rounded-md border p-3 sm:max-w-sm"
        onSubmit={(e) => {
          e.preventDefault()
          guardar.mutate(dia)
        }}
      >
        <Campo etiqueta="Fecha de entrega">
          {(a) => <Input {...a} type="date" min={hoy()} autoFocus className="h-11" value={dia} onChange={(e) => setDia(e.target.value)} />}
        </Campo>
        <MensajeError mensaje={guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null} />
        <div className="flex gap-2 [&>*]:h-11 [&>*]:flex-1">
          <Button
            type="button"
            variant="outline"
            disabled={guardar.isPending}
            onClick={() => {
              guardar.reset()
              setDia(null)
            }}
          >
            Volver
          </Button>
          <Button type="submit" disabled={guardar.isPending}>
            {guardar.isPending ? 'Guardando…' : 'Guardar fecha'}
          </Button>
        </div>
      </form>
    )
  }
  const abrir = () => setDia(p.fecha_compromiso ? diaLocal(p.fecha_compromiso) : '')
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
      <FechaCompromiso iso={p.fecha_compromiso} cumplido={sinPrisa(p.estado_general)} pendiente={!sinPrisa(p.estado_general)} />
      {editable &&
        (falta ? (
          <Button type="button" variant="outline" className="ml-2 h-11" onClick={abrir}>
            <CalendarPlus aria-hidden />
            Poner fecha
          </Button>
        ) : (
          <Button type="button" variant="ghost" className="size-11" aria-label="Cambiar fecha de entrega" onClick={abrir}>
            <Pencil aria-hidden />
          </Button>
        ))}
    </div>
  )
}
