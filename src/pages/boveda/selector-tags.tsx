import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { conTag } from '@/lib/tags'
import { sinAcentos } from '@/lib/texto'

/** Tags del diseño, en MAYÚSCULAS. Al tocar el campo se abren los que ya existen, para elegir o escribir uno nuevo. */
export function SelectorTags({
  valor,
  texto,
  existentes,
  onCambiar,
  onTexto,
}: {
  valor: string[]
  /** Lo que se está escribiendo. Quien guarda lo toma en cuenta aunque no se toque “Agregar”. */
  texto: string
  existentes: string[]
  onCambiar: (tags: string[]) => void
  onTexto: (texto: string) => void
}) {
  // Se queda abierta: cerrarla al salir del campo movería lo que se va a tocar.
  const [abierta, setAbierta] = useState(false)
  const sugeridos = existentes.filter((t) => !valor.includes(t) && sinAcentos(t).includes(sinAcentos(texto.trim())))
  function agregar(tag: string) {
    onCambiar(conTag(valor, tag, existentes))
    onTexto('')
  }

  return (
    <div role="group" aria-label="Tags" className="space-y-2">
      <Campo etiqueta="Tags (opcional)" ayuda="Para agrupar por tema, por ejemplo Vaquero. El diseño sigue en la carpeta de su cliente.">
        {(a) => (
          <div className="flex gap-2">
            <Input
              {...a}
              maxLength={40}
              autoComplete="off"
              placeholder="Escribe un tag"
              className="h-11 min-w-0 flex-1 uppercase placeholder:normal-case"
              onFocus={() => setAbierta(true)}
              value={texto}
              onChange={(e) => onTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                // Enter agrega el tag; no guarda el diseño.
                e.preventDefault()
                agregar(texto)
              }}
            />
            <Button type="button" variant="outline" className="h-11" disabled={!texto.trim()} onClick={() => agregar(texto)}>
              <Plus aria-hidden />
              Agregar
            </Button>
          </div>
        )}
      </Campo>
      {valor.length > 0 && (
        <ul aria-label="Tags del diseño" className="flex flex-wrap gap-2">
          {valor.map((t) => (
            <li key={t} className="min-w-0 max-w-full">
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 max-w-full rounded-full whitespace-normal"
                aria-label={`Quitar el tag ${t}`}
                onClick={() => onCambiar(valor.filter((x) => x !== t))}
              >
                <span className="min-w-0 break-words">{t}</span>
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {abierta && sugeridos.length > 0 && (
        <ul aria-label="Tags que ya existen" className="flex max-h-52 flex-wrap gap-2 overflow-y-auto rounded-md border p-2">
          {sugeridos.map((t) => (
            <li key={t} className="min-w-0 max-w-full">
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 max-w-full rounded-full whitespace-normal"
                aria-label={`Agregar el tag ${t}`}
                onClick={() => agregar(t)}
              >
                <Plus aria-hidden />
                <span className="min-w-0 break-words">{t}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
