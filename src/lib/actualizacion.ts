/**
 * Versión nueva de la app. El service worker descarga la nueva por detrás y la deja
 * en espera; la pantalla abierta sigue completa con la suya hasta que el usuario actualiza.
 */

const CADA_MS = 30 * 60 * 1000

let registro: ServiceWorkerRegistration | undefined
let disponible = false
/** Otra pestaña ya actualizó: los archivos de la versión de esta ya no están guardados. */
let reemplazada = false
const oyentes = new Set<() => void>()

function anunciar() {
  disponible = true
  oyentes.forEach((avisar) => avisar())
}

export function suscribirVersion(avisar: () => void) {
  oyentes.add(avisar)
  return () => void oyentes.delete(avisar)
}

export const hayVersionNueva = () => disponible

export async function vigilarVersion() {
  if (!('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker

  const teniaVersion = sw.controller !== null
  sw.addEventListener('controllerchange', () => {
    if (!teniaVersion) return
    reemplazada = true
    anunciar()
  })
  // Sin esto, abrir una pantalla cuyo archivo ya no existe la dejaría en blanco.
  window.addEventListener('vite:preloadError', () => {
    if (reemplazada) location.reload()
  })

  try {
    const r = await sw.register('/sw.js', { scope: '/' })
    registro = r
    const revisar = () => {
      // Sin una versión activa es la primera instalación, no una actualización.
      if (r.waiting && r.active) anunciar()
    }
    revisar()
    const seguir = () => r.installing?.addEventListener('statechange', revisar)
    seguir()
    r.addEventListener('updatefound', seguir)

    // Navegar dentro de la app no recarga la página: hay que preguntar.
    const buscar = () => {
      if (navigator.onLine) r.update().catch(() => {})
    }
    setInterval(buscar, CADA_MS)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') buscar()
    })
  } catch {
    // Sin service worker la app funciona igual; solo no guarda copia ni avisa.
  }
}

/** ¿Hay una captura que se perdería al recargar? Pregunta a quien proteja la salida de la página. */
export const hayCapturaPendiente = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

export function actualizar() {
  const nueva = registro?.waiting
  if (!nueva) return location.reload()
  nueva.addEventListener('statechange', () => {
    if (nueva.state === 'activated') location.reload()
  })
  nueva.postMessage({ type: 'SKIP_WAITING' })
}
