import { useSyncExternalStore } from 'react'

const CLAVE = 'taller.sonido-avisos'
const oyentes = new Set<() => void>()

const encendido = () => localStorage.getItem(CLAVE) === '1'

export function ponerSonido(si: boolean) {
  if (si) localStorage.setItem(CLAVE, '1')
  else localStorage.removeItem(CLAVE)
  oyentes.forEach((avisar) => avisar())
}

/** Preferencia de este equipo, no de la persona. */
export function useSonidoEncendido() {
  return useSyncExternalStore((avisar) => {
    oyentes.add(avisar)
    return () => oyentes.delete(avisar)
  }, encendido)
}

let audio: AudioContext | null = null

/** El navegador solo deja sonar después de que alguien toca la página: se llama desde un toque. */
export function prepararSonido() {
  audio ??= new AudioContext()
  if (audio.state !== 'running') void audio.resume().catch(() => {})
}

/** Dos notas cortas. `false` si el navegador todavía no deja sonar. */
export async function tocarTimbre(): Promise<boolean> {
  try {
    prepararSonido()
    const contexto = audio!
    // Sin un toque previo, `resume` se queda esperando: sonaría tarde, fuera de lugar.
    for (let i = 0; i < 10 && contexto.state !== 'running'; i++) await new Promise((listo) => setTimeout(listo, 50))
    if (contexto.state !== 'running') return false
    const nota = (frecuencia: number, inicio: number) => {
      const oscilador = contexto.createOscillator()
      const volumen = contexto.createGain()
      oscilador.frequency.value = frecuencia
      volumen.gain.setValueAtTime(0.0001, inicio)
      volumen.gain.exponentialRampToValueAtTime(0.3, inicio + 0.02)
      volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.6)
      oscilador.connect(volumen).connect(contexto.destination)
      oscilador.start(inicio)
      oscilador.stop(inicio + 0.65)
    }
    nota(784, contexto.currentTime + 0.02)
    nota(1047, contexto.currentTime + 0.2)
    return true
  } catch {
    return false
  }
}
