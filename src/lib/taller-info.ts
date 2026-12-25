/**
 * Datos del taller que aparecen en los documentos PDF. Para cambiarlos, edita
 * este archivo. La dirección y el teléfono NO van aquí: se toman de la sucursal
 * de origen del pedido, que el administrador edita en /admin/sucursales.
 */
export const TALLER = {
  nombre: 'Gestión Taller — Bordado y Láser',
  /** Archivo de la carpeta `public` (SVG, PNG, JPG o WebP). */
  logo: '/icono.svg',
}

/** Aviso obligatorio en la hoja del cliente (Sección 5 de REGLAS_DEL_SISTEMA.md). */
export const AVISO_CLIENTE = [
  'Bordado: los colores que se ven en pantalla o impresos pueden variar ligeramente de tono respecto al hilo físico.',
  'Grabado láser: es monocromático. El tono y el contraste final dependen del material del producto; no reproduce colores.',
]

/** Se agrega cuando el pedido lleva corte de vinil. */
export const AVISO_VINIL =
  'Corte de vinil: el tono puede variar ligeramente según el lote. Los detalles muy finos pueden simplificarse para poder cortarse.'
