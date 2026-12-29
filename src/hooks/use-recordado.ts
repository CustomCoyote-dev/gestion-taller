import { useState } from 'react'

/** Lo último elegido en esta pestaña del navegador: al volver de un pedido se sigue donde se estaba. */
export function useRecordado<Valor extends string>(clave: string, opciones: readonly Valor[], inicial: Valor) {
  const nombre = `taller.${clave}`
  const [valor, setValor] = useState<Valor>(() => opciones.find((o) => o === sessionStorage.getItem(nombre)) ?? inicial)
  function cambiar(nuevo: Valor) {
    sessionStorage.setItem(nombre, nuevo)
    setValor(nuevo)
  }
  return [valor, cambiar] as const
}
