import { Check, MessageSquareWarning, X } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { useBitacora } from '@/hooks/use-pedidos'
import { useResolverSolicitud, useSolicitarCambio, useSolicitudes, type SolicitudConAutores } from '@/hooks/use-solicitudes'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_SOLICITUD } from '@/lib/etiquetas'
import { admiteSolicitudes } from '@/lib/pedidos'
import { fechaHora } from '@/lib/texto'
import type { Pedido } from '@/types/database'

type PedidoBasico = Pick<Pedido, 'id' | 'folio' | 'estado_general'>

/** Sección del pedido: historial de solicitudes y botón para pedir un cambio. */
export function SolicitudesCambio({ pedido }: { pedido: PedidoBasico }) {
  const { rol } = usePerfil()
  const solicitudes = useSolicitudes(pedido.id)
  const bitacora = useBitacora(pedido.id)
  const [abierto, setAbierto] = useState(false)
  const puedeSolicitar = (rol === 'admin' || rol === 'tienda') && admiteSolicitudes(pedido.estado_general)

  function motivoDe(id: string): string | null {
    for (const { datos_nuevos: d } of bitacora.data ?? []) {
      if (typeof d === 'object' && d !== null && !Array.isArray(d) && d.solicitud_id === id && typeof d.motivo === 'string') {
        return d.motivo
      }
    }
    return null
  }

  const boton = puedeSolicitar && (
    <Button variant="outline" className="h-11" onClick={() => setAbierto(true)}>
      <MessageSquareWarning aria-hidden />
      Solicitar cambio
    </Button>
  )
  const dialogo = abierto && <DialogoSolicitar pedido={pedido} onCerrar={() => setAbierto(false)} />
  const tarjetas = (lista: SolicitudConAutores[]) => (
    <ul className="space-y-2">
      {lista.map((s) => (
        <li key={s.id}>
          <TarjetaSolicitud pedido={pedido} solicitud={s} motivo={motivoDe(s.id)} />
        </li>
      ))}
    </ul>
  )
  const abiertas = solicitudes.data?.filter((s) => s.estado === 'pendiente_revisar') ?? []
  const resueltas = solicitudes.data?.filter((s) => s.estado !== 'pendiente_revisar') ?? []

  // Sin ninguna, la sección no ocupa lugar: solo queda cómo pedir un cambio.
  if (!solicitudes.isError && abiertas.length + resueltas.length === 0) {
    return boton || dialogo ? (
      <div>
        {boton}
        {dialogo}
      </div>
    ) : null
  }
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Solicitudes de cambio</h2>
        {boton}
      </div>
      {solicitudes.data === undefined && <ListaError error={solicitudes.error} reintentar={() => void solicitudes.refetch()} />}
      {abiertas.length > 0 && tarjetas(abiertas)}
      {resueltas.length > 0 && (
        <details className="rounded-md border bg-card px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
            Ya resueltas ({resueltas.length})
          </summary>
          <div className="pb-3">{tarjetas(resueltas)}</div>
        </details>
      )}
      {dialogo}
    </section>
  )
}

export function TarjetaSolicitud({
  pedido,
  solicitud: s,
  motivo,
}: {
  pedido: PedidoBasico
  solicitud: SolicitudConAutores
  motivo?: string | null
}) {
  const { rol } = usePerfil()
  const [decision, setDecision] = useState<'aceptar' | 'rechazar' | null>(null)
  const pendiente = s.estado === 'pendiente_revisar'
  const cerrado = pedido.estado_general === 'entregado' || pedido.estado_general === 'cancelado'
  const resuelve = pendiente && (rol === 'admin' || rol === 'encargado_taller')

  return (
    <article className={`space-y-2 rounded-md border p-3 ${pendiente ? 'border-red-400 bg-red-50' : 'bg-card'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Badge variant={pendiente ? 'destructive' : 'secondary'}>{ETIQUETA_SOLICITUD[s.estado]}</Badge>
        <span>
          {s.solicitante?.nombre_completo ?? 'Usuario desconocido'} ·{' '}
          <time dateTime={s.creado_en}>{fechaHora(s.creado_en)}</time>
        </span>
      </div>
      <p className="font-medium break-words whitespace-pre-line">{s.descripcion_cambio}</p>
      {s.revisado_en && (
        <p className="text-sm break-words whitespace-pre-line">
          Revisó {s.revisor?.nombre_completo ?? 'usuario desconocido'} · {fechaHora(s.revisado_en)}
          {motivo && `\nRespuesta: ${motivo}`}
        </p>
      )}
      {s.estado === 'aceptado_por_taller' && (
        <p className="text-sm text-muted-foreground">
          {s.aplicado_en
            ? `Capturado en el producto · ${fechaHora(s.aplicado_en)}`
            : 'Sin capturar en el producto: sale como texto en la Hoja de Producción.'}
        </p>
      )}
      {resuelve && (
        <div className="flex flex-wrap gap-2">
          {!cerrado && (
            <Button className="h-12" onClick={() => setDecision('aceptar')}>
              <Check aria-hidden />
              Aceptar cambio
            </Button>
          )}
          <Button variant="outline" className="h-12" onClick={() => setDecision('rechazar')}>
            <X aria-hidden />
            Rechazar
          </Button>
        </div>
      )}
      {decision && (
        <DialogoResolver pedido={pedido} solicitud={s} aceptar={decision === 'aceptar'} onCerrar={() => setDecision(null)} />
      )}
    </article>
  )
}

function DialogoSolicitar({ pedido, onCerrar }: { pedido: PedidoBasico; onCerrar: () => void }) {
  const [texto, setTexto] = useState('')
  const solicitar = useSolicitarCambio(pedido.id)
  return (
    <DialogoTexto
      titulo={`Solicitar cambio en ${pedido.folio}`}
      descripcion="El taller recibirá una alerta y decidirá si todavía se puede hacer."
      etiqueta="¿Qué hay que cambiar?"
      ayuda="Indica el producto, la talla o la ubicación. No escribas precios: el texto sale en la Hoja de Producción."
      confirmar="Enviar solicitud"
      requerido
      texto={texto}
      onTexto={setTexto}
      guardando={solicitar.isPending}
      error={solicitar.error}
      onConfirmar={() => solicitar.mutate(texto.trim(), { onSuccess: onCerrar })}
      onCerrar={onCerrar}
    />
  )
}

function DialogoResolver({
  pedido,
  solicitud,
  aceptar,
  onCerrar,
}: {
  pedido: PedidoBasico
  solicitud: SolicitudConAutores
  aceptar: boolean
  onCerrar: () => void
}) {
  const [motivo, setMotivo] = useState('')
  const resolver = useResolverSolicitud(pedido.id)
  return (
    <DialogoTexto
      titulo={aceptar ? '¿Aceptar este cambio?' : '¿Rechazar este cambio?'}
      descripcion={`“${solicitud.descripcion_cambio}”${
        aceptar ? ' La orden subirá de versión y la hoja impresa dejará de ser válida. Avisa al taller.' : ''
      }`}
      etiqueta={aceptar ? 'Respuesta (opcional)' : 'Motivo del rechazo'}
      ayuda="Lo verá Tienda en el pedido."
      confirmar={aceptar ? 'Aceptar cambio' : 'Rechazar cambio'}
      requerido={!aceptar}
      texto={motivo}
      onTexto={setMotivo}
      guardando={resolver.isPending}
      error={resolver.error}
      onConfirmar={() => resolver.mutate({ id: solicitud.id, aceptar, motivo: motivo.trim() }, { onSuccess: onCerrar })}
      onCerrar={onCerrar}
    />
  )
}

function DialogoTexto({
  titulo,
  descripcion,
  etiqueta,
  ayuda,
  confirmar,
  requerido,
  texto,
  onTexto,
  guardando,
  error,
  onConfirmar,
  onCerrar,
}: {
  titulo: string
  descripcion: string
  etiqueta: string
  ayuda: string
  confirmar: string
  requerido: boolean
  texto: string
  onTexto: (texto: string) => void
  guardando: boolean
  error: unknown
  onConfirmar: () => void
  onCerrar: () => void
}) {
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardando && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription className="break-words whitespace-pre-line">{descripcion}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            onConfirmar()
          }}
        >
          <Campo etiqueta={etiqueta} ayuda={ayuda}>
            {(a) => <Textarea {...a} rows={4} disabled={guardando} value={texto} onChange={(e) => onTexto(e.target.value)} />}
          </Campo>
          <MensajeError mensaje={error ? mensajeError(error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={guardando} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-12" disabled={guardando || (requerido && !texto.trim())}>
              {guardando ? 'Guardando…' : confirmar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
