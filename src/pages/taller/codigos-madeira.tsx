import { useState } from 'react'
import { NombreColor } from '@/components/muestra-color'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCompletarCodigo } from '@/hooks/use-taller'
import { enMayusculas } from '@/lib/texto'
import type { HiloSecuencia } from '@/types/database'

export const sinCodigoMadeira = (h: HiloSecuencia) => enMayusculas(h.marca).trim() === 'MADEIRA' && !h.codigo_hilo.trim()

/** Los hilos Madeira que llegaron sin código: quien tiene el cono en la mano lo escribe. */
export function CodigosMadeira({ partidaId, versionId, hilos }: { partidaId: string; versionId: string; hilos: HiloSecuencia[] }) {
  return (
    <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3">
      <h4 className="font-semibold">{hilos.length === 1 ? 'Falta un código Madeira' : `Faltan ${hilos.length} códigos Madeira`}</h4>
      <ul className="space-y-2">
        {hilos.map((h) => (
          <Codigo key={`${versionId}-${h.orden}`} partidaId={partidaId} versionId={versionId} hilo={h} />
        ))}
      </ul>
    </div>
  )
}

function Codigo({ partidaId, versionId, hilo: h }: { partidaId: string; versionId: string; hilo: HiloSecuencia }) {
  const completar = useCompletarCodigo(partidaId)
  const [codigo, setCodigo] = useState('')
  const color = h.nombre_color || 'Sin nombre de color'
  return (
    <li>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          completar.mutate({ versionId, orden: h.orden, color: h.nombre_color, codigo })
        }}
      >
        <span className="flex min-w-0 flex-1 basis-full gap-2 sm:basis-32 font-medium">
          <span className="font-bold tabular-nums">{h.orden}</span>
          <NombreColor color={color} />
        </span>
        <Input
          aria-label={`Código Madeira del hilo ${h.orden}, ${color}`}
          inputMode="numeric"
          autoComplete="off"
          required
          pattern="[0-9]{4}"
          maxLength={4}
          title="Son 4 dígitos"
          placeholder="4 dígitos"
          className="h-12 min-w-0 flex-1 bg-card sm:w-28 sm:flex-none text-center text-lg tabular-nums md:text-lg"
          value={codigo}
          disabled={completar.isPending}
          onChange={(e) => setCodigo(e.target.value.replace(/[^0-9]/g, ''))}
        />
        <Button type="submit" variant="outline" className="h-12" disabled={completar.isPending || codigo.length !== 4}>
          {completar.isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </form>
    </li>
  )
}
