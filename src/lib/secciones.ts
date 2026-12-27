import {
  Activity,
  BookImage,
  ClipboardList,
  Kanban,
  Palette,
  Scissors,
  Settings,
  Store,
  Tag,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Rol } from '@/types/database'

export interface Seccion {
  ruta: string
  etiqueta: string
  icono: LucideIcon
  roles: readonly Rol[]
}

/**
 * Fuente única de rutas y permisos: de aquí salen tanto el menú como la
 * protección de rutas. Es comodidad de interfaz; la seguridad real es el RLS.
 */
export const SECCIONES = [
  { ruta: '/pedidos', etiqueta: 'Pedidos', icono: ClipboardList, roles: ['admin', 'tienda', 'encargado_taller'] },
  { ruta: '/pizarron', etiqueta: 'Pizarrón', icono: Kanban, roles: ['admin', 'encargado_taller', 'tienda', 'operario'] },
  { ruta: '/taller', etiqueta: 'Taller', icono: Scissors, roles: ['admin', 'encargado_taller', 'operario'] },
  { ruta: '/clientes', etiqueta: 'Clientes', icono: Users, roles: ['admin', 'tienda', 'encargado_taller'] },
  { ruta: '/boveda', etiqueta: 'Bóveda', icono: Palette, roles: ['admin', 'tienda', 'encargado_taller', 'operario'] },
  { ruta: '/catalogo-fotos', etiqueta: 'Catálogo de fotos', icono: BookImage, roles: ['admin', 'tienda', 'encargado_taller'] },
  { ruta: '/admin/usuarios', etiqueta: 'Usuarios', icono: UserCog, roles: ['admin'] },
  { ruta: '/admin/sucursales', etiqueta: 'Sucursales', icono: Store, roles: ['admin'] },
  { ruta: '/admin/marcas', etiqueta: 'Marcas de gorra', icono: Tag, roles: ['admin'] },
  { ruta: '/ajustes', etiqueta: 'Ajustes', icono: Settings, roles: ['admin', 'tienda', 'encargado_taller'] },
  { ruta: '/diagnostico', etiqueta: 'Diagnóstico', icono: Activity, roles: ['admin'] },
] as const satisfies readonly Seccion[]

export type RutaSeccion = (typeof SECCIONES)[number]['ruta']

/** Barra inferior del celular: cinco botones como máximo, sin menús escondidos. */
const BARRA: Record<Rol, readonly RutaSeccion[]> = {
  admin: ['/pedidos', '/pizarron', '/boveda', '/clientes', '/ajustes'],
  tienda: ['/pedidos', '/pizarron', '/boveda', '/clientes', '/ajustes'],
  encargado_taller: ['/pizarron', '/taller', '/boveda', '/pedidos', '/ajustes'],
  operario: ['/pizarron', '/taller', '/boveda'],
}

/** Tarjetas de `/ajustes`: lo que no cabe en la barra. */
const EN_AJUSTES: Record<Rol, readonly RutaSeccion[]> = {
  admin: ['/admin/usuarios', '/admin/sucursales', '/admin/marcas', '/catalogo-fotos', '/taller', '/diagnostico'],
  tienda: ['/catalogo-fotos'],
  encargado_taller: ['/clientes', '/catalogo-fotos'],
  operario: [],
}

function seccion(ruta: RutaSeccion): Seccion {
  return SECCIONES.find((s) => s.ruta === ruta)!
}

export function seccionesBarra(rol: Rol): Seccion[] {
  return BARRA[rol].map(seccion)
}

export function seccionesAjustes(rol: Rol): Seccion[] {
  return EN_AJUSTES[rol].map(seccion)
}

/** Botón que se ilumina: las pantallas que se abren desde Ajustes cuentan como Ajustes. */
export function seccionActiva(rol: Rol, pathname: string): RutaSeccion | undefined {
  const contiene = (ruta: string) => pathname === ruta || pathname.startsWith(`${ruta}/`)
  return BARRA[rol].find(contiene) ?? (EN_AJUSTES[rol].some(contiene) ? '/ajustes' : undefined)
}

const RUTA_INICIAL: Record<Rol, RutaSeccion> = {
  operario: '/pizarron',
  encargado_taller: '/pizarron',
  tienda: '/pedidos',
  admin: '/pedidos',
}

export function rutaInicial(rol: Rol): RutaSeccion {
  return RUTA_INICIAL[rol]
}
