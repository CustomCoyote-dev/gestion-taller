import {
  Activity,
  BookImage,
  ClipboardList,
  Kanban,
  Palette,
  Scissors,
  Store,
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
  { ruta: '/pizarron', etiqueta: 'Pizarrón', icono: Kanban, roles: ['admin', 'encargado_taller', 'tienda'] },
  { ruta: '/taller', etiqueta: 'Taller', icono: Scissors, roles: ['admin', 'encargado_taller', 'operario'] },
  { ruta: '/clientes', etiqueta: 'Clientes', icono: Users, roles: ['admin', 'tienda', 'encargado_taller'] },
  { ruta: '/boveda', etiqueta: 'Bóveda', icono: Palette, roles: ['admin', 'tienda', 'encargado_taller', 'operario'] },
  { ruta: '/catalogo-fotos', etiqueta: 'Catálogo de fotos', icono: BookImage, roles: ['admin', 'tienda', 'encargado_taller'] },
  { ruta: '/admin/usuarios', etiqueta: 'Usuarios', icono: UserCog, roles: ['admin'] },
  { ruta: '/admin/sucursales', etiqueta: 'Sucursales', icono: Store, roles: ['admin'] },
  { ruta: '/diagnostico', etiqueta: 'Diagnóstico', icono: Activity, roles: ['admin'] },
] as const satisfies readonly Seccion[]

export type RutaSeccion = (typeof SECCIONES)[number]['ruta']

export function seccionesPara(rol: Rol): Seccion[] {
  return (SECCIONES as readonly Seccion[]).filter((s) => s.roles.includes(rol))
}

const RUTA_INICIAL: Record<Rol, RutaSeccion> = {
  operario: '/taller',
  encargado_taller: '/pizarron',
  tienda: '/pedidos',
  admin: '/pedidos',
}

export function rutaInicial(rol: Rol): RutaSeccion {
  return RUTA_INICIAL[rol]
}
