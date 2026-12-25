import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Pencil, Power, SearchX, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmarDesactivar } from '@/components/confirmar-desactivar'
import { EstadoActivo } from '@/components/estado-activo'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { useSucursales } from '@/hooks/use-sucursales'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_ESTACION, ETIQUETA_ROL } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { sinAcentos } from '@/lib/texto'
import { FormularioAcceso } from '@/pages/admin/formulario-acceso'
import { FormularioUsuario } from '@/pages/admin/formulario-usuario'
import type { PerfilUsuario, Rol } from '@/types/database'

export default function PaginaUsuarios() {
  const yo = usePerfil()
  const queryClient = useQueryClient()
  const sucursales = useSucursales()
  const [busqueda, setBusqueda] = useState('')
  const [rol, setRol] = useState<Rol | ''>('')
  const [estado, setEstado] = useState<'' | 'activo' | 'inactivo'>('')
  const [formulario, setFormulario] = useState<'nuevo' | PerfilUsuario | null>(null)
  const [acceso, setAcceso] = useState<PerfilUsuario | null>(null)
  const [porDesactivar, setPorDesactivar] = useState<PerfilUsuario | null>(null)

  const usuarios = useQuery({
    queryKey: ['usuarios'],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from('perfiles_usuarios')
        .select('*')
        .order('nombre_completo')
        .abortSignal(signal)
      if (error) throw error
      return data
    },
  })

  const correos = useQuery({
    queryKey: ['usuarios', 'correos'],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.rpc('correos_usuarios').abortSignal(signal)
      if (error) throw error
      return Object.fromEntries(data.map((c) => [c.id, c.correo]))
    },
  })

  const cambiarActivo = useMutation({
    mutationFn: async ({ usuario, activo }: { usuario: PerfilUsuario; activo: boolean }) => {
      const { error } = await supabase
        .from('perfiles_usuarios')
        .update({ activo })
        .eq('id', usuario.id)
        .select('id')
        .single()
      if (error) throw error
    },
    onSuccess: (_, { usuario, activo }) => {
      toast.success(`${usuario.nombre_completo} quedó ${activo ? 'activo' : 'inactivo'}`)
      return queryClient.invalidateQueries({ queryKey: ['usuarios'] })
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const nombreSucursal = new Map(sucursales.todas.map((s) => [s.id, s.nombre]))
  const variasSucursales = sucursales.activas.length > 1
  const buscado = sinAcentos(busqueda.trim())
  const visibles = (usuarios.data ?? []).filter(
    (u) =>
      sinAcentos(`${u.nombre_completo} ${correos.data?.[u.id] ?? ''}`).includes(buscado) &&
      (rol === '' || u.rol === rol) &&
      (estado === '' || u.activo === (estado === 'activo')),
  )

  const botonNuevo = (
    <Button className="h-12 px-6" onClick={() => setFormulario('nuevo')}>
      <UserPlus aria-hidden />
      Nuevo usuario
    </Button>
  )

  let lista
  if (usuarios.data === undefined) {
    lista = usuarios.isError ? (
      <ListaError error={usuarios.error} reintentar={() => void usuarios.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (usuarios.data.length === 0) {
    lista = (
      <PantallaMensaje icono={Users} titulo="Todavía no hay usuarios" acciones={botonNuevo}>
        Crea la primera cuenta para tu equipo.
      </PantallaMensaje>
    )
  } else if (visibles.length === 0) {
    lista = (
      <PantallaMensaje
        icono={SearchX}
        titulo="Ningún usuario coincide"
        acciones={
          <Button
            variant="outline"
            className="h-12 px-6"
            onClick={() => {
              setBusqueda('')
              setRol('')
              setEstado('')
            }}
          >
            Quitar filtros
          </Button>
        }
      >
        Cambia la búsqueda o los filtros.
      </PantallaMensaje>
    )
  } else {
    lista = (
      <ul className="space-y-3">
        {visibles.map((u) => {
          const soyYo = u.id === yo.id
          const guardando = cambiarActivo.isPending && cambiarActivo.variables.usuario.id === u.id
          return (
            <li key={u.id}>
              <Card className="flex-row flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 space-y-2">
                  <p className="font-medium break-words">
                    {u.nombre_completo}
                    {soyYo && <span className="font-normal text-muted-foreground"> (tú)</span>}
                  </p>
                  <p className="text-sm break-all">
                    {correos.data?.[u.id] ?? (correos.isPending ? 'Cargando correo…' : 'Correo no disponible')}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant="secondary">{ETIQUETA_ROL[u.rol]}</Badge>
                    <EstadoActivo activo={u.activo} textos={['Activo', 'Inactivo']} />
                    {u.estacion_principal !== 'ninguna' && <span>Estación: {ETIQUETA_ESTACION[u.estacion_principal]}</span>}
                    {variasSucursales && (
                      <span>Sucursal: {(u.sucursal_id && nombreSucursal.get(u.sucursal_id)) || 'Sin asignar'}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="h-11" onClick={() => setFormulario(u)}>
                    <Pencil aria-hidden />
                    Editar
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={correos.data?.[u.id] === undefined}
                    onClick={() => setAcceso(u)}
                  >
                    <KeyRound aria-hidden />
                    Correo y contraseña
                  </Button>
                  {!soyYo && (
                    <Button
                      variant="outline"
                      className="h-11"
                      disabled={guardando}
                      onClick={() => (u.activo ? setPorDesactivar(u) : cambiarActivo.mutate({ usuario: u, activo: true }))}
                    >
                      <Power aria-hidden />
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Usuarios" descripcion="Cuentas del personal y sus permisos." accion={botonNuevo} />

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <Input
          type="search"
          aria-label="Buscar por nombre o correo"
          placeholder="Buscar por nombre o correo"
          className="h-11"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <NativeSelect
          aria-label="Filtrar por rol"
          className="h-11"
          value={rol}
          onChange={(e) => setRol(e.target.value as Rol | '')}
        >
          <NativeSelectOption value="">Todos los roles</NativeSelectOption>
          {Object.entries(ETIQUETA_ROL).map(([valor, texto]) => (
            <NativeSelectOption key={valor} value={valor}>
              {texto}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por estado"
          className="h-11"
          value={estado}
          onChange={(e) => setEstado(e.target.value as typeof estado)}
        >
          <NativeSelectOption value="">Activos e inactivos</NativeSelectOption>
          <NativeSelectOption value="activo">Solo activos</NativeSelectOption>
          <NativeSelectOption value="inactivo">Solo inactivos</NativeSelectOption>
        </NativeSelect>
      </div>

      {lista}

      {formulario && (
        <FormularioUsuario
          usuario={formulario === 'nuevo' ? null : formulario}
          onCerrar={() => setFormulario(null)}
        />
      )}
      {acceso && (
        <FormularioAcceso usuario={acceso} correo={correos.data?.[acceso.id] ?? ''} onCerrar={() => setAcceso(null)} />
      )}
      <ConfirmarDesactivar
        nombre={porDesactivar?.nombre_completo ?? null}
        descripcion="Dejará de ver cualquier información del sistema de inmediato. Su historial se conserva y puedes activarlo de nuevo cuando quieras."
        onCerrar={() => setPorDesactivar(null)}
        onConfirmar={() => porDesactivar && cambiarActivo.mutate({ usuario: porDesactivar, activo: false })}
      />
    </div>
  )
}
