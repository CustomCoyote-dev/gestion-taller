import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { useSucursales } from '@/hooks/use-sucursales'
import { mensajeError, mensajeErrorFuncion } from '@/lib/errores'
import { ETIQUETA_ESTACION, ETIQUETA_ROL, ROLES_ASIGNABLES } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import type { EstacionPrincipal, PerfilUsuario, Rol } from '@/types/database'

/** Alta (`usuario` null, vía Edge Function) y edición (UPDATE con RLS). */
export function FormularioUsuario({
  usuario,
  correosDeBaja,
  onCerrar,
}: {
  usuario: PerfilUsuario | null
  /** Siguen ocupados, pero sus cuentas no se ven en la lista. */
  correosDeBaja: string[]
  onCerrar: () => void
}) {
  const yo = usePerfil()
  const queryClient = useQueryClient()
  const sucursales = useSucursales()
  const soyYo = usuario?.id === yo.id

  const [nombre, setNombre] = useState(usuario?.nombre_completo ?? '')
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [rol, setRol] = useState<Rol | ''>(usuario?.rol ?? '')
  const [estacion, setEstacion] = useState<EstacionPrincipal>(usuario?.estacion_principal ?? 'ninguna')
  const [sucursalElegida, setSucursalElegida] = useState(usuario?.sucursal_id ?? '')

  // Con una sola sucursal activa se asigna sola. Excepción: si el usuario
  // pertenece a otra (ya inactiva), se muestra para no cambiarla sin avisar.
  const { porDefecto } = sucursales
  const ocultarSucursal = porDefecto !== null && (!usuario?.sucursal_id || usuario.sucursal_id === porDefecto.id)
  const sucursalId = ocultarSucursal ? porDefecto.id : sucursalElegida
  const opcionesSucursal = sucursales.todas.filter((s) => s.activa || s.id === usuario?.sucursal_id)

  // Un encargado que ya existía conserva su rol hasta que se le cambie.
  const opcionesRol = usuario && !ROLES_ASIGNABLES.includes(usuario.rol) ? [...ROLES_ASIGNABLES, usuario.rol] : ROLES_ASIGNABLES

  const guardar = useMutation({
    mutationFn: async () => {
      if (rol === '') return
      const perfil = {
        nombre_completo: nombre.trim(),
        rol,
        estacion_principal: estacion,
        sucursal_id: sucursalId,
      }
      if (usuario) {
        const { error } = await supabase
          .from('perfiles_usuarios')
          // Salvaguarda: el admin actual no puede quitarse su propio rol.
          .update(soyYo ? { ...perfil, rol: usuario.rol } : perfil)
          .eq('id', usuario.id)
          .select('id')
          .single()
        if (error) throw new Error(mensajeError(error))
      } else {
        if (correosDeBaja.includes(correo.trim().toLowerCase())) {
          throw new Error('Ese correo es de un usuario dado de baja. Búscalo en “Mostrar dados de baja” y reactívalo')
        }
        const { error } = await supabase.functions.invoke('crear-usuario', {
          body: { ...perfil, email: correo.trim(), password: contrasena },
        })
        if (error) throw new Error(await mensajeErrorFuncion(error))
      }
    },
    onSuccess: async () => {
      toast.success(usuario ? 'Cambios guardados' : `Se creó la cuenta de ${nombre.trim()}`)
      onCerrar()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
        soyYo && queryClient.invalidateQueries({ queryKey: ['perfil'] }),
      ])
    },
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  const error = sucursales.isError
    ? 'No se pudieron cargar las sucursales. Cierra e inténtalo de nuevo'
    : (guardar.error?.message ?? null)

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{usuario ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
          <DialogDescription>
            {usuario
              ? 'Los cambios de rol se aplican de inmediato.'
              : 'Podrá entrar en cuanto le compartas su correo y contraseña.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={enviar} className="space-y-4">
          <Campo etiqueta="Nombre completo">
            {(a) => (
              <Input
                {...a}
                required
                pattern=".*\S.*"
                title="Escribe el nombre completo"
                autoComplete="off"
                className="h-11"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            )}
          </Campo>

          {!usuario && (
            <>
              <Campo etiqueta="Correo">
                {(a) => (
                  <Input
                    {...a}
                    type="email"
                    required
                    autoComplete="off"
                    autoCapitalize="none"
                    className="h-11"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Contraseña inicial" ayuda="Mínimo 8 caracteres. Se muestra para que puedas compartirla.">
                {(a) => (
                  <Input
                    {...a}
                    type="text"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="h-11 font-mono"
                    value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)}
                  />
                )}
              </Campo>
            </>
          )}

          <Campo etiqueta="Rol" ayuda={soyYo ? 'No puedes quitarte tu propio rol de administrador.' : undefined}>
            {(a) => (
              <NativeSelect
                {...a}
                required
                disabled={soyYo}
                className="h-11"
                value={rol}
                onChange={(e) => setRol(e.target.value as Rol)}
              >
                {!rol && <OpcionTitulo>Elige un rol</OpcionTitulo>}
                {opcionesRol.map((valor) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {ETIQUETA_ROL[valor]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>

          <Campo etiqueta="Estación principal">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={estacion}
                onChange={(e) => setEstacion(e.target.value as EstacionPrincipal)}
              >
                {Object.entries(ETIQUETA_ESTACION).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>

          {sucursales.data && !ocultarSucursal && (
            <Campo etiqueta="Sucursal">
              {(a) => (
                <NativeSelect
                  {...a}
                  required
                  className="h-11"
                  value={sucursalElegida}
                  onChange={(e) => setSucursalElegida(e.target.value)}
                >
                  {!sucursalElegida && <OpcionTitulo>Elige una sucursal</OpcionTitulo>}
                  {opcionesSucursal.map((s) => (
                    <NativeSelectOption key={s.id} value={s.id}>
                      {s.activa ? s.nombre : `${s.nombre} (inactiva)`}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
          )}

          <MensajeError mensaje={error} />

          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending || !sucursales.data}>
              {guardar.isPending ? 'Guardando…' : usuario ? 'Guardar cambios' : 'Crear usuario'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
