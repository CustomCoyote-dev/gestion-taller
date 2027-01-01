import type { Servicio, VersionDiseno } from '@/types/database'

type Archivo = Pick<VersionDiseno, 'archivo_produccion_path' | 'estado_ponchador'>

/** En qué va el archivo de producción de la versión vigente. */
export type FaseArchivo = 'sin_archivo' | 'por_probar' | 'esperando_cliente' | 'listo'

export function faseArchivo(vigente: Archivo | null | undefined): FaseArchivo {
  if (!vigente?.archivo_produccion_path) return 'sin_archivo'
  if (vigente.estado_ponchador === 'recibido_por_revisar') return 'por_probar'
  return vigente.estado_ponchador === 'esperando_cliente' ? 'esperando_cliente' : 'listo'
}

/** Con él, el diseño cuenta como listo. Igual que `diseno_con_archivo` en la base. */
export const archivoListo = (vigente: Archivo | null | undefined) => faseArchivo(vigente) === 'listo'

/** Un diseño y en qué va su archivo: lo que hace falta para decidir su prueba. */
export type DisenoEnPrueba = {
  nombre: string
  /** `null` si no se sabe: el pedido lleva varios servicios. */
  servicio: Servicio | null
  versionId: string | null
  fase: FaseArchivo
}

/** Lo que se hace con el archivo, para decirlo con el nombre de cada servicio. */
export const PRUEBA: Record<Servicio, { listo: string; falta: string; aprobo: string }> = {
  bordado: { listo: 'Listo para bordar', falta: 'Falta probar bordado', aprobo: 'Cliente aprobó ponchado' },
  laser: { listo: 'Listo para grabar', falta: 'Falta probar grabado', aprobo: 'Cliente aprobó grabado' },
  vinil: { listo: 'Listo para cortar', falta: 'Falta probar corte', aprobo: 'Cliente aprobó corte' },
}
