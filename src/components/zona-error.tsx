import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { MensajeError } from '@/components/mensaje-error'
import type { Problema } from '@/lib/pedidos'
import { cn } from '@/lib/utils'

const Contexto = createContext<Problema | null>(null)

/** Lo que falta en la captura. La zona de ese campo se marca y la pantalla se mueve hasta ella. */
export function ErroresDeCaptura({ problema, children }: { problema: Problema | null; children: ReactNode }) {
  return <Contexto value={problema}>{children}</Contexto>
}

/** Un campo que puede quedar marcado. Fuera de `ErroresDeCaptura` no hace nada. */
export function ZonaError({ campo, className, children }: { campo: string; className?: string; children: ReactNode }) {
  const problema = useContext(Contexto)
  const suyo = problema?.campo === campo ? problema : null
  const zona = useRef<HTMLDivElement>(null)

  // Cada intento crea otro `problema`: volver a tocar el botón regresa al campo.
  useEffect(() => {
    if (!suyo || !zona.current) return
    zona.current.scrollIntoView({ block: 'center' })
    // Hay dibujos repetidos para celular y PC: el oculto no puede recibir el foco.
    const visible = [...zona.current.querySelectorAll<HTMLElement>('input, select, textarea, button, [tabindex="0"]')].find(
      (el) => el.getClientRects().length > 0,
    )
    visible?.focus({ preventScroll: true })
  }, [suyo])

  return (
    <div
      ref={zona}
      data-con-error={suyo ? '' : undefined}
      className={cn('min-w-0 space-y-2', suyo && 'rounded-md ring-2 ring-destructive ring-offset-6', className)}
    >
      {children}
      {suyo && <MensajeError mensaje={suyo.motivo} />}
    </div>
  )
}
