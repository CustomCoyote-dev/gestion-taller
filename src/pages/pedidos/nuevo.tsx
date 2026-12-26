import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, ClipboardCheck, FileText, Hourglass, RefreshCw, RotateCcw } from 'lucide-react'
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
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { anticipoFaltanteDe, borradorNuevo, puedeCobrar, validarPaso, type Borrador } from '@/lib/pedidos'
import { cn } from '@/lib/utils'
import { ejecutarPlan, prepararPedido, type PlanPedido } from '@/pages/pedidos/guardar-pedido'
import { PasoArte } from '@/pages/pedidos/paso-arte'
import { PasoCliente } from '@/pages/pedidos/paso-cliente'
import { PasoProductos } from '@/pages/pedidos/paso-productos'
import { PasoResumen } from '@/pages/pedidos/paso-resumen'

const PASOS = ['Cliente', 'Productos', 'Diseño y ubicaciones', 'Resumen y entrega']
const CLAVE = ['borrador-pedido']

export type PropsPaso = { b: Borrador; cambiar: (cambios: Partial<Borrador>) => void }

/**
 * El borrador vive en la memoria de la app: tocar otra sección del menú no lo
 * pierde, y al cerrar sesión se borra con el resto de los datos.
 */
function useBorrador(sucursalId: string | null) {
  const queryClient = useQueryClient()
  const [b, setB] = useState(() => queryClient.getQueryData<Borrador>(CLAVE) ?? borradorNuevo(sucursalId))
  const [recuperado, setRecuperado] = useState(() => queryClient.getQueryData(CLAVE) !== undefined)

  function cambiar(cambios: Partial<Borrador>) {
    const nuevo = { ...b, ...cambios }
    setB(nuevo)
    queryClient.setQueryDefaults(CLAVE, { gcTime: Infinity })
    queryClient.setQueryData(CLAVE, nuevo)
  }
  function descartar() {
    queryClient.removeQueries({ queryKey: CLAVE })
    setB(borradorNuevo(sucursalId))
    setRecuperado(false)
  }
  return { b, cambiar, descartar, recuperado }
}

export default function PaginaNuevoPedido() {
  const yo = usePerfil()
  const navigate = useNavigate()
  const refrescar = useRefrescarPedido()
  const sucursales = useSucursales()
  const disenos = useDisenos()
  const { b, cambiar, descartar, recuperado } = useBorrador(yo.sucursal_id)
  const [error, setError] = useState<string | null>(null)
  const [confirmarDescartar, setConfirmarDescartar] = useState(false)
  // Existe desde que se intentó crear el pedido: ya solo se puede reintentar.
  const [plan, setPlan] = useState<PlanPedido | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)

  const capturando = b.cliente !== null
  useEffect(() => {
    if (!capturando) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [capturando])

  const guardar = useMutation({
    // Sin conexión debe fallar y avisar, no quedarse esperando.
    networkMode: 'always',
    mutationFn: async (aprobar: boolean) => {
      let actual = plan
      if (!actual) {
        if (!b.cliente) throw new ErrorUsuario('Elige un cliente para continuar')
        if (!disenos.data) throw new ErrorUsuario('Todavía no carga la bóveda de diseños. Inténtalo de nuevo')
        actual = await prepararPedido(
          { ...b, cliente: b.cliente },
          { yo, disenos: disenos.data, sucursalUnicaId: sucursales.porDefecto?.id ?? null, aprobar },
        )
      }
      const enCurso = actual
      return ejecutarPlan(enCurso, () => setPlan(enCurso))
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
      const motivo = validarPaso(paso, b, sucursales.activas.length <= 1)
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

  function finalizar(aprobar: boolean) {
    const problema = primerError(4)
    if (problema) {
      if (problema.paso !== b.paso) irA(problema.paso)
      setError(problema.motivo)
      return
    }
    if (aprobar && !b.fechaCompromiso) {
      setError('Elige la fecha de entrega para enviar a preparación')
      return
    }
    setError(null)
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
              variant="outline"
              className="h-11 gap-1 bg-card has-[>svg]:px-1.5 sm:has-[>svg]:px-3"
              onClick={() => setConfirmarDescartar(true)}
            >
              <RotateCcw aria-hidden />
              Empezar de nuevo
            </Button>
          )}
        </div>
        <p ref={titulo} tabIndex={-1} className="text-muted-foreground outline-none" aria-live="polite">
          Paso {b.paso} de 4: {PASOS[b.paso - 1]}
        </p>
      </div>

      <ol className="grid grid-cols-4 gap-2" aria-label="Pasos">
        {PASOS.map((nombre, i) => {
          const numero = i + 1
          return (
            <li key={nombre}>
              <button
                type="button"
                // Solo hacia atrás: avanzar valida cada paso.
                disabled={numero >= b.paso || bloqueado}
                aria-current={numero === b.paso ? 'step' : undefined}
                onClick={() => irA(numero)}
                className={cn(
                  'min-h-11 w-full rounded-t-sm border-t-4 pt-2 text-left text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  numero <= b.paso ? 'border-primary' : 'border-slate-300 text-muted-foreground',
                )}
              >
                {numero}
                <span className="sr-only sm:not-sr-only">. {nombre}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {recuperado && !bloqueado && (
        <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          Recuperamos el pedido que estabas capturando. Si es otro, usa “Empezar de nuevo”.
        </p>
      )}

      <fieldset disabled={bloqueado} className="min-w-0 space-y-4">
        {b.paso === 1 && <PasoCliente {...props} />}
        {b.paso === 2 && <PasoProductos {...props} />}
        {b.paso === 3 && <PasoArte {...props} />}
        {b.paso === 4 && <PasoResumen {...props} />}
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
          {b.paso < 4 ? (
            <Button className="h-12 px-6" onClick={siguiente}>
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
                    {guardar.isPending && guardar.variables ? 'Guardando…' : 'Guardar y enviar a preparación'}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmarAccion
        abierto={confirmarDescartar}
        titulo="¿Empezar de nuevo?"
        descripcion="Se borrará todo lo que capturaste en este pedido."
        textoConfirmar="Borrar y empezar"
        onConfirmar={() => {
          descartar()
          setError(null)
          guardar.reset()
        }}
        onCerrar={() => setConfirmarDescartar(false)}
      />
    </div>
  )
}
