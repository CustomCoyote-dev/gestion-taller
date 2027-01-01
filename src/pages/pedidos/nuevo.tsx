import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { BarraCaptura } from '@/components/barra-captura'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { NombreCliente } from '@/components/nombre-cliente'
import { Button } from '@/components/ui/button'
import { ErroresDeCaptura } from '@/components/zona-error'
import { usePerfil } from '@/contexts/auth-context'
import { useDisenos } from '@/hooks/use-disenos'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { useSucursales } from '@/hooks/use-sucursales'
import { borrarBorrador, guardarBorrador, leerBorrador } from '@/lib/borrador-guardado'
import { faltasDeBorrador } from '@/lib/completo'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { anticipoFaltanteDe, borradorNuevo, puedeCobrar, totalesDe, validarPaso, type Borrador, type Problema } from '@/lib/pedidos'
import { pesos } from '@/lib/texto'
import { ejecutarPlan, prepararPedido, type PlanPedido } from '@/pages/pedidos/guardar-pedido'
import { IndicadorPasos } from '@/pages/pedidos/indicador-pasos'
import { PasoCliente } from '@/pages/pedidos/paso-cliente'
import { PasoProductos } from '@/pages/pedidos/paso-productos'
import { PasoResumen } from '@/pages/pedidos/paso-resumen'
import type { PerfilUsuario } from '@/types/database'

const PASOS = ['Cliente', 'Productos', 'Presupuesto y entrega']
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
  const [problema, setProblema] = useState<Problema | null>(null)
  const [descartando, setDescartando] = useState(false)
  // Existe desde que se intentó crear el pedido: ya solo se puede reintentar.
  const [plan, setPlan] = useState<PlanPedido | null>(null)
  const [aviso, setAviso] = useState<'cero' | 'fecha' | null>(null)
  const titulo = useRef<HTMLParagraphElement>(null)

  const capturando = b.cliente !== null
  const cobra = puedeCobrar(yo.rol)
  const { faltas, paraFecha } = faltasDeBorrador(b, disenos.data ?? [], cobra)
  // Si falta algo más que el archivo no se agenda: la fecha que se haya elegido antes no cuenta.
  const porGuardar = paraFecha.length > 0 ? { ...b, fechaCompromiso: '' } : b
  // Lo demás se recupera al volver.
  const sePierde = plan !== null || b.partidas.some((p) => p.foto !== null)
  useEffect(() => {
    if (!sePierde) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sePierde])

  const { total } = totalesDe(b)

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

  function irA(paso: number, cambios: Partial<Borrador> = {}) {
    setProblema(null)
    cambiar({ ...cambios, paso })
    window.scrollTo({ top: 0 })
    titulo.current?.focus()
  }

  function primerError(hasta: number) {
    for (let paso = 1; paso <= hasta; paso++) {
      const encontrado = validarPaso(paso, porGuardar, sucursales.activas.length <= 1)
      if (encontrado) return { paso, encontrado }
    }
    return null
  }

  /** Va al paso donde está; ahí, `ZonaError` marca el campo y mueve la pantalla hasta él. */
  function mostrar({ paso, encontrado }: { paso: number; encontrado: Problema }) {
    if (paso !== b.paso) irA(paso)
    setProblema(encontrado)
  }

  function siguiente() {
    const error = primerError(b.paso)
    if (error) mostrar(error)
    else irA(b.paso + 1)
  }

  /** `aceptado`: hasta qué aviso ya se contestó que sí. Primero el de $0 y luego el de la fecha. */
  function finalizar(aprobar: boolean, aceptado: 'cero' | 'fecha' | null = null) {
    const error = primerError(PASOS.length)
    if (error) return mostrar(error)
    setProblema(null)
    if (aprobar && !aceptado && cobra && total === 0) return setAviso('cero')
    if (aprobar && aceptado !== 'fecha' && faltas.length === 0 && !b.fechaCompromiso) return setAviso('fecha')
    guardar.mutate(aprobar)
  }

  if (!sucursales.data) {
    return sucursales.isError ? (
      <ListaError error={sucursales.error} reintentar={() => void sucursales.refetch()} />
    ) : (
      <ListaCargando />
    )
  }

  const anticipo = cobra ? anticipoFaltanteDe(b) : 0
  const bloqueado = guardar.isPending || plan !== null
  const props: PropsPaso = {
    b,
    cambiar: (cambios) => {
      setProblema(null)
      cambiar(cambios)
    },
  }

  /** A dónde va el pedido al confirmarlo, para que no sea sorpresa. */
  const destino =
    faltas.length > 0
      ? `Al confirmarlo queda en “Por completar”${porGuardar.fechaCompromiso ? ' con su fecha' : ''}. Falta: ${faltas.join(', ')}.`
      : b.fechaCompromiso
        ? 'Al confirmarlo pasa directo al taller.'
        : 'Al confirmarlo queda en “Por completar”. Falta: fecha de entrega.'

  return (
    <div className="space-y-4 lg:space-y-6">
      <div>
        <div className="flex min-h-11 items-center gap-1">
          <Button asChild variant="ghost" className="-ml-3 size-12 shrink-0">
            <Link to="/pedidos" aria-label="Volver a pedidos" title="Volver a pedidos">
              <ArrowLeft className="size-5" aria-hidden />
            </Link>
          </Button>
          <h1 className="min-w-0 flex-1 text-xl font-semibold lg:text-2xl">Nuevo pedido</h1>
          {capturando && !bloqueado && (
            <Button variant="ghost" className="-mr-2 h-11 px-3 text-muted-foreground" onClick={() => setDescartando(true)}>
              Descartar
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
          Recuperamos el pedido que estabas capturando. Si es otro, usa “Descartar” y levanta uno nuevo.
          {faltaFoto && ' La foto del producto no se guardó: vuelve a elegirla.'}
        </p>
      )}

      {b.paso === 2 && b.cliente && (
        <div className="flex items-center gap-2 rounded-xl bg-secondary py-1 pr-1 pl-4">
          <span className="shrink-0 text-sm text-muted-foreground">Cliente:</span>
          <div className="min-w-0 flex-1">
            <NombreCliente cliente={b.cliente} />
          </div>
          <Button variant="ghost" className="h-11 px-3 text-primary" disabled={bloqueado} onClick={() => irA(1)}>
            Cambiar
          </Button>
        </div>
      )}

      <ErroresDeCaptura problema={problema}>
        <fieldset disabled={bloqueado} className="min-w-0 space-y-4">
          {b.paso === 1 && <PasoCliente {...props} onElegido={(cambios) => irA(2, cambios)} />}
          {b.paso === 2 && <PasoProductos {...props} />}
          {b.paso === 3 && <PasoResumen {...props} />}
        </fieldset>
      </ErroresDeCaptura>

      <BarraCaptura>
        <MensajeError
          mensaje={
            problema?.campo === '' ? problema.motivo : guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null
          }
        />
        {plan && !guardar.isPending && guardar.isError ? (
          <>
            <p className="text-sm text-amber-900">
              El pedido no terminó de guardarse. Reintenta para completarlo: no se duplicará. Si sigue fallando, revisa lo
              que alcanzó a guardarse; quedó como cotización.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button asChild variant="outline" className="h-12 px-6 max-sm:flex-1">
                <Link to={`/pedidos/${plan.pedido.id}`} onClick={descartar}>
                  Revisar pedido
                </Link>
              </Button>
              <Button className="h-12 px-6 max-sm:flex-1" onClick={() => guardar.mutate(plan.aprobacion !== null)}>
                <RefreshCw aria-hidden />
                Reintentar
              </Button>
            </div>
          </>
        ) : (
          <>
            {b.paso === PASOS.length && cobra && (
              <p className="flex items-baseline justify-between gap-3 font-semibold" aria-live="polite">
                Total
                <span className="text-xl tabular-nums">{pesos(total)}</span>
              </p>
            )}
            <div className="flex gap-2">
              {b.paso > 1 && (
                <Button
                  variant="outline"
                  className="h-12 w-12 shrink-0 sm:w-auto sm:px-6"
                  aria-label="Atrás"
                  disabled={bloqueado}
                  onClick={() => irA(b.paso - 1)}
                >
                  <ArrowLeft aria-hidden />
                  <span className="max-sm:hidden">Atrás</span>
                </Button>
              )}
              {b.paso < PASOS.length ? (
                <Button className="h-12 flex-1 text-base sm:ml-auto sm:max-w-56" onClick={siguiente}>
                  Siguiente
                  <ArrowRight aria-hidden />
                </Button>
              ) : anticipo > 0 ? (
                // La base no deja confirmar sin el anticipo: aquí las dos opciones guardarían lo mismo.
                <Button className="h-12 flex-1 sm:ml-auto sm:max-w-72" disabled={bloqueado} onClick={() => finalizar(false)}>
                  {guardar.isPending ? 'Guardando…' : 'Guardar en espera de anticipo'}
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    // Sin `min-w-0`: a 360 px “cotización” se salía del botón.
                    className="h-12 flex-1 px-2 leading-tight whitespace-normal sm:ml-auto sm:flex-none sm:px-6"
                    disabled={bloqueado}
                    onClick={() => finalizar(false)}
                  >
                    {guardar.isPending && !guardar.variables ? 'Guardando…' : 'Solo cotización'}
                  </Button>
                  <Button className="h-12 min-w-0 flex-auto px-2 leading-tight whitespace-normal sm:flex-none sm:px-6" disabled={bloqueado} onClick={() => finalizar(true)}>
                    {guardar.isPending && guardar.variables ? 'Guardando…' : 'Confirmar pedido'}
                  </Button>
                </>
              )}
            </div>
            {b.paso === PASOS.length && (
              <p role="status" className="text-xs text-muted-foreground sm:text-right sm:text-sm">
                {anticipo > 0
                  ? `Faltan ${pesos(anticipo)} del anticipo. Queda en “Cotizaciones” hasta que registres el pago.`
                  : destino}
              </p>
            )}
          </>
        )}
      </BarraCaptura>

      <ConfirmarAccion
        abierto={aviso === 'cero'}
        titulo="Este pedido está en $0"
        descripcion="¿Seguro que quieres confirmarlo así?"
        textoConfirmar="Sí, confirmar en $0"
        textoVolver="Poner precio"
        destructiva={false}
        onConfirmar={() => finalizar(true, 'cero')}
        onCerrar={() => setAviso(null)}
      />
      <ConfirmarAccion
        abierto={aviso === 'fecha'}
        titulo="No elegiste la fecha de entrega"
        descripcion="Puedes guardarlo así: queda “Por completar” hasta que el taller fije la fecha, o la pongas tú."
        textoConfirmar="Guardar sin fecha"
        textoVolver="Elegir fecha"
        destructiva={false}
        onConfirmar={() => finalizar(true, 'fecha')}
        onCerrar={() => setAviso(null)}
      />
      <ConfirmarAccion
        abierto={descartando}
        titulo="¿Descartar este pedido?"
        descripcion="Se borrará todo lo que capturaste y volverás a la página de pedidos."
        textoConfirmar="Sí, descartar"
        textoVolver="Seguir capturando"
        onConfirmar={() => {
          descartar()
          void navigate('/pedidos', { replace: true })
        }}
        onCerrar={() => setDescartando(false)}
      />
    </div>
  )
}
