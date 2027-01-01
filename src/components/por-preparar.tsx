import { useMutation } from '@tanstack/react-query'
import { CalendarPlus, ListChecks, Store, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { CampoFechaCarga } from '@/components/campo-fecha-carga'
import { FechaCompromiso, InsigniaUrgente } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDisenoParaSubir } from '@/hooks/use-disenos'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { usePorPreparar, type PedidoPorPreparar } from '@/hooks/use-taller'
import { nombreDia } from '@/lib/agenda'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { FALTA_ARCHIVO } from '@/lib/etiquetas'
import { fechaCompromisoIso, hoy, textoProducto } from '@/lib/pedidos'
import { PRUEBA } from '@/lib/ponchado'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { AccionesPrueba } from '@/pages/boveda/acciones-prueba'
import { FormularioVersion } from '@/pages/boveda/formulario-version'
import type { Servicio } from '@/types/database'

/** Para que no empujen el tablero. */
const A_LA_VISTA = 3

type Diseno = PedidoPorPreparar['disenos'][number]

const FALTA_TIENDA: Record<PedidoPorPreparar['faltas_tienda'][number], string> = {
  anticipo: 'falta el anticipo',
  productos: 'faltan productos',
  diseno: 'falta elegir un diseño',
  piezas: 'faltan piezas',
  nombres: 'falta la lista de nombres',
}

/** El servicio de sus diseños, si todos los productos llevan el mismo. */
function servicioDe(p: PedidoPorPreparar): Servicio | null {
  const servicios = new Set(p.productos.map((x) => x.servicio))
  return servicios.size === 1 ? p.productos[0].servicio : null
}

const esperaFecha = (p: PedidoPorPreparar) => p.fecha_compromiso === null && p.faltas_tienda.length === 0
const esperaArchivo = (p: PedidoPorPreparar) => p.disenos.some((d) => d.fase !== 'listo')

/**
 * Lo que Taller adelanta de los pedidos que todavía no se pueden empezar: ponchado, prueba y fecha.
 * Los avisos de la campana llegan aquí: `?preparar=` señala un pedido y `?fecha=` abre su fecha.
 */
export function PorPreparar({ visible = true }: { /** `false`: solo atiende `?fecha=`. */ visible?: boolean }) {
  const [parametros, setParametros] = useSearchParams()
  const fechaId = parametros.get('fecha')
  const avisado = visible ? parametros.get('preparar') : null
  const consulta = usePorPreparar(visible || fechaId !== null)
  const [todos, setTodos] = useState(false)
  const [senalado, setSenalado] = useState<string | null>(null)
  // Fuera de la tarjeta: si la lista se actualiza, no se pierde lo que se está subiendo.
  const [subiendo, setSubiendo] = useState<Diseno | null>(null)
  const pedidos = consulta.data ?? []
  const pendientes = avisado !== null && consulta.isFetching && !pedidos.some((p) => p.id === avisado)

  function poner(clave: 'fecha' | 'preparar', id: string | null) {
    const p = new URLSearchParams(parametros)
    if (id) p.set(clave, id)
    else p.delete(clave)
    setParametros(p, { replace: true, preventScrollReset: true })
  }

  useEffect(() => {
    if (!avisado || pendientes || !consulta.data) return
    if (pedidos.some((p) => p.id === avisado)) {
      setTodos(true)
      setSenalado(avisado)
    } else {
      toast.info('Ese pedido ya no está por preparar')
    }
    // Atendido: al volver a esta pantalla no se repite.
    poner('preparar', null)
  }, [avisado, pendientes, consulta.data])

  const elegido = pedidos.find((p) => p.id === fechaId && esperaFecha(p))
  return (
    <>
      {visible && consulta.isError && !consulta.data && (
        <ListaError error={consulta.error} reintentar={() => void consulta.refetch()} />
      )}
      {visible && pedidos.length > 0 && (
        <section aria-label="Por preparar" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ListChecks className="size-5 shrink-0" aria-hidden />
            Por preparar ({pedidos.length})
          </h2>
          <p className="text-sm">Todavía no se pueden empezar. Adelanta su ponchado y su fecha.</p>
          <ul className="grid items-start gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(todos ? pedidos : pedidos.slice(0, A_LA_VISTA)).map((p) => (
              <Tarjeta
                key={p.id}
                pedido={p}
                senalado={p.id === senalado}
                onSubir={setSubiendo}
                onFecha={() => poner('fecha', p.id)}
              />
            ))}
          </ul>
          {!todos && pedidos.length > A_LA_VISTA && (
            <Button variant="outline" className="h-11 w-full bg-card" onClick={() => setTodos(true)}>
              Ver los {pedidos.length}
            </Button>
          )}
        </section>
      )}
      {subiendo && <DialogoSubir diseno={subiendo} onCerrar={() => setSubiendo(null)} />}
      {fechaId !== null &&
        (elegido ? (
          <DialogoFecha key={elegido.id} pedido={elegido} onCerrar={() => poner('fecha', null)} />
        ) : (
          <Dialog open onOpenChange={() => poner('fecha', null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Fecha de entrega</DialogTitle>
                <DialogDescription>
                  {consulta.isFetching ? 'Buscando el pedido…' : 'Este pedido ya no está esperando fecha.'}
                </DialogDescription>
              </DialogHeader>
              {consulta.isFetching ? (
                <ListaCargando />
              ) : (
                consulta.isError && <ListaError error={consulta.error} reintentar={() => void consulta.refetch()} />
              )}
            </DialogContent>
          </Dialog>
        ))}
    </>
  )
}

function Tarjeta({
  pedido: p,
  senalado,
  onSubir,
  onFecha,
}: {
  pedido: PedidoPorPreparar
  /** Se llegó desde su aviso. */
  senalado: boolean
  onSubir: (diseno: Diseno) => void
  onFecha: () => void
}) {
  const tarjeta = useRef<HTMLLIElement>(null)
  const servicio = servicioDe(p)
  useEffect(() => {
    if (!senalado) return
    tarjeta.current?.scrollIntoView({ block: 'center' })
    tarjeta.current?.focus({ preventScroll: true })
  }, [senalado])

  return (
    <li
      ref={tarjeta}
      tabIndex={-1}
      aria-label={p.folio}
      className={cn('min-w-0 space-y-3 rounded-lg border bg-card p-3 outline-none', senalado && 'border-primary ring-2 ring-primary')}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold">{p.folio}</h3>
          <InsigniaUrgente pedido={p} />
          {p.fecha_compromiso && <FechaCompromiso corta iso={p.fecha_compromiso} />}
        </div>
        <Productos pedido={p} />
      </div>
      {p.disenos.length > 0 ? (
        <ul className="space-y-3">
          {p.disenos.map((d) => (
            <li key={d.id} className="space-y-2 border-t pt-3">
              <Link
                to={`/boveda?diseno=${d.id}`}
                aria-label={`Ver ${d.nombre} en la Bóveda`}
                className="flex min-w-0 items-center gap-3 rounded-md outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <Miniatura ruta={d.imagen} alt="" className="size-16 shrink-0" />
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold break-words">{d.nombre}</span>
                  <span className={cn('block', d.fase === 'listo' ? 'text-emerald-800' : 'font-medium text-amber-900')}>
                    {textoFase(d, servicio)}
                  </span>
                </span>
              </Link>
              {d.fase !== 'listo' && (
                <div className="flex flex-wrap items-center gap-2">
                  <AccionesPrueba nombre={d.nombre} servicio={servicio} versionId={d.version_vigente_id} fase={d.fase} />
                  {d.fase === 'sin_archivo' ? (
                    <Button className="h-11" aria-label={`${textoSubir(servicio)}: ${d.nombre}`} onClick={() => onSubir(d)}>
                      <Upload aria-hidden />
                      {textoSubir(servicio)}
                    </Button>
                  ) : (
                    <Button variant="ghost" className="h-11" aria-label={`Subir corrección de ${d.nombre}`} onClick={() => onSubir(d)}>
                      <Upload aria-hidden />
                      Subir corrección
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !esperaFecha(p) && <p className="text-sm font-medium text-amber-900">Falta el archivo del diseño. Revísalo con tienda.</p>
      )}
      {p.faltas_tienda.length > 0 && (
        <p className="flex items-start gap-2 rounded-md bg-secondary p-2 text-sm font-medium text-secondary-foreground">
          <Store className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">Tienda: {p.faltas_tienda.map((f) => FALTA_TIENDA[f]).join(', ')}</span>
        </p>
      )}
      {p.fecha_compromiso === null && (
        <Button
          variant={esperaArchivo(p) ? 'outline' : 'default'}
          className="h-11 w-full"
          aria-label={`Fijar fecha de ${p.folio}`}
          disabled={!esperaFecha(p)}
          onClick={onFecha}
        >
          <CalendarPlus aria-hidden />
          Fijar fecha
        </Button>
      )}
    </li>
  )
}

function textoFase({ fase }: Diseno, servicio: Servicio | null): string {
  if (fase === 'sin_archivo') return servicio ? FALTA_ARCHIVO[servicio] : 'Falta archivo de producción'
  if (fase === 'por_probar') return servicio ? PRUEBA[servicio].falta : 'Falta hacer la prueba'
  return fase === 'esperando_cliente' ? 'Falta que el cliente apruebe la prueba' : 'Listo'
}

const textoSubir = (servicio: Servicio | null) => (servicio === 'bordado' ? 'Subir ponchado' : 'Subir archivo')

function Productos({ pedido }: { pedido: PedidoPorPreparar }) {
  return (
    <ul className="text-sm break-words">
      {pedido.productos.map((x, i) => (
        <li key={i}>{textoProducto(x)}</li>
      ))}
    </ul>
  )
}

/** El mismo formulario de la Bóveda, sin salir de Pedidos. */
function DialogoSubir({ diseno: { id, nombre }, onCerrar }: { diseno: Diseno; onCerrar: () => void }) {
  const diseno = useDisenoParaSubir(id)
  const [ocupado, setOcupado] = useState(false)
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !ocupado && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{diseno.data ? textoSubir(diseno.data.tipo_servicio) : 'Subir archivo'}</DialogTitle>
          <DialogDescription className="break-words">
            {diseno.data === null ? 'Este diseño ya no está en la bóveda.' : nombre}
          </DialogDescription>
        </DialogHeader>
        {diseno.data ? (
          <FormularioVersion diseno={diseno.data} conTitulo={false} onOcupado={setOcupado} onCerrar={onCerrar} />
        ) : diseno.isError ? (
          <ListaError error={diseno.error} reintentar={() => void diseno.refetch()} />
        ) : (
          diseno.isPending && <ListaCargando />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DialogoFecha({ pedido, onCerrar }: { pedido: PedidoPorPreparar; onCerrar: () => void }) {
  const refrescar = useRefrescarPedido()
  const [dia, setDia] = useState('')
  const faltaArchivo = esperaArchivo(pedido)

  const fijar = useMutation({
    mutationFn: async () => {
      if (!dia) throw new ErrorUsuario('Elige la fecha de entrega')
      if (dia < hoy()) throw new ErrorUsuario('La fecha de entrega ya pasó. Elige hoy o una fecha posterior')
      const { error } = await supabase.rpc('fijar_fecha_taller', { p_pedido_id: pedido.id, p_fecha: fechaCompromisoIso(dia) })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(`${pedido.folio} ya tiene fecha de entrega. Se avisó a tienda`)
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !fijar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fecha de entrega de {pedido.folio}</DialogTitle>
          <DialogDescription>
            Se le avisa a tienda para que le diga al cliente.
            {faltaArchivo && ' El pedido pasa a “Por empezar” cuando su diseño esté listo.'}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            fijar.mutate()
          }}
        >
          <Productos pedido={pedido} />
          <CampoFechaCarga valor={dia} onCambiar={setDia} />
          <MensajeError mensaje={fijar.error && !fijar.isPending ? mensajeError(fijar.error) : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={fijar.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-auto min-h-12 whitespace-normal" disabled={fijar.isPending || !dia}>
              {fijar.isPending ? 'Guardando…' : dia ? `Fijar: ${nombreDia(dia)}` : 'Elige un día'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
