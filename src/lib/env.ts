export type EstadoVariable = 'ok' | 'faltante' | 'invalida'

export interface DiagnosticoVariable {
  estado: EstadoVariable
  /** Explicación para mostrar en pantalla. Nunca incluye el valor. */
  mensaje: string
}

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

function revisarUrl(valor: string): DiagnosticoVariable {
  if (!valor) return { estado: 'faltante', mensaje: 'Falta definirla en .env.local' }
  if (!URL.canParse(valor) || !/^https?:$/.test(new URL(valor).protocol)) {
    return { estado: 'invalida', mensaje: 'No es una dirección web válida' }
  }
  return { estado: 'ok', mensaje: 'Configurada' }
}

function esClaveSecreta(valor: string): boolean {
  if (valor.startsWith('sb_secret_')) return true
  try {
    const cuerpo = valor.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(cuerpo)).role === 'service_role'
  } catch {
    return false
  }
}

function revisarClave(valor: string): DiagnosticoVariable {
  if (!valor) return { estado: 'faltante', mensaje: 'Falta definirla en .env.local' }
  if (esClaveSecreta(valor)) {
    return {
      estado: 'invalida',
      mensaje: 'Es una clave secreta. Quítala, revócala en Supabase y usa la clave pública (anon)',
    }
  }
  return { estado: 'ok', mensaje: 'Configurada' }
}

export const diagnosticoEnv = {
  url: revisarUrl(url),
  anonKey: revisarClave(anonKey),
}

export const supabaseConfigurado =
  diagnosticoEnv.url.estado === 'ok' && diagnosticoEnv.anonKey.estado === 'ok'

/** Una dirección web que se pueda abrir. Mal escrita, o de otro tipo como `javascript:`, se ignora. */
function leerUrlLaboratorio(): string {
  const valor = (import.meta.env.VITE_URL_LABORATORIO ?? '').trim()
  return revisarUrl(valor).estado === 'ok' ? new URL(valor).href : ''
}

/** Solo el origen, sin diagonal final. Una dirección mal escrita se ignora: saldría en un QR impreso. */
function leerAppUrl(): string {
  const valor = (import.meta.env.VITE_APP_URL ?? '').trim()
  if (!URL.canParse(valor)) return ''
  const { protocol, origin } = new URL(valor)
  return /^https?:$/.test(protocol) ? origin : ''
}

export const env = {
  url,
  anonKey,
  appUrl: leerAppUrl(),
  /** Esta copia es la de pruebas: se avisa en todas las pantallas. */
  esLaboratorio: (import.meta.env.VITE_ES_LABORATORIO ?? '').trim() === 'true',
  /** Dónde está la copia de pruebas. Vacía: no se ofrece. */
  urlLaboratorio: leerUrlLaboratorio(),
}

/** A donde apunta el QR impreso. */
export const origenQr = () => env.appUrl || window.location.origin

/** Lo que lleva el QR de los PDF: la página decide a dónde llevar a cada quien. */
export const urlQrPedido = (pedidoId: string) => `${origenQr()}/qr/pedido/${pedidoId}`

/** Solo abre en el mismo equipo: un QR así no sirve en el celular. */
export const esDireccionLocal = (origen: string) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origen).hostname)
