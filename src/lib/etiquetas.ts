import type {
  EstacionPrincipal,
  EstadoArte,
  EstadoGeneral,
  EstadoPiezas,
  EstadoPonchador,
  EstadoProduccion,
  EstadoSolicitud,
  MetodoPago,
  OrigenMercancia,
  Prioridad,
  Rol,
  Servicio,
  TipoEvento,
  TipoSucursal,
  TipoUbicacion,
} from '@/types/database'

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
  vinil: 'Corte de vinil',
  ambas: 'Bordado y láser',
  todas: 'Todas',
}

export const ETIQUETA_TIPO_SUCURSAL: Record<TipoSucursal, string> = {
  mixta: 'Mixta (tienda y taller)',
  tienda: 'Tienda',
  taller: 'Taller',
}

export const ETIQUETA_SERVICIO: Record<Servicio, string> = {
  bordado: 'Bordado',
  laser: 'Láser',
  vinil: 'Corte de vinil',
}

export const ETIQUETA_PONCHADOR: Record<EstadoPonchador, string> = {
  no_aplica: 'No aplica',
  por_enviar: 'Por enviar',
  enviado: 'Enviado',
  recibido_por_revisar: 'Recibido, por revisar',
  aprobado: 'Aprobado',
}

export const ETIQUETA_ESTADO: Record<EstadoGeneral, string> = {
  cotizacion: 'Cotización',
  en_preparacion: 'En preparación',
  listo_para_producir: 'Listo para producir',
  en_produccion: 'En producción',
  control_calidad: 'Control de calidad',
  listo_entrega: 'Listo para entrega',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
}

export const ETIQUETA_PRIORIDAD: Record<Prioridad, string> = {
  baja: 'Baja',
  normal: 'Normal',
  alta: 'Alta',
  urgente: 'Urgente',
}

export const ETIQUETA_ARTE: Record<EstadoArte, string> = {
  pendiente: 'Pendiente',
  en_ponchador: 'En ponchador',
  por_revisar: 'Por revisar',
  listo: 'Listo',
}

export const ETIQUETA_PIEZAS: Record<EstadoPiezas, string> = {
  por_pedir: 'Por pedir',
  pedido_en_camino: 'En camino',
  esperando_cliente: 'Esperando al cliente',
  recibido_parcial: 'Recibido parcial',
  completo_en_taller: 'Completo en taller',
}

export const ETIQUETA_PRODUCCION: Record<EstadoProduccion, string> = {
  en_espera: 'En espera',
  en_proceso: 'En proceso',
  pausado_con_problema: 'Pausado con problema',
  terminado: 'Terminado',
}

export const ETIQUETA_ORIGEN: Record<OrigenMercancia, string> = {
  inventario_propio: 'Inventario propio',
  compra_proveedor: 'Compra a proveedor',
  trae_cliente: 'Lo trae el cliente',
}

export const ETIQUETA_METODO_PAGO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  cheque: 'Cheque',
  otro: 'Otro',
}

export const ETIQUETA_SOLICITUD: Record<EstadoSolicitud, string> = {
  pendiente_revisar: 'Por revisar',
  aceptado_por_taller: 'Aceptado',
  rechazado: 'Rechazado',
}

export const ETIQUETA_EVENTO: Record<TipoEvento, string> = {
  nota_turno: 'Nota de turno',
  cambio_estado: 'Cambio de estado',
  archivo_subido: 'Archivo subido',
  aprobacion: 'Aprobación',
  alerta_problema: 'Problema',
  edicion_produccion: 'Cambio en el pedido',
}

/** Qué lleva una ubicación. */
export const ETIQUETA_UBICACION: Record<TipoUbicacion, string> = {
  diseno: 'Diseño',
  nombres: 'Nombres',
  etiqueta: 'Etiqueta',
}
