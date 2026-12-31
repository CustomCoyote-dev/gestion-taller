import { Folder } from 'lucide-react'
import { Link } from 'react-router'
import { imagenDe } from '@/components/galeria-disenos'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import { NombreCliente } from '@/components/nombre-cliente'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { porNombreCliente, type NombresCliente } from '@/lib/clientes'
import type { Orden } from '@/pages/boveda/controles-boveda'
import { plural } from '@/lib/texto'

export type Carpeta = { clave: string; cliente: NombresCliente; a: string; disenos: DisenoConDetalle[]; primero?: boolean }

/** El taller primero; las demás, por nombre o por la fecha de su diseño más nuevo o más antiguo. */
export function ordenarCarpetas(carpetas: Carpeta[], orden: Orden, comparar: (a: DisenoConDetalle, b: DisenoConDetalle) => number) {
  // El que la representa: el primero de los suyos en ese orden.
  const primeros = new Map(carpetas.map((c) => [c.clave, [...c.disenos].sort(comparar)[0]]))
  return carpetas.sort((a, b) => {
    const fijo = Number(!!b.primero) - Number(!!a.primero)
    const [da, db] = [primeros.get(a.clave), primeros.get(b.clave)]
    return fijo || (orden !== 'nombre' && da && db ? comparar(da, db) : 0) || porNombreCliente(a.cliente, b.cliente)
  })
}

/** Una por cliente, con la imagen de su diseño más nuevo. */
export function Carpetas({ carpetas }: { carpetas: Carpeta[] }) {
  const { mostrados, boton } = useMostrarMas(carpetas)
  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {mostrados.map((c) => {
          const nuevos = [...c.disenos].sort((a, b) => b.creado_en.localeCompare(a.creado_en))
          return (
            <li key={c.clave} className="min-w-0">
              <Link
                to={c.a}
                className="flex size-full flex-col gap-2 rounded-lg border bg-card p-2 text-sm outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <Miniatura ruta={nuevos.map(imagenDe).find((r) => r !== null) ?? null} alt="" className="aspect-[4/3] w-full border-0" />
                <span className="flex items-start gap-2">
                  <Folder className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    <NombreCliente cliente={c.cliente} />
                    <span className="block text-muted-foreground">{plural(c.disenos.length, 'diseño')}</span>
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {boton}
    </div>
  )
}
