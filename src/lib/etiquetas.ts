import type { EstacionPrincipal, EstadoPonchador, Rol, Servicio, TipoSucursal } from '@/types/database'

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

export const ETIQUETA_SERVICIO: Record<Servicio, string> = {
  bordado: 'Bordado',
  laser: 'Láser',
}

export const ETIQUETA_PONCHADOR: Record<EstadoPonchador, string> = {
  no_aplica: 'No aplica',
  por_enviar: 'Por enviar',
  enviado: 'Enviado',
  recibido_por_revisar: 'Recibido, por revisar',
  aprobado: 'Aprobado',
}
