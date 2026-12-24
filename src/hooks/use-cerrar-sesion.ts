import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/auth-context'

export function useCerrarSesion() {
  const { cerrarSesion } = useAuth()
  const [cerrando, setCerrando] = useState(false)

  async function cerrar() {
    setCerrando(true)
    try {
      await cerrarSesion()
    } catch {
      toast.error('No se pudo cerrar la sesión. Revisa tu conexión e inténtalo de nuevo')
    } finally {
      setCerrando(false)
    }
  }

  return { cerrar, cerrando }
}
