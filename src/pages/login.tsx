import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { FranjaLaboratorio } from '@/components/franja-laboratorio'
import { IndicadorConexion } from '@/components/indicador-conexion'
import { MensajeError } from '@/components/mensaje-error'
import { PantallaCargando } from '@/components/pantalla-mensaje'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/contexts/auth-context'
import { supabaseConfigurado } from '@/lib/env'
import { mensajeErrorLogin } from '@/lib/errores'
import { PARAMETRO_SIGUIENTE, rutaSegura } from '@/lib/ruta-siguiente'

export function PaginaLogin() {
  const { estado, iniciarSesion } = useAuth()
  const [parametros] = useSearchParams()
  const siguiente = rutaSegura(parametros.get(PARAMETRO_SIGUIENTE))
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [visible, setVisible] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Con sesión iniciada, la ruta protegida decide: su pantalla, cuenta inactiva o error.
  // Sin destino pendiente, "/" lleva a la pantalla del rol.
  if (estado !== 'sin_sesion' && !(estado === 'cargando' && enviando)) {
    return estado === 'cargando' ? <PantallaCargando /> : <Navigate to={siguiente ?? '/'} replace />
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await iniciarSesion(correo.trim(), contrasena)
    } catch (e) {
      setError(mensajeErrorLogin(e))
      setEnviando(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="sticky top-0 z-30 bg-fondo pt-[env(safe-area-inset-top)]">
        <FranjaLaboratorio />
      </div>
      <main className="mx-auto flex flex-1 w-full max-w-sm flex-col justify-center gap-6 p-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <img src="/icono.svg" alt="" className="size-16 rounded-2xl" />
          <div>
            <p className="text-xl font-semibold">Gestión Taller</p>
            <p className="text-sm text-muted-foreground">Bordado y Láser</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              <h1>Iniciar sesión</h1>
            </CardTitle>
            <CardDescription>Usa el correo y la contraseña que te dio tu administrador.</CardDescription>
          </CardHeader>
          <CardContent>
            {supabaseConfigurado ? (
              <form onSubmit={enviar} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="correo">Correo</Label>
                  <Input
                    id="correo"
                    type="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    required
                    className="h-12"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contrasena">Contraseña</Label>
                  <div className="relative">
                    <Input
                      id="contrasena"
                      type={visible ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      className="h-12 pr-12"
                      value={contrasena}
                      onChange={(e) => setContrasena(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="absolute inset-y-0 right-0 size-12"
                      aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                    </Button>
                  </div>
                </div>
                <MensajeError mensaje={error} />
                <Button type="submit" className="h-12 w-full" disabled={enviando}>
                  {enviando && <LoaderCircle className="animate-spin" aria-hidden />}
                  {enviando ? 'Entrando…' : 'Entrar'}
                </Button>
              </form>
            ) : (
              <MensajeError mensaje="La app no está conectada a Supabase. Revisa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local" />
            )}
          </CardContent>
        </Card>

        <div className="self-center">
          <IndicadorConexion />
        </div>
      </main>
    </div>
  )
}
