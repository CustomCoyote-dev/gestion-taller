/** Ruta que se pidió sin sesión (por ejemplo, al escanear un QR), para abrirla tras el login. */
export const PARAMETRO_SIGUIENTE = 'siguiente'

/** Solo rutas internas: el valor llega en la URL y cualquiera pudo escribirlo. */
export function rutaSegura(valor: string | null): string | null {
  if (!valor?.startsWith('/') || !URL.canParse(valor, window.location.origin)) return null
  const { origin, pathname, search } = new URL(valor, window.location.origin)
  // "//otro.com" y variantes como "/.//otro.com" se leen como otro sitio.
  if (origin !== window.location.origin || pathname.startsWith('//')) return null
  return pathname === '/login' ? null : pathname + search
}

export function rutaLogin(pedida: string): string {
  return pedida === '/' ? '/login' : `/login?${new URLSearchParams({ [PARAMETRO_SIGUIENTE]: pedida })}`
}
