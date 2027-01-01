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
  Revision,
  Rol,
  Servicio,
  TipoEvento,
  TipoSucursal,
  TipoUbicacion,
} from '@/types/database'

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  tienda: 'Tienda',
  // Ya no se asigna: solo para las cuentas que lo conservan.
  encargado_taller: 'Taller (encargado)',
  operario: 'Taller',
}

/** Los que se pueden elegir. Igual que `ROLES` en la función `crear-usuario`. */
export const ROLES_ASIGNABLES: readonly Rol[] = ['admin', 'tienda', 'operario']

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

/** El diseño existe, pero no su archivo de producción. */
export const FALTA_ARCHIVO: Record<Servicio, string> = {
  bordado: 'Falta ponchado',
  laser: 'Falta archivo de láser',
  vinil: 'Falta archivo de corte',
}

export const ETIQUETA_PONCHADOR: Record<EstadoPonchador, string> = {
  no_aplica: 'No aplica',
  por_enviar: 'Por enviar',
  enviado: 'Enviado',
  recibido_por_revisar: 'Falta probar',
  esperando_cliente: 'Esperando al cliente',
  aprobado: 'Aprobado',
}

/**
 * Un solo nombre por etapa, el mismo en pedidos, productos y pestañas: Por empezar → En curso → Terminado
 * (producto) → Listo para entregar (pedido). Hasta “Por completar”, el pedido es de tienda.
 */
export const ETIQUETA_ESTADO: Record<EstadoGeneral, string> = {
  cotizacion: 'Cotización',
  en_preparacion: 'Por completar',
  listo_para_producir: 'Por empezar',
  en_produccion: 'En curso',
  control_calidad: 'En curso',
  listo_entrega: 'Listo para entregar',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
}

/** `por_revisar`: el diseño está elegido, pero sin su archivo. El nombre depende del servicio. */
export const etiquetasArte = (servicio: Servicio): Record<EstadoArte, string> => ({
  pendiente: 'Falta diseño',
  en_ponchador: 'En ponchador',
  por_revisar: FALTA_ARCHIVO[servicio],
  listo: 'Listo',
})

export const ETIQUETA_PIEZAS: Record<EstadoPiezas, string> = {
  por_pedir: 'Por pedir',
  pedido_en_camino: 'En camino',
  esperando_cliente: 'Esperando al cliente',
  recibido_parcial: 'Recibido parcial',
  completo_en_taller: 'Completo en taller',
}

export const ETIQUETA_PRODUCCION: Record<EstadoProduccion, string> = {
  en_espera: 'Por empezar',
  en_proceso: 'En curso',
  pausado_con_problema: 'En pausa',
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
  alerta_problema: 'Pendiente por…',
  edicion_produccion: 'Cambio en el pedido',
}

/** Qué lleva una ubicación. */
export const ETIQUETA_UBICACION: Record<TipoUbicacion, string> = {
  diseno: 'Diseño',
  nombres: 'Nombres',
  etiqueta: 'Etiqueta',
}

export const ETIQUETA_REVISION: Record<Revision, string> = {
  primera_pieza: 'Primera pieza',
  muestra: 'Muestra para el cliente',
}

const NOMBRES_ANTERIORES: Record<string, string> = {
  '“En trabajo”': `“${ETIQUETA_ESTADO.en_produccion}”`,
  '“En proceso”': `“${ETIQUETA_PRODUCCION.en_proceso}”`,
  '“Listo”': `“${ETIQUETA_ESTADO.listo_entrega}”`,
}

/** La bitácora guarda el nombre que tenía cada etapa, y la base todavía escribe algunos: se leen con el de hoy. */
export const conNombresActuales = (mensaje: string) =>
  mensaje.replace(/“(En trabajo|En proceso|Listo)”/g, (nombre) => NOMBRES_ANTERIORES[nombre])
