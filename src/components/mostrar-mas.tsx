import { useState } from 'react'
import { Button } from '@/components/ui/button'

const PASO = 24

/** Dibuja listas largas por partes. La búsqueda sigue abarcando toda la lista. */
export function useMostrarMas<T>(elementos: T[]) {
  const [limite, setLimite] = useState(PASO)
  const faltan = elementos.length - limite
  return {
    mostrados: elementos.slice(0, limite),
    boton:
      faltan > 0 ? (
        <div className="flex justify-center">
          <Button variant="outline" className="h-12 px-6" onClick={() => setLimite(limite + PASO)}>
            Mostrar más ({faltan})
          </Button>
        </div>
      ) : null,
  }
}
