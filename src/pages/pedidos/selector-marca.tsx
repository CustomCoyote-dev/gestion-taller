import { useState } from 'react'
import { Campo } from '@/components/campo'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useMarcas } from '@/hooks/use-marcas'

const OTRA = 'otra'
const SIN_MARCA = 'sin'
/** Distingue una marca de las opciones fijas, aunque alguien registre una llamada "Otra". */
const DE_LISTA = 'lista:'

/** Marca de la lista que administra el admin, u "Otra" para escribirla. `null`: sin elegir; vacía: sin marca. */
export function SelectorMarca({ valor, onCambiar }: { valor: string | null; onCambiar: (marca: string | null) => void }) {
  const marcas = useMarcas()
  const [eligioOtra, setEligioOtra] = useState(false)
  const activas = (marcas.data ?? []).filter((m) => m.activa)
  const buscar = (texto: string) => activas.find((m) => m.nombre.toLowerCase() === texto.trim().toLowerCase())
  const deLista = valor && !eligioOtra ? buscar(valor) : undefined
  // También si se escribió antes, o si el admin ya la desactivó.
  const otra = eligioOtra || (!!valor && !deLista)

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Marca">
        {(a) => (
          <NativeSelect
            {...a}
            className="h-11"
            value={otra ? OTRA : deLista ? DE_LISTA + deLista.nombre : valor === '' ? SIN_MARCA : ''}
            onChange={(e) => {
              const elegida = e.target.value
              setEligioOtra(elegida === OTRA)
              onCambiar(elegida === OTRA ? null : elegida === SIN_MARCA ? '' : elegida.slice(DE_LISTA.length))
            }}
          >
            {valor === null && !otra && <OpcionTitulo>{marcas.isPending ? 'Cargando marcas…' : 'Elige la marca'}</OpcionTitulo>}
            {activas.map((m) => (
              <NativeSelectOption key={m.id} value={DE_LISTA + m.nombre}>
                {m.nombre}
              </NativeSelectOption>
            ))}
            <NativeSelectOption value={OTRA}>Otra…</NativeSelectOption>
            <NativeSelectOption value={SIN_MARCA}>Sin marca</NativeSelectOption>
          </NativeSelect>
        )}
      </Campo>
      {otra && (
        <Campo etiqueta="¿Qué marca es?">
          {(a) => (
            <Input
              {...a}
              placeholder="Ej. New Era"
              autoComplete="off"
              maxLength={40}
              className="h-11"
              value={valor ?? ''}
              onChange={(e) => {
                // Al escribir una de la lista, el campo no debe desaparecer.
                setEligioOtra(true)
                onCambiar(e.target.value.trim() ? e.target.value : null)
              }}
              onBlur={() => {
                // Si ya está en la lista, se usa tal como la registró el admin.
                const igual = valor && buscar(valor)
                if (!igual) return
                setEligioOtra(false)
                onCambiar(igual.nombre)
              }}
            />
          )}
        </Campo>
      )}
    </div>
  )
}
