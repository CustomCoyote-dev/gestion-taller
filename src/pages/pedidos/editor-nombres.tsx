import { ListPlus, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import {
  completarColor,
  esDelGrupo,
  filaSiguiente,
  filasUsadas,
  leerPegado,
  problemasPiezas,
  soloColores,
  textoGrupo,
  type FilaNombre,
  type GrupoPiezas,
} from '@/lib/nombres'
import { UNITALLA } from '@/lib/tallas'
import { cn } from '@/lib/utils'
import { ListaUbicaciones } from '@/pages/pedidos/campos-ubicacion'

/** Un renglón por prenda con nombre: el nombre y su talla, de entre las que se capturaron. */
export function EditorNombres({
  filas,
  grupos,
  piezas,
  parcial,
  pegado,
  ubicacion,
  sugeridas,
  onCambiar,
}: {
  filas: FilaNombre[]
  /** Vacío: cantidad única, no hay talla que elegir. */
  grupos: GrupoPiezas[]
  piezas: number
  parcial: boolean
  /** Lo pegado que todavía no se agrega. */
  pegado: string
  /** Dónde van todos los nombres. */
  ubicacion: string
  sugeridas: string[]
  /** Un solo aviso por acción: dos seguidos partirían del mismo borrador y se perdería el primero. */
  onCambiar: (cambios: { filas?: FilaNombre[]; pegado?: string }) => void
}) {
  const nombres = filasUsadas(filas).length
  // Las que se abrieron para cambiarla y todavía no la eligen.
  const [abiertas, setAbiertas] = useState<string[]>([])
  const abrir = (id: string) => setAbiertas((a) => (a.includes(id) ? a : [...a, id]))
  // Los que van donde todos: son los que se pueden mandar a otro lugar.
  const comunes = filas.flatMap((f, i) =>
    f.texto.trim() && !f.ubicacion && !abiertas.includes(f.id) ? [{ id: f.id, texto: `${i + 1}. ${f.texto.trim()}` }] : [],
  )
  const porColor = soloColores(grupos)
  const conColor = porColor || grupos.some((g) => g.color !== grupos[0].color)
  const cambiarFila = (id: string, cambios: Partial<FilaNombre>) =>
    onCambiar({ filas: filas.map((f) => (f.id === id ? { ...f, ...cambios } : f)) })

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {filas.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-x-2">
            <span className="w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums">{i + 1}</span>
            <Input
              aria-label={`Nombre ${i + 1}`}
              placeholder="Nombre"
              autoComplete="off"
              className="h-11 min-w-0 flex-1"
              value={f.texto}
              onChange={(e) => cambiarFila(f.id, { texto: e.target.value })}
            />
            {grupos.length > 0 && (
              <div
                className={cn(
                  'shrink-0 sm:order-none sm:mt-0 sm:ml-0 sm:w-44',
                  // En celular, el nombre de un color no cabe junto al de la persona.
                  conColor ? 'order-last mt-2 ml-7 w-[calc(100%-1.75rem)]' : 'w-24',
                )}
              >
                <SelectorGrupo fila={f} numero={i + 1} filas={filas} grupos={grupos} onCambiar={(c) => cambiarFila(f.id, c)} />
              </div>
            )}
            <Button
              type="button"
              variant="ghost"
              className="size-11 shrink-0 text-destructive"
              aria-label={`Quitar nombre ${i + 1}`}
              onClick={() => onCambiar({ filas: filas.filter((x) => x.id !== f.id) })}
            >
              <Trash2 aria-hidden />
            </Button>
            {(f.ubicacion || abiertas.includes(f.id)) && (
              <div className="order-last mt-2 ml-7 flex w-[calc(100%-1.75rem)] items-start gap-2">
                <div className="min-w-0 flex-1">
                  <ListaUbicaciones
                    aria-label={`Ubicación del nombre ${i + 1}`}
                    valor={f.ubicacion}
                    sugeridas={sugeridas.filter((s) => s !== ubicacion)}
                    etiquetaOtra={`¿Cuál ubicación? (nombre ${i + 1})`}
                    vacia={!f.ubicacion && <OpcionTitulo>¿Dónde va?</OpcionTitulo>}
                    onCambiar={(valor) => {
                      // Sigue abierta aunque se vacíe mientras se escribe otra.
                      abrir(f.id)
                      cambiarFila(f.id, { ubicacion: valor })
                    }}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="size-11 shrink-0"
                  aria-label={`Regresar el nombre ${i + 1} a ${ubicacion || 'donde van los demás'}`}
                  title={`Regresar a ${ubicacion || 'donde van los demás'}`}
                  onClick={() => {
                    setAbiertas(abiertas.filter((id) => id !== f.id))
                    if (f.ubicacion) cambiarFila(f.id, { ubicacion: '' })
                  }}
                >
                  <X aria-hidden />
                </Button>
              </div>
            )}
            {parcial && (
              <label className="order-last ml-7 flex min-h-11 basis-full cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  aria-label={`La prenda del nombre ${i + 1} todavía no llega`}
                  className="size-5 accent-primary"
                  checked={f.falta}
                  onChange={(e) => cambiarFila(f.id, { falta: e.target.checked })}
                />
                Todavía no llega{f.falta && ' *'}
              </label>
            )}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        disabled={filas.length >= piezas}
        onClick={() => onCambiar({ filas: [...filas, filaSiguiente(grupos, filas)] })}
      >
        <Plus aria-hidden />
        Agregar otro nombre
      </Button>
      {/* Es la excepción: un solo control para toda la lista, no uno en cada nombre. */}
      {comunes.length > 0 && (
        <NativeSelect
          aria-label="Poner un nombre en otra ubicación"
          className="h-11 text-muted-foreground"
          value=""
          onChange={(e) => abrir(e.target.value)}
        >
          <OpcionTitulo>¿Uno va en otro lugar?</OpcionTitulo>
          {comunes.map((c) => (
            <NativeSelectOption key={c.id} value={c.id}>
              {c.texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}

      <details className="rounded-md border px-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Pegar una lista completa</summary>
        <div className="space-y-3 pb-3">
          <Campo
            etiqueta="Una persona por renglón"
            ayuda={
              porColor
                ? 'Solo el nombre, o “nombre, color”. También puedes copiar dos columnas de Excel.'
                : 'Solo el nombre, o “nombre, talla, color”. También puedes copiar tres columnas de Excel.'
            }
          >
            {(a) => (
              <Textarea
                {...a}
                className="min-h-28"
                placeholder={porColor ? 'Ana López, Negro\nBeto Ruiz, Rojo' : 'Ana López, S\nBeto Ruiz, L'}
                value={pegado}
                onChange={(e) => onCambiar({ pegado: e.target.value })}
              />
            )}
          </Campo>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={!pegado.trim()}
            onClick={() =>
              onCambiar({ filas: [...filasUsadas(filas), ...completarColor(leerPegado(pegado), grupos)], pegado: '' })
            }
          >
            <ListPlus aria-hidden />
            Agregar a la lista
          </Button>
        </div>
      </details>

      <p className="font-medium" aria-live="polite">
        {nombres} con nombre · {Math.max(piezas - nombres, 0)} sin nombre
      </p>
      {problemasPiezas(filas, grupos, piezas).map((aviso) => (
        <p key={aviso} className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {aviso[0].toUpperCase() + aviso.slice(1)}.
        </p>
      ))}
    </div>
  )
}

function SelectorGrupo({
  fila: f,
  numero,
  filas,
  grupos,
  onCambiar,
}: {
  fila: FilaNombre
  numero: number
  filas: FilaNombre[]
  grupos: GrupoPiezas[]
  onCambiar: (cambios: Pick<FilaNombre, 'talla' | 'color'>) => void
}) {
  const elegido = grupos.findIndex((g) => esDelGrupo(f, g))
  // Una talla escrita antes que ya no está en el pedido se conserva hasta que elijan otra.
  const ajena =
    elegido < 0 && (f.talla || f.color) ? [f.talla === UNITALLA ? '' : f.talla, f.color].filter(Boolean).join(' · ') : null
  const dato = soloColores(grupos) ? 'Color' : 'Talla'
  return (
    <NativeSelect
      aria-label={`${dato} del nombre ${numero}`}
      aria-invalid={(f.texto.trim() !== '' && elegido < 0) || undefined}
      className="h-11"
      value={elegido >= 0 ? String(elegido) : ajena ? 'ajena' : ''}
      onChange={(e) => {
        const g = grupos[Number(e.target.value)]
        if (g) onCambiar({ talla: g.talla, color: g.color })
      }}
    >
      {elegido < 0 && !ajena && <OpcionTitulo>{dato}</OpcionTitulo>}
      {ajena && (
        <NativeSelectOption value="ajena" disabled>
          {ajena} (no está en el pedido)
        </NativeSelectOption>
      )}
      {grupos.map((g, i) => {
        const libres = g.piezas - filas.filter((x) => esDelGrupo(x, g)).length
        return (
          <NativeSelectOption key={i} value={i} disabled={libres <= 0 && i !== elegido}>
            {textoGrupo(g, grupos)}
            {i !== elegido && (libres > 0 ? ` (${libres === 1 ? 'queda 1' : `quedan ${libres}`})` : ' (completa)')}
          </NativeSelectOption>
        )
      })}
    </NativeSelect>
  )
}
