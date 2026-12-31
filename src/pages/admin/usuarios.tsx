import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Pencil, SearchX, UserPlus, UserRoundCheck, UserRoundX, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { BarraFiltros, opcionesDe, type Filtro } from '@/components/barra-filtros'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePerfil } from '@/contexts/auth-context'
import { useSucursales } from '@/hooks/use-sucursales'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_ESTACION, ETIQUETA_ROL, ROLES_ASIGNABLES } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { sinAcentos } from '@/lib/texto'
import { FormularioAcceso } from '@/pages/admin/formulario-acceso'
import { FormularioUsuario } from '@/pages/admin/formulario-usuario'
import type { PerfilUsuario } from '@/types/database'

const FILTROS: Filtro<'rol'>[] = [
  { clave: 'rol', etiqueta: 'Rol', opciones: opcionesDe(Object.fromEntries(ROLES_ASIGNABLES.map((r) => [r, ETIQUETA_ROL[r]]))) },
]
const SIN_FILTROS = { rol: '' }

/** Solo los activos. Dar de baja no borra la cuenta: su nombre sigue en pedidos e historial. */
export default function PaginaUsuarios() {
  const yo = usePerfil()
  const queryClient = useQueryClient()
  const sucursales = useSucursales()
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [formulario, setFormulario] = useState<'nuevo' | PerfilUsuario | null>(null)
  const [acceso, setAcceso] = useState<PerfilUsuario | null>(null)
  const [porDarDeBaja, setPorDarDeBaja] = useState<PerfilUsuario | null>(null)
  const [verBajas, setVerBajas] = useState(false)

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
      toast.success(activo ? `${usuario.nombre_completo} ya puede entrar de nuevo` : `Se dio de baja a ${usuario.nombre_completo}`)
      return queryClient.invalidateQueries({ queryKey: ['usuarios'] })
    },
    onError: (error) => toast.error(mensajeError(error)),
  })

  const estaGuardando = (u: PerfilUsuario) => cambiarActivo.isPending && cambiarActivo.variables.usuario.id === u.id
  const nombreSucursal = new Map(sucursales.todas.map((s) => [s.id, s.nombre]))
  const variasSucursales = sucursales.activas.length > 1
  const buscado = sinAcentos(busqueda.trim())
  const encontrados = (usuarios.data ?? []).filter(
    (u) =>
      sinAcentos(`${u.nombre_completo} ${correos.data?.[u.id] ?? ''}`).includes(buscado) &&
      (filtros.rol === '' || u.rol === filtros.rol || (filtros.rol === 'operario' && u.rol === 'encargado_taller')),
  )
  const visibles = encontrados.filter((u) => u.activo)
  const bajas = encontrados.filter((u) => !u.activo)
  const totalBajas = (usuarios.data ?? []).filter((u) => !u.activo).length

  const botonNuevo = (
    <Button className="h-11" onClick={() => setFormulario('nuevo')}>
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
              setFiltros(SIN_FILTROS)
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
          const guardando = estaGuardando(u)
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
                    Acceso
                  </Button>
                  {!soyYo && (
                    <Button
                      variant="outline"
                      className="h-11 text-destructive"
                      disabled={guardando}
                      onClick={() => setPorDarDeBaja(u)}
                    >
                      <UserRoundX aria-hidden />
                      Dar de baja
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
    <div className="space-y-3">
      <EncabezadoPagina titulo="Usuarios" accion={botonNuevo} />
      <BarraFiltros
        textoBusqueda="Nombre o correo"
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        filtros={FILTROS}
        valores={filtros}
        onCambiar={setFiltros}
      />
      {lista}

      {totalBajas > 0 && (
        <section aria-label="Usuarios dados de baja" className="space-y-3 pt-2">
          <Button
            variant="ghost"
            className="h-11 text-muted-foreground"
            aria-expanded={verBajas}
            onClick={() => setVerBajas(!verBajas)}
          >
            {verBajas ? 'Ocultar dados de baja' : `Mostrar dados de baja (${totalBajas})`}
          </Button>
          {verBajas && bajas.length === 0 && (
            <p className="px-4 text-sm text-muted-foreground">Ninguno coincide con la búsqueda o los filtros.</p>
          )}
          {verBajas && bajas.length > 0 && (
            <ul className="divide-y rounded-xl border bg-card">
              {bajas.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{u.nombre_completo}</p>
                    <p className="text-sm break-all text-muted-foreground">
                      {[ETIQUETA_ROL[u.rol], correos.data?.[u.id]].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={estaGuardando(u)}
                    onClick={() => cambiarActivo.mutate({ usuario: u, activo: true })}
                  >
                    <UserRoundCheck aria-hidden />
                    Reactivar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {formulario && (
        <FormularioUsuario
          usuario={formulario === 'nuevo' ? null : formulario}
          correosDeBaja={(usuarios.data ?? []).flatMap((u) => (u.activo ? [] : (correos.data?.[u.id] ?? [])))}
          onCerrar={() => setFormulario(null)}
        />
      )}
      {acceso && (
        <FormularioAcceso usuario={acceso} correo={correos.data?.[acceso.id] ?? ''} onCerrar={() => setAcceso(null)} />
      )}
      <ConfirmarAccion
        abierto={porDarDeBaja !== null}
        titulo={`¿Dar de baja a ${porDarDeBaja?.nombre_completo ?? ''}?`}
        descripcion="Ya no podrá usar la app y saldrá de esta lista. Su nombre se conserva en los pedidos y el historial, y puedes reactivar su cuenta después."
        textoConfirmar="Dar de baja"
        textoVolver="Cancelar"
        onCerrar={() => setPorDarDeBaja(null)}
        onConfirmar={() => porDarDeBaja && cambiarActivo.mutate({ usuario: porDarDeBaja, activo: false })}
      />
    </div>
  )
}
