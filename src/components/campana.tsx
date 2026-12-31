import { useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Casilla } from '@/components/casilla'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useMarcarLeidas, useNotificaciones } from '@/hooks/use-notificaciones'
import { ponerSonido, tocarTimbre, useSonidoEncendido } from '@/lib/sonido-avisos'
import { fechaHora } from '@/lib/texto'
import { cn } from '@/lib/utils'

/** Avisos dentro de la app. Tocar uno lo marca como leído y lleva a lo que avisa. */
export function Campana({ className, conTexto = false }: { className?: string; /** En la barra lateral abierta. */ conTexto?: boolean }) {
  const avisos = useNotificaciones()
  const marcar = useMarcarLeidas()
  const navegar = useNavigate()
  const queryClient = useQueryClient()
  const sonido = useSonidoEncendido()
  const [abierta, setAbierta] = useState(false)
  const sinLeer = avisos.data?.filter((n) => !n.leida_en).length ?? 0

  let lista
  if (avisos.data === undefined) {
    lista = avisos.isError ? <ListaError error={avisos.error} reintentar={() => void avisos.refetch()} /> : <ListaCargando />
  } else if (avisos.data.length === 0) {
    lista = <p className="py-6 text-center text-muted-foreground">Todavía no hay avisos.</p>
  } else {
    lista = (
      <ul className="space-y-2">
        {avisos.data.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              className={cn(
                'w-full space-y-1 rounded-md border p-3 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                !n.leida_en && 'border-l-4 border-l-primary bg-secondary',
              )}
              onClick={() => {
                if (!n.leida_en) marcar.mutate(n.id)
                setAbierta(false)
                if (!n.enlace) return
                // El aviso habla de algo que acaba de cambiar: que no se vea lo guardado de antes.
                for (const clave of ['pedidos', 'pedido', 'taller', 'disenos']) void queryClient.invalidateQueries({ queryKey: [clave] })
                void navegar(n.enlace)
              }}
            >
              <span className={cn('block break-words', !n.leida_en && 'font-semibold')}>
                {!n.leida_en && <span className="sr-only">Sin leer. </span>}
                {n.titulo}
              </span>
              <span className="block text-sm break-words whitespace-pre-line">{n.mensaje}</span>
              <span className="block text-xs text-muted-foreground">{fechaHora(n.creado_en)}</span>
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      <Button
        variant="ghost"
        className={cn('relative h-11 w-11 shrink-0', className)}
        aria-label={sinLeer > 0 ? `Avisos: ${sinLeer} sin leer` : 'Avisos'}
        onClick={() => {
          setAbierta(true)
          void avisos.refetch()
        }}
      >
        <Bell className={conTexto ? 'size-5' : 'size-6'} aria-hidden />
        {conTexto && 'Avisos'}
        {sinLeer > 0 && (
          <span
            aria-hidden
            className={cn(
              conTexto ? 'ml-auto' : 'absolute top-0.5 right-0.5',
              'flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-white tabular-nums',
            )}
          >
            {sinLeer > 9 ? '9+' : sinLeer}
          </span>
        )}
      </Button>
      <Dialog open={abierta} onOpenChange={setAbierta}>
        <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Avisos</DialogTitle>
            <DialogDescription>{sinLeer > 0 ? `${sinLeer} sin leer` : 'Estás al día'}</DialogDescription>
          </DialogHeader>
          {sinLeer > 0 && (
            <Button variant="outline" className="h-11" disabled={marcar.isPending} onClick={() => marcar.mutate(undefined)}>
              <CheckCheck aria-hidden />
              Marcar todas como leídas
            </Button>
          )}
          <Casilla
            interruptor
            etiqueta="Sonido en avisos"
            ayuda="Solo en este equipo, con la app abierta. Si la recargas, toca la pantalla una vez."
            marcada={sonido}
            onCambiar={(si) => {
              ponerSonido(si)
              // La prueba también le pide permiso al navegador: tiene que salir de este toque.
              if (si) void tocarTimbre().then((sono) => sono || toast.warning('El navegador no dejó sonar el aviso. Revisa el permiso de sonido'))
            }}
          />
          {lista}
        </DialogContent>
      </Dialog>
    </>
  )
}
