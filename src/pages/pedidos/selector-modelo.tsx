import { useRef } from 'react'
import { Campo } from '@/components/campo'
import { Input } from '@/components/ui/input'
import { ZonaError } from '@/components/zona-error'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { datosDeModelo, type ModeloCatalogo } from '@/lib/catalogo'
import { llevaMarca } from '@/lib/pedidos'
import { SelectorMarca } from '@/pages/pedidos/selector-marca'
import { VerModelos } from '@/pages/pedidos/ver-modelos'

type MarcaModelo = { marca?: string | null; modelo?: string }

/** Marca y modelo: se eligen viéndolos en el catálogo, o se escriben a mano. */
export function SelectorModelo({
  tipo,
  marca,
  modelo,
  campoMarca,
  onCambiar,
}: {
  tipo: string
  marca: string | null
  modelo: string
  /** Dónde se señala que falta la marca. */
  campoMarca?: string
  /** `elegido`: se tocó en el catálogo, no se escribió. */
  onCambiar: (cambios: MarcaModelo, elegido?: ModeloCatalogo) => void
}) {
  const catalogo = useCatalogoFotos()
  const campo = useRef<HTMLDivElement>(null)
  const conMarca = llevaMarca(tipo)
  const selectorMarca = conMarca && <SelectorMarca valor={marca} onCambiar={(nueva) => onCambiar({ marca: nueva })} />

  return (
    <>
      <VerModelos
        tipo={tipo}
        marca={conMarca ? marca : null}
        modelo={modelo}
        onElegir={(m) => onCambiar(datosDeModelo(m), m)}
        // Después de que la ventana regrese el foco a su botón.
        onEscribir={() => setTimeout(() => campo.current?.querySelector('input')?.focus(), 50)}
      />
      {campoMarca ? selectorMarca && <ZonaError campo={campoMarca}>{selectorMarca}</ZonaError> : selectorMarca}
      <div ref={campo}>
        <Campo etiqueta={conMarca ? 'Modelo (opcional)' : 'Marca y modelo (opcional)'}>
          {(a) => (
            <Input
              {...a}
              autoComplete="off"
              maxLength={60}
              // Escrito antes de que cargue, no encontraría su foto.
              disabled={catalogo.isLoading}
              placeholder={catalogo.isLoading ? 'Cargando modelos…' : conMarca ? 'Ej. 5003' : 'Ej. Dickies 574'}
              className="h-11"
              value={modelo}
              onChange={(e) => onCambiar({ modelo: e.target.value })}
            />
          )}
        </Campo>
      </div>
    </>
  )
}
