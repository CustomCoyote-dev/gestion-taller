import { sinAcentos } from '@/lib/texto'
import type { Cliente } from '@/types/database'

export type NombresCliente = Pick<Cliente, 'nombre_contacto' | 'nombre_empresa'>

const SIN_CLIENTE = 'Cliente no disponible'

/** La empresa; si no tiene, la persona. Es el nombre con el que se ordena y se reconoce. */
export function nombreCliente(c: NombresCliente | null | undefined): string {
  return c?.nombre_empresa?.trim() || c?.nombre_contacto?.trim() || SIN_CLIENTE
}

/** El contacto, solo cuando el nombre principal ya es la empresa. */
export function contactoCliente(c: NombresCliente | null | undefined): string | null {
  const contacto = c?.nombre_contacto?.trim()
  return contacto && sinAcentos(contacto) !== sinAcentos(nombreCliente(c)) ? contacto : null
}

/** "Empresa · Contacto" en un renglón: listas desplegables, avisos y búsquedas. */
export function clienteEnLinea(c: NombresCliente | null | undefined): string {
  return [nombreCliente(c), contactoCliente(c)].filter(Boolean).join(' · ')
}

/** A quién se le habla o quién recibe: la persona si se conoce; si no, la empresa. */
export function personaCliente(c: Partial<NombresCliente> | null | undefined): string {
  return c?.nombre_contacto?.trim() || c?.nombre_empresa?.trim() || ''
}

const comparar = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' })

/** Orden alfabético por nombre principal, sin distinguir acentos; con la misma empresa, por contacto. */
export function porNombreCliente(a: NombresCliente, b: NombresCliente): number {
  return comparar(nombreCliente(a), nombreCliente(b)) || comparar(contactoCliente(a) ?? '', contactoCliente(b) ?? '')
}

/** Busca por empresa, contacto o teléfono. */
export function coincideCliente(cliente: Cliente, busqueda: string): boolean {
  const buscado = sinAcentos(busqueda.trim())
  if (sinAcentos(clienteEnLinea(cliente)).includes(buscado)) return true
  // Teléfono: "5512" encuentra "55 1234 5678", se haya escrito como sea.
  const digitos = buscado.replace(/[\s()+.-]/g, '')
  return /^\d+$/.test(digitos) && (cliente.telefono ?? '').replace(/\D/g, '').includes(digitos)
}
