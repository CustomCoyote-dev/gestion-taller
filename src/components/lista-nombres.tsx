import { NOTA_FALTA, tablaNombres } from '@/lib/nombres'
import { cn } from '@/lib/utils'
import type { NombreLista } from '@/types/database'

export function ListaNombres({
  lista,
  ubicacion,
  className,
}: {
  lista: NombreLista[]
  /** Dónde van los que no dicen otra cosa. */
  ubicacion?: string
  className?: string
}) {
  const { columnas, filas } = tablaNombres(lista, ubicacion)
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full text-sm', className)}>
        <caption className="sr-only">Nombres para personalizar</caption>
        <thead>
          <tr className="border-b text-left">
            {columnas.map((c) => (
              <th key={c} scope="col" className="py-2 pr-3 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i} className="border-b align-top last:border-0">
              {fila.map((valor, j) => (
                <td key={j} className={cn('py-2 pr-3', j === 1 ? 'font-semibold break-words whitespace-pre-wrap' : 'tabular-nums')}>
                  {valor}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {lista.some((n) => n.falta) && <p className="py-2 font-medium text-amber-900">{NOTA_FALTA}</p>}
    </div>
  )
}
