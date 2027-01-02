import type { Servicio } from '@/types/database'

/**
 * Logo de los documentos PDF: archivo de la carpeta `public` (SVG, PNG, JPG o WebP). El nombre del
 * negocio se cambia en Ajustes → Negocio y mensajes, y la dirección y el teléfono en cada sucursal.
 */
export const LOGO = '/icono.svg'

/** Aviso obligatorio en la hoja del cliente (Sección 5 de REGLAS_DEL_SISTEMA.md). Solo el de los servicios del pedido. */
export const AVISO_CLIENTE: Record<Servicio, string> = {
  bordado: 'Bordado: los colores que se ven en pantalla o impresos pueden variar ligeramente de tono respecto al hilo físico.',
  laser:
    'Grabado láser: es monocromático. El tono y el contraste final dependen del material del producto; no reproduce colores.',
  vinil:
    'Corte de vinil: el tono puede variar ligeramente según el lote. Los detalles muy finos pueden simplificarse para poder cortarse.',
}
