import { sinAcentos } from '@/lib/texto'

/** Agrega el tag. Si ya existe escrito de otra forma ("vaquero"), se usa el que hay. */
export function conTag(tags: string[], texto: string, existentes: string[]): string[] {
  const limpio = texto.trim().replace(/\s+/g, ' ')
  if (!limpio) return tags
  const tag = [...tags, ...existentes].find((t) => sinAcentos(t) === sinAcentos(limpio)) ?? limpio
  return tags.includes(tag) ? tags : [...tags, tag]
}

/** Todos los que se usan, en orden alfabético. */
export const tagsUsados = (disenos: { tags: string[] }[]) =>
  [...new Set(disenos.flatMap((d) => d.tags))].sort((a, b) => a.localeCompare(b, 'es'))
