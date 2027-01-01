import { useSyncExternalStore } from 'react'

const consulta = window.matchMedia('(min-width: 1280px)')

function suscribir(avisar: () => void) {
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}

/** PC fija: caben las tres columnas del tablero. Igual que `xl` en los estilos. */
export const usePantallaAncha = () => useSyncExternalStore(suscribir, () => consulta.matches)
