import { useMutation } from '@tanstack/react-query'
import { StickyNote } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { registrarEvento, useBitacora, useRefrescarPedido } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { conNombresActuales, ETIQUETA_EVENTO } from '@/lib/etiquetas'
import { fechaHora } from '@/lib/texto'

export function BitacoraPedido({ pedidoId }: { pedidoId: string }) {
  const yo = usePerfil()
  const bitacora = useBitacora(pedidoId)
  const refrescar = useRefrescarPedido()
  const [nota, setNota] = useState('')

  const agregar = useMutation({
    mutationFn: () =>
      registrarEvento({ pedido_id: pedidoId, usuario_id: yo.id, tipo_evento: 'nota_turno', mensaje: nota.trim() }),
    onSuccess: () => {
      toast.success('Nota agregada a la bitácora')
      setNota('')
      return refrescar(pedidoId)
    },
  })

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Bitácora de actividad</h2>
      <Card className="p-4">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            agregar.mutate()
          }}
        >
          <Campo etiqueta="Nota de turno">
            {(a) => (
              <Textarea
                {...a}
                placeholder="Lo que debe saber quien siga con este pedido"
                value={nota}
                disabled={agregar.isPending}
                onChange={(e) => setNota(e.target.value)}
              />
            )}
          </Campo>
          <MensajeError mensaje={agregar.error && mensajeError(agregar.error)} />
          <Button type="submit" variant="outline" className="h-11" disabled={agregar.isPending || !nota.trim()}>
            <StickyNote aria-hidden />
            {agregar.isPending ? 'Guardando…' : 'Agregar nota'}
          </Button>
        </form>
      </Card>

      {bitacora.data === undefined ? (
        bitacora.isError ? (
          <ListaError error={bitacora.error} reintentar={() => void bitacora.refetch()} />
        ) : (
          <ListaCargando />
        )
      ) : bitacora.data.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-muted-foreground">Todavía no hay actividad.</p>
      ) : (
        <ol className="space-y-2">
          {bitacora.data.map((e) => (
            <li key={e.id} className="space-y-1 rounded-md border bg-card p-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <Badge variant={e.tipo_evento === 'nota_turno' ? 'default' : 'secondary'}>{ETIQUETA_EVENTO[e.tipo_evento]}</Badge>
                <span className="font-medium">{e.perfiles_usuarios?.nombre_completo ?? 'Usuario desconocido'}</span>
                <time dateTime={e.creado_en} className="text-muted-foreground">
                  {fechaHora(e.creado_en)}
                </time>
              </div>
              {e.mensaje && <p className="break-words whitespace-pre-line">{conNombresActuales(e.mensaje)}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
