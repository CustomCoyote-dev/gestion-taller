import { useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, ChevronDown, CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Casilla } from '@/components/casilla'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAvisosLeidos, useMarcarLeidas, useNotificaciones, type Aviso } from '@/hooks/use-notificaciones'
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
  const [verLeidos, setVerLeidos] = useState(false)
  const leidos = useAvisosLeidos(abierta && verLeidos)
  const sinLeer = avisos.data?.length ?? 0

  function abrir(n: Aviso) {
    if (!n.leida_en) marcar.mutate(n.id)
    setAbierta(false)
    if (!n.enlace) return
    // El aviso habla de algo que acaba de cambiar: que no se vea lo guardado de antes.
    for (const clave of ['pedidos', 'pedido', 'taller', 'disenos']) void queryClient.invalidateQueries({ queryKey: [clave] })
    void navegar(n.enlace)
  }

  let lista
  if (avisos.data === undefined) {
    lista = avisos.isError ? <ListaError error={avisos.error} reintentar={() => void avisos.refetch()} /> : <ListaCargando />
  } else if (avisos.data.length === 0) {
    lista = (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <CircleCheck className="size-10 text-emerald-800" aria-hidden />
        <p className="text-lg font-semibold">Estás al día</p>
      </div>
    )
  } else {
    lista = <ListaAvisos avisos={avisos.data} alTocar={abrir} />
  }

  let recientes
  if (leidos.data === undefined) {
    recientes = leidos.isError ? <ListaError error={leidos.error} reintentar={() => void leidos.refetch()} /> : <ListaCargando />
  } else if (leidos.data.length === 0) {
    recientes = <p className="py-3 text-center text-sm text-muted-foreground">Todavía no hay avisos leídos.</p>
  } else {
    recientes = <ListaAvisos avisos={leidos.data} alTocar={abrir} />
  }

  return (
    <>
      <Button
        variant="ghost"
        className={cn('relative h-11 w-11 shrink-0', className)}
        aria-label={sinLeer > 0 ? `Avisos: ${sinLeer} sin leer` : 'Avisos'}
        onClick={() => {
          setAbierta(true)
          setVerLeidos(false)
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
            <DialogDescription className={cn(sinLeer === 0 && 'sr-only')}>
              {sinLeer > 0 ? `${sinLeer} sin leer` : 'Lo que necesita tu atención'}
            </DialogDescription>
          </DialogHeader>
          {sinLeer > 0 && (
            <Button variant="outline" className="h-11" disabled={marcar.isPending} onClick={() => marcar.mutate(undefined)}>
              <CheckCheck aria-hidden />
              Marcar todas como leídas
            </Button>
          )}
          {lista}
          <section aria-label="Leídos recientes" className="space-y-2">
            <Button variant="ghost" className="h-11 w-full text-muted-foreground" aria-expanded={verLeidos} onClick={() => setVerLeidos(!verLeidos)}>
              <ChevronDown className={cn('transition-transform', verLeidos && 'rotate-180')} aria-hidden />
              {verLeidos ? 'Ocultar leídos recientes' : 'Ver leídos recientes'}
            </Button>
            {verLeidos && recientes}
          </section>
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
        </DialogContent>
      </Dialog>
    </>
  )
}

function ListaAvisos({ avisos, alTocar }: { avisos: Aviso[]; alTocar: (aviso: Aviso) => void }) {
  return (
    <ul className="space-y-2">
      {avisos.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            className={cn(
              'w-full space-y-1 rounded-md border p-3 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
              !n.leida_en && 'border-l-4 border-l-primary bg-secondary',
            )}
            onClick={() => alTocar(n)}
          >
            <span className={cn('block break-words', !n.leida_en && 'font-semibold')}>{n.titulo}</span>
            <span className="block text-sm break-words whitespace-pre-line">{n.mensaje}</span>
            <span className="block text-xs text-muted-foreground">
              {fechaHora(n.creado_en)}
              {n.resuelta_en && ' · Ya se resolvió'}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
