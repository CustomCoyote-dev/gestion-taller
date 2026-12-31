import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export type Opcional = {
  clave: string
  /** Lo que dice el chip, sin el “+”. */
  texto: string
  /** Con contenido siempre está abierto. */
  lleno: boolean
  campo: ReactNode
}

/** Campos que casi nunca se llenan: un chip por cada uno, que se cambia por el campo al tocarlo. */
export function CamposOpcionales({ etiqueta, opciones }: { etiqueta: string; opciones: Opcional[] }) {
  // Lo que ya traía algo sigue abierto aunque se borre para corregirlo.
  const [abiertos, setAbiertos] = useState(() => opciones.filter((o) => o.lleno).map((o) => o.clave))
  const [reciente, setReciente] = useState<string | null>(null)
  const abierto = (o: Opcional) => o.lleno || abiertos.includes(o.clave)
  const cerrados = opciones.filter((o) => !abierto(o))
  return (
    <>
      {opciones.filter(abierto).map((o) => (
        <div
          key={o.clave}
          ref={(caja) => {
            if (!caja || reciente !== o.clave) return
            // Recién abierto: listo para escribir.
            caja.querySelector<HTMLElement>('input, textarea, select')?.focus()
            setReciente(null)
          }}
          onFocus={() => {
            if (!abiertos.includes(o.clave)) setAbiertos([...abiertos, o.clave])
          }}
        >
          {o.campo}
        </div>
      ))}
      {cerrados.length > 0 && (
        <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
          {cerrados.map((o) => (
            <Button
              key={o.clave}
              type="button"
              variant="outline"
              className="h-11 rounded-full px-3"
              onClick={() => {
                setAbiertos([...abiertos, o.clave])
                setReciente(o.clave)
              }}
            >
              <Plus aria-hidden />
              {o.texto}
            </Button>
          ))}
        </div>
      )}
    </>
  )
}
