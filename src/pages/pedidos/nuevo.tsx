import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, ClipboardCheck, FileText, Hourglass, RefreshCw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { useDisenos } from '@/hooks/use-disenos'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { useSucursales } from '@/hooks/use-sucursales'
import { borrarBorrador, guardarBorrador, leerBorrador } from '@/lib/borrador-guardado'
import { faltasDeBorrador } from '@/lib/completo'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { anticipoFaltanteDe, borradorNuevo, puedeCobrar, validarPaso, type Borrador } from '@/lib/pedidos'
import { ejecutarPlan, prepararPedido, type PlanPedido } from '@/pages/pedidos/guardar-pedido'
import { IndicadorPasos } from '@/pages/pedidos/indicador-pasos'
import { PasoCliente } from '@/pages/pedidos/paso-cliente'
import { PasoProductos } from '@/pages/pedidos/paso-productos'
import { PasoResumen } from '@/pages/pedidos/paso-resumen'
import type { PerfilUsuario } from '@/types/database'

const PASOS = ['Cliente', 'Productos', 'Presupuesto']
const CLAVE = ['borrador-pedido']

export type PropsPaso = { b: Borrador; cambiar: (cambios: Partial<Borrador>) => void }

/**
 * El borrador vive en la memoria de la app, con sus fotos, y en este equipo sin ellas: ni cambiar
 * de sección ni cerrar la app lo pierde. Al cerrar sesión se borra de los dos lados.
 */
function useBorrador({ id: usuarioId, sucursal_id: sucursalId }: PerfilUsuario) {
  const queryClient = useQueryClient()
  const [inicial] = useState(() => {
    const enMemoria = queryClient.getQueryData<Borrador>(CLAVE)
    return enMemoria ? { borrador: enMemoria, faltaFoto: false } : leerBorrador(usuarioId)
  })
  const [b, setB] = useState(() => inicial?.borrador ?? borradorNuevo(sucursalId))
  const [recuperado, setRecuperado] = useState(inicial !== null)

  function cambiar(cambios: Partial<Borrador>) {
    const nuevo = { ...b, ...cambios }
    setB(nuevo)
    queryClient.setQueryDefaults(CLAVE, { gcTime: Infinity })
    queryClient.setQueryData(CLAVE, nuevo)
    guardarBorrador(usuarioId, nuevo)
  }
  /** El pedido ya existe: volver a capturar el mismo borrador lo duplicaría. */
  function olvidar() {
    queryClient.removeQueries({ queryKey: CLAVE })
    borrarBorrador()
  }
  function descartar() {
    olvidar()
    setB(borradorNuevo(sucursalId))
    setRecuperado(false)
  }
  return { b, cambiar, olvidar, descartar, recuperado, faltaFoto: inicial?.faltaFoto ?? false }
}

export default function PaginaNuevoPedido() {
  const yo = usePerfil()
  const navigate = useNavigate()
  const refrescar = useRefrescarPedido()
  const sucursales = useSucursales()
  const disenos = useDisenos()
  const { b, cambiar, olvidar, descartar, recuperado, faltaFoto } = useBorrador(yo)
  const [error, setError] = useState<string | null>(null)
  const [confirmarAbortar, setConfirmarAbortar] = useState(false)
  // Existe desde que se intentó crear el pedido: ya solo se puede reintentar.
  const [plan, setPlan] = useState<PlanPedido | null>(null)
  const [avisoFecha, setAvisoFecha] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)

  const capturando = b.cliente !== null
  const faltas = faltasDeBorrador(b, disenos.data ?? [], puedeCobrar(yo.rol))
  // Incompleto no se agenda: la fecha que se haya elegido antes no cuenta.
  const porGuardar = faltas.length > 0 ? { ...b, fechaCompromiso: '' } : b
  // Lo demás se recupera al volver.
  const sePierde = plan !== null || b.partidas.some((p) => p.foto !== null)
  useEffect(() => {
    if (!sePierde) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sePierde])

  const guardar = useMutation({
    // Sin conexión debe fallar y avisar, no quedarse esperando.
    networkMode: 'always',
    mutationFn: async (aprobar: boolean) => {
      let actual = plan
      if (!actual) {
        if (!b.cliente) throw new ErrorUsuario('Elige un cliente para continuar')
        if (!disenos.data) throw new ErrorUsuario('Todavía no carga la bóveda de diseños. Inténtalo de nuevo')
        actual = await prepararPedido(
          { ...porGuardar, cliente: b.cliente },
          { yo, disenos: disenos.data, sucursalUnicaId: sucursales.porDefecto?.id ?? null, aprobar },
        )
      }
      const enCurso = actual
      return ejecutarPlan(enCurso, (confirmado) => {
        setPlan(enCurso)
        if (confirmado) olvidar()
      })
    },
    onSuccess: ({ id, folio }) => {
      toast.success(`Se guardó el pedido ${folio}`)
      descartar()
      void refrescar(id)
      void navigate(`/pedidos/${id}`, { replace: true })
    },
  })

  function irA(paso: number) {
    setError(null)
    cambiar({ paso })
    window.scrollTo({ top: 0 })
    titulo.current?.focus()
  }

  function primerError(hasta: number) {
    for (let paso = 1; paso <= hasta; paso++) {
      const motivo = validarPaso(paso, porGuardar, sucursales.activas.length <= 1)
      if (motivo) return { paso, motivo }
    }
    return null
  }

  function siguiente() {
    const problema = primerError(b.paso)
    if (!problema) return irA(b.paso + 1)
    if (problema.paso !== b.paso) irA(problema.paso)
    setError(problema.motivo)
  }

  function finalizar(aprobar: boolean, sinFecha = false) {
    const problema = primerError(PASOS.length)
    if (problema) {
      if (problema.paso !== b.paso) irA(problema.paso)
      setError(problema.motivo)
      return
    }
    setError(null)
    if (aprobar && faltas.length === 0 && !b.fechaCompromiso && !sinFecha) {
      setAvisoFecha(true)
      return
    }
    guardar.mutate(aprobar)
  }

  if (!sucursales.data) {
    return sucursales.isError ? (
      <ListaError error={sucursales.error} reintentar={() => void sucursales.refetch()} />
    ) : (
      <ListaCargando />
    )
  }

  const enEspera = puedeCobrar(yo.rol) && anticipoFaltanteDe(b) > 0
  const bloqueado = guardar.isPending || plan !== null
  const props: PropsPaso = {
    b,
    cambiar: (cambios) => {
      setError(null)
      cambiar(cambios)
    },
  }

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-1">
          <h1 className="text-xl font-semibold lg:text-2xl">Nuevo pedido</h1>
          {capturando && !bloqueado && (
            <Button
              variant="destructive"
              className="h-11 gap-1 has-[>svg]:px-1.5 sm:has-[>svg]:px-3"
              onClick={() => setConfirmarAbortar(true)}
            >
              <X aria-hidden />
              Abortar pedido
            </Button>
          )}
        </div>
        <p ref={titulo} tabIndex={-1} className="sr-only" aria-live="polite">
          Paso {b.paso} de {PASOS.length}: {PASOS[b.paso - 1]}
        </p>
      </div>

      <IndicadorPasos pasos={PASOS} actual={b.paso} bloqueado={bloqueado} onIr={irA} />

      {recuperado && !bloqueado && (
        <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          Recuperamos el pedido que estabas capturando. Si es otro, usa “Abortar pedido” y levanta uno nuevo.
          {faltaFoto && ' La foto del producto no se guardó: vuelve a elegirla.'}
        </p>
      )}

      <fieldset disabled={bloqueado} className="min-w-0 space-y-4">
        {b.paso === 1 && <PasoCliente {...props} />}
        {b.paso === 2 && <PasoProductos {...props} />}
        {b.paso === 3 && <PasoResumen {...props} />}
      </fieldset>

      <MensajeError mensaje={error ?? (guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null)} />

      {plan && !guardar.isPending && guardar.isError ? (
        <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p>
            El pedido no terminó de guardarse. Reintenta para completarlo: no se duplicará. Si sigue fallando, revisa lo
            que alcanzó a guardarse; quedó como cotización.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button className="h-12 px-6" onClick={() => guardar.mutate(plan.aprobacion !== null)}>
              <RefreshCw aria-hidden />
              Reintentar
            </Button>
            <Button asChild variant="outline" className="h-12 px-6">
              <Link to={`/pedidos/${plan.pedido.id}`} onClick={descartar}>
                Revisar pedido
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-between gap-3 border-t pt-4">
          {b.paso > 1 ? (
            <Button variant="outline" className="h-12 px-6" disabled={bloqueado} onClick={() => irA(b.paso - 1)}>
              <ArrowLeft aria-hidden />
              Atrás
            </Button>
          ) : (
            <Button asChild variant="outline" className="h-12 px-6">
              <Link to="/pedidos">Volver a pedidos</Link>
            </Button>
          )}
          {b.paso < PASOS.length ? (
            <Button className="h-12 px-6 max-sm:flex-1" onClick={siguiente}>
              Siguiente
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <div className="flex flex-wrap gap-3">
              {enEspera ? (
                <Button className="h-12 px-6" disabled={bloqueado} onClick={() => finalizar(false)}>
                  <Hourglass aria-hidden />
                  {guardar.isPending ? 'Guardando…' : 'Guardar en espera de anticipo'}
                </Button>
              ) : (
                <>
                  <Button variant="outline" className="h-12 px-6" disabled={bloqueado} onClick={() => finalizar(false)}>
                    <FileText aria-hidden />
                    {guardar.isPending && !guardar.variables ? 'Guardando…' : 'Guardar como cotización'}
                  </Button>
                  <Button className="h-12 px-6" disabled={bloqueado} onClick={() => finalizar(true)}>
                    <ClipboardCheck aria-hidden />
                    {guardar.isPending && guardar.variables
                      ? 'Guardando…'
                      : faltas.length > 0
                        ? 'Aprobar, por completar'
                        : 'Aprobar y pasar al taller'}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmarAccion
        abierto={avisoFecha}
        titulo="No elegiste la fecha de entrega"
        descripcion="Puedes guardarlo así: queda “Por completar” y el taller no lo ve hasta que le pongas la fecha."
        textoConfirmar="Guardar sin fecha"
        textoVolver="Elegir fecha"
        destructiva={false}
        onConfirmar={() => finalizar(true, true)}
        onCerrar={() => setAvisoFecha(false)}
      />
      <ConfirmarAccion
        abierto={confirmarAbortar}
        titulo="¿Seguro que quieres abortar el pedido?"
        descripcion="Se borrará todo lo que capturaste y volverás a la página de pedidos."
        textoConfirmar="Sí, abortar"
        textoVolver="Seguir capturando"
        onConfirmar={() => {
          descartar()
          void navigate('/pedidos', { replace: true })
        }}
        onCerrar={() => setConfirmarAbortar(false)}
      />
    </div>
  )
}
