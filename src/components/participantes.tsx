import { HandHelping, UsersRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { useOperarios } from '@/hooks/use-operarios'
import { nombreParticipante, useParticipar, type Participante } from '@/hooks/use-participantes'
import { cn } from '@/lib/utils'

/** Quién trabaja en el pedido completo. Cada quien se agrega o se quita; admin y encargado, a cualquiera. */
export function Participantes({
  pedidoId,
  participantes,
  terminado = false,
}: {
  pedidoId: string
  participantes: Participante[]
  /** Ya no hay trabajo: solo se anota quién participó. */
  terminado?: boolean
}) {
  const yo = usePerfil()
  const gestiona = yo.rol === 'admin' || yo.rol === 'encargado_taller'
  const operarios = useOperarios(gestiona)
  const participar = useParticipar(pedidoId)
  const estoy = participantes.some((p) => p.usuario_id === yo.id)
  const porAgregar = operarios.data?.filter((o) => !participantes.some((p) => p.usuario_id === o.id)) ?? []

  // Todavía no hay nadie: con “Empezar” queda anotado quien lo toma.
  if (yo.rol === 'operario' && participantes.length === 0 && !terminado) return null

  return (
    <section aria-label="Quién trabaja en este pedido" className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <UsersRound className="size-5 text-muted-foreground" aria-hidden />
        {terminado ? 'Trabajaron en este pedido' : 'Trabajan en este pedido'}
      </h2>
      {participantes.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {participantes.map((p) => {
            const mio = p.usuario_id === yo.id
            const nombre = mio ? 'Tú' : nombreParticipante(p)
            const quitable = mio || gestiona
            return (
              <li
                key={p.usuario_id}
                className={cn('flex min-h-11 max-w-full items-center rounded-full border bg-background pl-4', !quitable && 'pr-4')}
              >
                <span className="min-w-0 font-medium break-words">{nombre}</span>
                {quitable && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-11 shrink-0 rounded-full"
                    aria-label={mio ? 'Quitarme de este pedido' : `Quitar a ${nombre}`}
                    disabled={participar.isPending}
                    onClick={() =>
                      participar.mutate({
                        participa: false,
                        usuarioId: p.usuario_id,
                        aviso: mio ? 'Ya no apareces en este pedido' : `${nombre} ya no aparece en este pedido`,
                      })
                    }
                  >
                    <X aria-hidden />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground">{terminado ? 'Nadie se ha anotado.' : 'Nadie todavía.'}</p>
      )}
      {yo.rol === 'operario' && !estoy && (
        <Button
          type="button"
          variant="outline"
          className="h-14 w-full text-lg"
          disabled={participar.isPending}
          onClick={() =>
            participar.mutate({ participa: true, aviso: terminado ? 'Quedó anotado que participaste' : 'Listo: ya apareces en este pedido' })
          }
        >
          <HandHelping aria-hidden />
          {terminado ? 'Yo también participé' : 'Ayudar en este pedido'}
        </Button>
      )}
      {gestiona && (porAgregar.length > 0 || !estoy) && (
        <NativeSelect
          aria-label="Agregar persona"
          className="h-11"
          disabled={participar.isPending}
          value=""
          onChange={(e) => {
            const id = e.target.value
            const nombre = id === yo.id ? yo.nombre_completo : porAgregar.find((o) => o.id === id)?.nombre_completo
            participar.mutate({ participa: true, usuarioId: id, aviso: `${nombre} quedó en este pedido` })
          }}
        >
          <NativeSelectOption value="" disabled>
            Agregar persona…
          </NativeSelectOption>
          {!estoy && <NativeSelectOption value={yo.id}>Yo ({yo.nombre_completo})</NativeSelectOption>}
          {porAgregar.map((o) => (
            <NativeSelectOption key={o.id} value={o.id}>
              {o.nombre_completo}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </section>
  )
}
