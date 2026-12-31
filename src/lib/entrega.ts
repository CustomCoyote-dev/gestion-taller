import { personaCliente } from '@/lib/clientes'
import { textoONulo } from '@/lib/texto'
import type { Cliente, PedidoEntrega, Sucursal, TipoEntrega } from '@/types/database'

export type EntregaBorrador = {
  tipo: TipoEntrega
  sucursalId: string
  recibe: string
  telefono: string
  direccion: string
  indicaciones: string
}

export type EntregaConSucursal = PedidoEntrega & { sucursales: Pick<Sucursal, 'nombre' | 'direccion'> | null }

export function entregaNueva(): EntregaBorrador {
  return { tipo: 'tienda', sucursalId: '', recibe: '', telefono: '', direccion: '', indicaciones: '' }
}

export function entregaDe(e: PedidoEntrega | null): EntregaBorrador {
  return {
    tipo: e?.tipo ?? 'tienda',
    sucursalId: e?.sucursal_id ?? '',
    recibe: e?.recibe ?? '',
    telefono: e?.telefono ?? '',
    direccion: e?.direccion ?? '',
    indicaciones: e?.indicaciones ?? '',
  }
}

/** Al elegir envío se propone lo que ya se sabe del cliente, sin borrar lo escrito. */
export function datosDeEnvio(
  e: EntregaBorrador,
  cliente: Partial<Pick<Cliente, 'nombre_contacto' | 'nombre_empresa' | 'telefono' | 'direccion_entrega'>> | null,
): Partial<EntregaBorrador> {
  return {
    tipo: 'envio',
    recibe: e.recibe || personaCliente(cliente),
    telefono: e.telefono || (cliente?.telefono ?? ''),
    direccion: e.direccion || (cliente?.direccion_entrega ?? ''),
  }
}

export function problemaEntrega(e: EntregaBorrador): string | null {
  if (e.tipo === 'tienda') return e.sucursalId ? null : 'Elige en qué sucursal se entrega'
  return e.direccion.trim() ? null : 'Escribe la dirección de envío'
}

/** Solo lo del tipo elegido: un pedido en tienda no guarda domicilio. */
export function filaEntrega(pedidoId: string, e: EntregaBorrador) {
  const envio = e.tipo === 'envio'
  return {
    pedido_id: pedidoId,
    tipo: e.tipo,
    sucursal_id: envio ? null : e.sucursalId,
    recibe: envio ? textoONulo(e.recibe) : null,
    telefono: envio ? textoONulo(e.telefono) : null,
    direccion: envio ? textoONulo(e.direccion) : null,
    indicaciones: envio ? textoONulo(e.indicaciones) : null,
  }
}

/** Donde se recoge: las sucursales que son solo taller no atienden clientes. */
export function sucursalesDeEntrega(activas: Sucursal[]): Sucursal[] {
  const tiendas = activas.filter((s) => s.tipo !== 'taller')
  return tiendas.length > 0 ? tiendas : activas
}

/** "Recoge en Matriz", o "Envío: calle… · Recibe Ana · 55 1234 5678". */
export function textoEntrega(e: EntregaConSucursal | null): string {
  if (!e) return 'Entrega por definir'
  if (e.tipo === 'tienda') return `Recoge en ${e.sucursales?.nombre ?? 'tienda'}`
  return [`Envío: ${e.direccion}`, e.recibe && `Recibe ${e.recibe}`, e.telefono, e.indicaciones].filter(Boolean).join(' · ')
}
