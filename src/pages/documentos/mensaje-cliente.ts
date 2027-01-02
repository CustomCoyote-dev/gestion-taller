import type { PedidoDetalle } from '@/hooks/use-pedidos'
import { personaCliente } from '@/lib/clientes'
import type { EntregaConSucursal } from '@/lib/entrega'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { armarMensaje, type Valores, type VARIABLES_LISTO } from '@/lib/plantillas'
import { pesos, plural } from '@/lib/texto'
import type { DatosCliente } from '@/pages/documentos/datos'
import type { ConfiguracionNegocio } from '@/types/database'

/** El detalle va en el PDF, y un enlace `mailto:` muy largo no abre en algunos equipos. */
const MAX_PRODUCTOS = 8

/** En un renglón. Las indicaciones para llegar van en el PDF. */
function textoEntrega(e: EntregaConSucursal | null, direccionCliente: string | null | undefined): string | null {
  const texto = !e
    ? direccionCliente
    : e.tipo === 'envio'
      ? `Envío a ${[e.direccion, e.recibe && `recibe ${e.recibe}`, e.telefono].filter(Boolean).join(', ')}`
      : `Recoger en ${[e.sucursales?.nombre ?? 'tienda', e.sucursales?.direccion].filter(Boolean).join(', ')}`
  return texto?.replace(/\s+/g, ' ').trim() || null
}

/** El anticipo deja de pedirse al cubrirse, y sin pagos el saldo sería repetir el total. */
export function mensajeCliente(
  d: DatosCliente,
  entrega: { pedido: EntregaConSucursal | null; direccionCliente: string | null },
  plantilla: string,
): string {
  const visibles = d.partidas.slice(0, MAX_PRODUCTOS)
  const resto = d.partidas.length - visibles.length
  const m = d.montos
  const mensaje = armarMensaje(plantilla, {
    cliente: d.cliente.persona || null,
    folio: d.folio,
    productos: [
      ...visibles.map((p) => `- ${p.piezas} × ${p.producto} (${ETIQUETA_SERVICIO[p.servicio].toLowerCase()})`),
      ...(resto > 0 ? [`- ${plural(resto, 'producto')} más`] : []),
    ].join('\n'),
    total: m && m.total > 0 ? pesos(m.total) : null,
    anticipo: m && m.anticipoRequerido > m.pagado ? pesos(m.anticipoRequerido) : null,
    saldo: m && m.pagado > 0 && m.saldo > 0 ? pesos(m.saldo) : null,
    fecha: d.fechaCompromiso,
    entrega: textoEntrega(entrega.pedido, entrega.direccionCliente),
    negocio: d.negocio,
  } satisfies Valores)
  return d.cancelado ? `Este pedido está cancelado.\n\n${mensaje}` : mensaje
}

export function mensajeListo(
  p: Pick<PedidoDetalle, 'folio' | 'clientes' | 'pedidos_entrega' | 'pedidos_financiero'>,
  c: Pick<ConfiguracionNegocio, 'nombre_negocio' | 'plantilla_whatsapp_listo'>,
): string {
  const saldo = p.pedidos_financiero?.saldo_pendiente ?? 0
  return armarMensaje(c.plantilla_whatsapp_listo, {
    cliente: personaCliente(p.clientes) || null,
    folio: p.folio,
    saldo: saldo > 0 ? pesos(saldo) : null,
    entrega: textoEntrega(p.pedidos_entrega, p.clientes?.direccion_entrega),
    negocio: c.nombre_negocio,
  } satisfies Valores<(typeof VARIABLES_LISTO)[number]>)
}

/** Teléfono para wa.me. Vacío: WhatsApp deja elegir el contacto. */
export function telefonoWhatsApp(telefono: string | null): string {
  const digitos = (telefono ?? '').replace(/\D/g, '')
  return digitos.length === 10 ? `52${digitos}` : digitos
}

export function enlaceWhatsApp(telefono: string | null, mensaje: string) {
  return `https://wa.me/${telefonoWhatsApp(telefono)}?text=${encodeURIComponent(mensaje)}`
}

/** Abre la app instalada en el celular, sin página intermedia. */
export function enlaceAppWhatsApp(telefono: string | null, mensaje: string) {
  const digitos = telefonoWhatsApp(telefono)
  return `whatsapp://send?${digitos && `phone=${digitos}&`}text=${encodeURIComponent(mensaje)}`
}

export function enlaceCorreo(correo: string | null, asunto: string, mensaje: string) {
  const para = encodeURIComponent((correo ?? '').trim()).replace(/%40/g, '@')
  // Los programas de correo esperan saltos de línea CRLF.
  const cuerpo = encodeURIComponent(mensaje.replace(/\n/g, '\r\n'))
  return `mailto:${para}?subject=${encodeURIComponent(asunto)}&body=${cuerpo}`
}
