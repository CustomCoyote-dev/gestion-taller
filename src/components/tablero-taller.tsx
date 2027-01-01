import type { ReactNode } from 'react'
import { useMostrarMas } from '@/components/mostrar-mas'
import { GRUPOS_TALLER, type GrupoTaller } from '@/lib/cola'

const COLUMNAS: { grupo: GrupoTaller; titulo: string; vacia: string }[] = [
  { grupo: 'pendientes', titulo: GRUPOS_TALLER.pendientes, vacia: 'Nada por empezar' },
  { grupo: 'en_curso', titulo: GRUPOS_TALLER.en_curso, vacia: 'Nada en curso' },
  { grupo: 'terminados', titulo: 'Terminado', vacia: 'Nada terminado' },
]

/** Las pestañas del taller, lado a lado. Solo en pantallas anchas (ver `usePantallaAncha`). */
export function TableroTaller<P extends { id: string }>({
  grupos,
  tarjeta,
}: {
  /** Cada uno ya en su orden. */
  grupos: Record<GrupoTaller, P[]>
  tarjeta: (pedido: P) => ReactNode
}) {
  return (
    <div className="grid grid-cols-3 items-start gap-4">
      {COLUMNAS.map(({ grupo, titulo, vacia }) => (
        <Columna key={grupo} titulo={titulo} vacia={vacia} pedidos={grupos[grupo]} tarjeta={tarjeta} />
      ))}
    </div>
  )
}

function Columna<P extends { id: string }>({
  titulo,
  vacia,
  pedidos,
  tarjeta,
}: {
  titulo: string
  vacia: string
  pedidos: P[]
  tarjeta: (pedido: P) => ReactNode
}) {
  const { mostrados, boton } = useMostrarMas(pedidos)
  return (
    <section aria-label={titulo} className="min-w-0 space-y-3 rounded-xl bg-slate-200/60 p-3">
      <h2 className="text-lg font-semibold">
        {titulo} <span className="tabular-nums">({pedidos.length})</span>
      </h2>
      {pedidos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-400 p-6 text-center text-muted-foreground">{vacia}</p>
      ) : (
        <ul className="space-y-3">
          {mostrados.map((p) => (
            <li key={p.id}>{tarjeta(p)}</li>
          ))}
        </ul>
      )}
      {boton}
    </section>
  )
}
