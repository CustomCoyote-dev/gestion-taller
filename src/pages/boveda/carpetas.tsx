import { Folder, Tag } from 'lucide-react'
import { Link } from 'react-router'
import { imagenDe } from '@/components/galeria-disenos'
import { Miniatura } from '@/components/miniatura'
import { useMostrarMas } from '@/components/mostrar-mas'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { plural } from '@/lib/texto'

export type Carpeta = { clave: string; nombre: string; a: string; disenos: DisenoConDetalle[]; primero?: boolean }

const ultimo = (c: Carpeta) => c.disenos.reduce((max, d) => (d.creado_en > max ? d.creado_en : max), '')
const porNombre = (a: Carpeta, b: Carpeta) => a.nombre.localeCompare(b.nombre, 'es')

export const ordenarCarpetas = (carpetas: Carpeta[], recientes: boolean) =>
  carpetas.sort((a, b) => Number(!!b.primero) - Number(!!a.primero) || (recientes && ultimo(b).localeCompare(ultimo(a))) || porNombre(a, b))

/** Una por cliente o por tag, con la imagen de su diseño más nuevo. */
export function Carpetas({ carpetas, deTags = false }: { carpetas: Carpeta[]; deTags?: boolean }) {
  const { mostrados, boton } = useMostrarMas(carpetas)
  const Icono = deTags ? Tag : Folder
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
                  <Icono className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    <span className="block font-medium break-words">{c.nombre}</span>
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
