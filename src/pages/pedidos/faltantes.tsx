import { useMutation } from '@tanstack/react-query'
import { ArrowRight, PackageCheck, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FechaEntrega } from '@/components/fecha-entrega'
import { Button } from '@/components/ui/button'
import { usePerfil } from '@/contexts/auth-context'
import { actualizarSemaforos } from '@/hooks/use-gestion'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { anticipoDe, faltasDe, faltasParaFecha } from '@/lib/completo'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_PIEZAS, FALTA_ARCHIVO } from '@/lib/etiquetas'
import { FALTA_LISTA } from '@/lib/nombres'
import { archivoListo, faseArchivo, PRUEBA } from '@/lib/ponchado'
import { puedeCambiarProductos, puedeCobrar, puedeEditarPartida, ubicacionNombres } from '@/lib/pedidos'
import { pesos } from '@/lib/texto'
import { CapturarNombres } from '@/pages/pedidos/capturar-nombres'

export type PestanaPedido = 'resumen' | 'productos' | 'historial'

/** Para llegar directo a un producto o a una ubicación de la pestaña Productos. */
export const anclaDe = (id: string) => `en-${id}`

/** La primera ubicación sin diseño o sin su archivo; si no se sabe cuál, el producto. */
function dondeFaltaDiseno(p: PartidaDetalle): string {
  const u = p.ubicaciones_partida.find((x) => x.tipo === 'diseno' && !archivoListo(x.disenos_boveda?.vigentes[0]))
  return anclaDe(u?.id ?? p.id)
}

/** Con el archivo ya arriba, lo que falta es su prueba. */
function textoDiseno(p: PartidaDetalle): string {
  if (p.estado_arte === 'pendiente') return 'Falta diseño'
  const fases = p.ubicaciones_partida.filter((u) => u.tipo === 'diseno').map((u) => faseArchivo(u.disenos_boveda?.vigentes[0]))
  if (fases.includes('sin_archivo')) return FALTA_ARCHIVO[p.servicio]
  if (fases.includes('por_probar')) return PRUEBA[p.servicio].falta
  return fases.includes('esperando_cliente') ? 'Falta que el cliente apruebe la prueba' : FALTA_ARCHIVO[p.servicio]
}

/** Lo que falta para que el pedido llegue al taller. Cada renglón se resuelve ahí mismo o lleva a donde se resuelve. */
export function Faltantes({ pedido, irA }: { pedido: PedidoDetalle; irA: (pestana: PestanaPedido, ancla?: string) => void }) {
  const { rol } = usePerfil()
  const partidas = pedido.partidas_pedido
  const faltas = faltasDe(pedido)
  const sinTrabas = faltasParaFecha(pedido).length === 0
  const anticipo = anticipoDe(pedido)
  const varios = partidas.length > 1
  const de = (p: PartidaDetalle) => (varios ? `: ${p.tipo_producto}` : '')
  const sinPiezas = partidas.filter((p) => p.estado_piezas !== 'completo_en_taller')

  return (
    <section
      aria-label="Qué falta"
      className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
    >
      <p>
        <strong>
          {faltas.length === 0 ? 'Esperando fecha.' : sinTrabas ? 'Lo está preparando el taller.' : 'El taller todavía no puede empezar este pedido.'}
        </strong>{' '}
        {faltas.length === 0
          ? 'Ya solo falta la fecha de entrega. El taller la puede fijar y te avisa; si ya la acordaste con el cliente, ponla aquí.'
          : pedido.fecha_compromiso
            ? 'Al completarlo pasa al taller con la fecha que ya tiene.'
            : sinTrabas
              ? 'La fecha de entrega la puede fijar el taller, o ponla aquí si ya la acordaste con el cliente.'
              : 'Podrás ponerle fecha de entrega cuando esté completo o solo falte su archivo.'}
      </p>
      <ul className="divide-y divide-amber-200">
        {anticipo > 0 && (
          <Renglon texto={`Faltan ${pesos(anticipo)} del anticipo`}>
            {puedeCobrar(rol) && <Ir onClick={() => irA('historial')}>Ir a pagos</Ir>}
          </Renglon>
        )}
        {partidas.length === 0 && (
          <Renglon texto="Falta al menos un producto">
            {puedeCambiarProductos(rol, pedido) && (
              <Button asChild variant="outline" className="h-11 bg-card">
                <Link to={`/pedidos/${pedido.id}/agregar`}>
                  <Plus aria-hidden />
                  Agregar producto
                </Link>
              </Button>
            )}
          </Renglon>
        )}
        {partidas
          .filter((p) => p.estado_arte !== 'listo')
          .map((p) => (
            <Renglon key={p.id} texto={textoDiseno(p) + de(p)}>
              <Ir onClick={() => irA('productos', dondeFaltaDiseno(p))}>Ir al diseño</Ir>
            </Renglon>
          ))}
        {/* Con una parte ya se puede empezar: recibido parcial por sí solo no detiene el pedido. */}
        {faltas.includes('piezas') && (
          <Renglon
            texto={`Faltan piezas: ${sinPiezas
              .map((p) => (varios ? `${p.tipo_producto} (${ETIQUETA_PIEZAS[p.estado_piezas].toLowerCase()})` : ETIQUETA_PIEZAS[p.estado_piezas].toLowerCase()))
              .join(', ')}`}
          >
            <YaLlegaron pedido={pedido} partidas={sinPiezas} />
          </Renglon>
        )}
        {partidas
          .filter((p) => p.nombres_esperados !== null)
          .map((p) => (
            <Renglon key={p.id} texto={FALTA_LISTA + de(p)}>
              {puedeEditarPartida(rol, pedido.estado_general) && ubicacionNombres(p.ubicaciones_partida) ? (
                <CapturarNombres pedido={pedido} partida={p} />
              ) : (
                // Pedidos de antes, sin decir dónde van: primero hay que ponerles su ubicación.
                <Ir onClick={() => irA('productos', anclaDe(p.id))}>Ir al producto</Ir>
              )}
            </Renglon>
          ))}
        {sinTrabas && !pedido.fecha_compromiso && (
          <li className="py-2">
            <FechaEntrega pedido={pedido} sinTrabas completo={faltas.length === 0} />
          </li>
        )}
      </ul>
    </section>
  )
}

function Renglon({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2">
      <span className="min-w-0 flex-1 basis-40 font-medium break-words">{texto}</span>
      {children}
    </li>
  )
}

function Ir({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="outline" className="h-11 bg-card" onClick={onClick}>
      {children}
      <ArrowRight aria-hidden />
    </Button>
  )
}

/** Un toque: todo lo que faltaba queda completo. Si era lo último, la base pasa el pedido al taller. */
function YaLlegaron({ pedido, partidas }: { pedido: PedidoDetalle; partidas: PartidaDetalle[] }) {
  const refrescar = useRefrescarPedido()
  const guardar = useMutation({
    mutationFn: async () => {
      let promovido = false
      for (const p of partidas) {
        const r = await actualizarSemaforos(pedido, p.id, {
          estado_piezas: 'completo_en_taller',
          cantidad_piezas_recibidas: p.cantidad_total_piezas,
        })
        promovido ||= r.promovido
      }
      return promovido
    },
    onSuccess: (promovido) =>
      toast.success(promovido ? `${pedido.folio} está completo y pasó al taller` : 'Piezas completas en el taller'),
    onError: (error) => toast.error(mensajeError(error)),
    onSettled: () => refrescar(pedido.id),
  })
  return (
    <Button className="h-11" disabled={guardar.isPending} onClick={() => guardar.mutate()}>
      <PackageCheck aria-hidden />
      {guardar.isPending ? 'Guardando…' : 'Ya llegaron todas'}
    </Button>
  )
}
