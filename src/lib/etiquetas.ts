import type { EstacionPrincipal, Rol, TipoSucursal } from '@/types/database'

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  tienda: 'Tienda',
  encargado_taller: 'Encargado de taller',
  operario: 'Operario',
}

export const ETIQUETA_ESTACION: Record<EstacionPrincipal, string> = {
  ninguna: 'Ninguna',
  bordado: 'Bordado',
  laser: 'Láser',
  ambas: 'Bordado y láser',
}

export const ETIQUETA_TIPO_SUCURSAL: Record<TipoSucursal, string> = {
  mixta: 'Mixta (tienda y taller)',
  tienda: 'Tienda',
  taller: 'Taller',
}
