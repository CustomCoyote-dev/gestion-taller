const POR_PAGINA = 1000

/**
 * PostgREST devuelve como máximo 1000 filas sin avisar que hay más. Los listados
 * que se filtran en pantalla necesitan todas, o la búsqueda omitiría registros.
 * La consulta debe tener un orden estable (con `id` como desempate).
 */
export async function traerTodo<T>(
  pagina: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const filas: T[] = []
  for (;;) {
    const { data, error } = await pagina(filas.length, filas.length + POR_PAGINA - 1)
    if (error) throw error
    filas.push(...(data ?? []))
    if (!data || data.length < POR_PAGINA) return filas
  }
}
