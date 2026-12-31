import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { TALLER } from '@/lib/taller-info'
import { pesos, plural } from '@/lib/texto'
import type { PedidoDetalle } from '@/hooks/use-pedidos'
import type { DatosCliente } from '@/pages/documentos/datos'

/** El detalle va en el PDF, y un enlace `mailto:` muy largo no abre en algunos equipos. */
const MAX_PRODUCTOS = 8

export function asuntoCliente(d: DatosCliente) {
  return `Pedido ${d.folio} - ${TALLER.nombre}`
}

export function mensajeCliente(d: DatosCliente): string {
  const visibles = d.partidas.slice(0, MAX_PRODUCTOS)
  const resto = d.partidas.length - visibles.length
  const m = d.montos

  const bloques = [
    [`Hola, ${d.cliente.contacto ?? d.cliente.nombre}:`],
    [
      `Te compartimos la hoja de especificaciones y presupuesto de tu pedido ${d.folio}.`,
      ...(d.cancelado ? ['Este pedido está cancelado.'] : []),
    ],
    [
      'Productos:',
      ...visibles.map((p) => `- ${p.producto} (${ETIQUETA_SERVICIO[p.servicio].toLowerCase()}): ${plural(p.piezas, 'pieza')}`),
      ...(resto > 0 ? [`- y ${plural(resto, 'producto')} más`] : []),
    ],
    m && m.total > 0
      ? [
          `Total: ${pesos(m.total)}`,
          ...(m.anticipoRequerido > 0 ? [`Anticipo requerido: ${pesos(m.anticipoRequerido)}`] : []),
          ...(m.pagado > 0 ? [`Pagado: ${pesos(m.pagado)}`] : []),
          `Saldo pendiente: ${pesos(m.saldo)}`,
        ]
      : [],
    [`Fecha de entrega: ${d.fechaCompromiso}`, `${d.entrega.titulo}: ${d.entrega.texto}`],
    ['En el PDF adjunto vienen todos los detalles. Cualquier duda, con gusto te atendemos.', TALLER.nombre],
  ]
  return bloques
    .filter((b) => b.length > 0)
    .map((b) => b.join('\n'))
    .join('\n\n')
}

export function mensajeListo(
  p: Pick<PedidoDetalle, 'folio' | 'pedidos_entrega' | 'pedidos_financiero'>,
): string {
  const saldo = p.pedidos_financiero?.saldo_pendiente ?? 0
  const sucursal = p.pedidos_entrega?.sucursales?.nombre
  const listo =
    p.pedidos_entrega?.tipo === 'envio'
      ? `Tu pedido ${p.folio} ya está listo para enviarse a tu domicilio.`
      : `Tu pedido ${p.folio} ya está listo para recoger${sucursal ? ` en ${sucursal}` : ''}.`
  return [`¡Hola! ${listo}`, ...(saldo > 0 ? [`Saldo pendiente: ${pesos(saldo)}.`] : []), '¡Gracias!', TALLER.nombre].join('\n')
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
