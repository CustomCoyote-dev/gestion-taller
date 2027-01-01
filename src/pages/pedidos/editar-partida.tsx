import { Pencil } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { DiagramaInteractivo } from '@/components/diagrama-producto'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { usePerfil } from '@/contexts/auth-context'
import { edicionDe, especificacionDe, useEditarPartida } from '@/hooks/use-editar-partida'
import type { PartidaDetalle, PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { gruposDe, problemaNombres, seguirColor } from '@/lib/nombres'
import {
  admiteSolicitudes,
  bordadoIncluido,
  cambiarTipoUbicacion,
  coloresDe,
  llevaMarca,
  matrizDe,
  problemaCantidades,
  problemaMarca,
  problemaUbicaciones,
  puedeEditarPartida,
  totalPiezas,
  ubicacionNombres,
  ubicacionSiguiente,
  type UbicacionBorrador,
} from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import {
  BotonAgregarUbicacion,
  CampoUbicacion,
  ColoresUbicacion,
  MedidasUbicacion,
  SelectorTipoUbicacion,
} from '@/pages/pedidos/campos-ubicacion'
import { EditorCantidades } from '@/pages/pedidos/paso-productos'
import { SeccionNombres } from '@/pages/pedidos/seccion-nombres'
import { SelectorMarca } from '@/pages/pedidos/selector-marca'
import { SelectorModelo } from '@/pages/pedidos/selector-modelo'
import { SolicitudesPorCapturar } from '@/pages/pedidos/solicitudes-por-capturar'

type Props = { pedido: PedidoDetalle; partida: PartidaDetalle }

/** Botón con su diálogo. No aparece si el rol no puede editar en el estado actual. */
export function EditarPartida(props: Props) {
  const { rol } = usePerfil()
  const [abierto, setAbierto] = useState(false)
  // Si el pedido se congela con el diálogo abierto, se queda para poder explicarlo al guardar.
  if (!abierto && !puedeEditarPartida(rol, props.pedido.estado_general)) return null
  return (
    <>
      <Button
        variant="outline"
        className="h-11"
        aria-label={`Editar ${llevaMarca(props.partida.tipo_producto) ? 'marca, ' : ''}modelo, cantidades, nombres y ubicaciones: ${props.partida.tipo_producto}`}
        onClick={() => setAbierto(true)}
      >
        <Pencil aria-hidden />
        Editar
      </Button>
      {abierto && <DialogoEditar {...props} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

function DialogoEditar({ pedido, partida, onCerrar }: Props & { onCerrar: () => void }) {
  const guardar = useEditarPartida(pedido, partida.id)
  // Se fija al abrir: si otra persona edita mientras tanto, la base lo detecta.
  const [antes] = useState(() => especificacionDe(partida))
  const [nombresAntes] = useState(partida.lista_personalizacion)
  const [marcaAntes] = useState(partida.marca)
  const [modeloAntes] = useState(partida.modelo)
  const [esperadosAntes] = useState(partida.nombres_esperados)
  const [piezasAntes] = useState(partida.cantidad_total_piezas)
  const [edicion, setEdicion] = useState(() => edicionDe(partida))
  const [capturadas, setCapturadas] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  // La ubicación que se coloca al tocar el dibujo.
  const [activa, setActiva] = useState<string | null>(null)

  const conMarca = llevaMarca(partida.tipo_producto)
  const total = totalPiezas(edicion)
  const cambiaTotal = total > 0 && total !== partida.cantidad_total_piezas
  const conNombres = ubicacionNombres(edicion.ubicaciones)
  // Nueva, o que antes era de nombres.
  const sinDiseno = edicion.ubicaciones.filter(
    (u) => u.tipo === 'diseno' && !partida.ubicaciones_partida.some((x) => x.id === u.id && x.tipo === 'diseno'),
  )
  const etiquetaNueva = edicion.ubicaciones.some(
    (u) => u.tipo === 'etiqueta' && !partida.ubicaciones_partida.some((x) => x.id === u.id && x.tipo === 'etiqueta'),
  )
  const incluido = bordadoIncluido(partida.tipo_producto, partida.origen_mercancia, edicion.ubicaciones)
  const quitaDiseno = partida.ubicaciones_partida.some(
    (x) => x.diseno_id && !edicion.ubicaciones.some((u) => u.id === x.id && u.tipo === 'diseno'),
  )

  const guardados = nombresAntes?.length ?? 0

  const cambiaCobro = partida.ubicaciones_partida.some((x) => {
    const u = edicion.ubicaciones.find((y) => y.id === x.id)
    return !!x.ubicaciones_precios?.precio && !!u && String(coloresDe(edicion, u)) !== String(x.colores)
  })

  function cambiar(cambios: Partial<typeof edicion>) {
    setError(null)
    setEdicion((actual) => ({ ...actual, ...cambios }))
  }
  function cambiarUbicacion(id: string, cambios: Partial<UbicacionBorrador>) {
    cambiar({ ubicaciones: edicion.ubicaciones.map((u) => (u.id === id ? { ...u, ...cambios } : u)) })
  }

  function enviar() {
    const problema =
      problemaMarca(partida.tipo_producto, edicion.marca) ??
      problemaCantidades(edicion) ??
      problemaUbicaciones(edicion.ubicaciones, edicion) ??
      (conNombres ? problemaNombres(edicion, gruposDe(matrizDe(edicion)), total) : null) ??
      (conNombres && edicion.listaPendiente && guardados > total
        ? `el pedido ya tiene ${plural(guardados, 'nombre')} y solo ${plural(total, 'pieza')}. Desmarca “El cliente manda la lista después” y quita los que sobran`
        : null)
    setError(problema && problema[0].toUpperCase() + problema.slice(1))
    if (problema) return
    guardar.mutate(
      { antes, nombresAntes, marcaAntes, modeloAntes, esperadosAntes, piezasAntes, edicion, solicitudes: capturadas },
      { onSuccess: onCerrar },
    )
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent
        className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl"
        // Un toque fuera no debe borrar lo capturado.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            Editar {partida.tipo_producto} · {pedido.folio}
          </DialogTitle>
          <DialogDescription>El cambio queda en la bitácora con lo que decía antes.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault()
            enviar()
          }}
        >
          <fieldset disabled={guardar.isPending} className="min-w-0 space-y-6">
            {conMarca && <SelectorMarca valor={edicion.marca} onCambiar={(marca) => cambiar({ marca })} />}
            <SelectorModelo tipo={partida.tipo_producto} marca={edicion.marca} valor={edicion.modelo} onCambiar={(modelo) => cambiar({ modelo })} />
            <EditorCantidades
              tipo={partida.tipo_producto}
              valor={edicion}
              onCambiar={(c) => cambiar({ ...c, nombres: seguirColor(edicion.nombres, edicion.filas, c.filas) })}
            />

            <section className="space-y-3">
              <h3 className="text-sm font-medium">Ubicaciones</h3>
              <DiagramaInteractivo
                tipo={partida.tipo_producto}
                ubicaciones={edicion.ubicaciones}
                activa={activa}
                onActivar={setActiva}
                onUbicar={(id, ubicacion) => !guardar.isPending && cambiarUbicacion(id, { ubicacion })}
              />
              {edicion.ubicaciones.map((u, i) => (
                <div
                  key={u.id}
                  role="group"
                  aria-label={`Ubicación ${i + 1}`}
                  className="space-y-4 rounded-md border p-3"
                  onFocusCapture={() => setActiva(u.id)}
                >
                  <CampoUbicacion
                    ubicacion={u}
                    numero={i + 1}
                    tipo={partida.tipo_producto}
                    servicio={partida.servicio}
                    onCambiar={(cambios) => cambiarUbicacion(u.id, cambios)}
                    onQuitar={
                      edicion.ubicaciones.length > 1
                        ? () => cambiar({ ubicaciones: edicion.ubicaciones.filter((x) => x.id !== u.id) })
                        : undefined
                    }
                  />
                  <SelectorTipoUbicacion
                    valor={u.tipo}
                    producto={partida.tipo_producto}
                    hayNombres={!!conNombres}
                    onCambiar={(tipo) => cambiar(cambiarTipoUbicacion(edicion, u.id, tipo))}
                  />
                  <ColoresUbicacion
                    ubicacion={u}
                    numero={i + 1}
                    cantidades={edicion}
                    onCambiar={(cambios) => cambiarUbicacion(u.id, cambios)}
                  />
                  <MedidasUbicacion ubicacion={u} onCambiar={(cambios) => cambiarUbicacion(u.id, cambios)} />
                  {u.tipo === 'nombres' && (
                    <SeccionNombres
                      valor={edicion}
                      tipo={partida.tipo_producto}
                      servicio={partida.servicio}
                      ubicacion={u.ubicacion}
                      parcial={partida.estado_piezas === 'recibido_parcial'}
                      guardados={guardados}
                      onCambiar={cambiar}
                    />
                  )}
                </div>
              ))}
              <BotonAgregarUbicacion
                onAgregar={() => {
                  const nueva = ubicacionSiguiente([...edicion.ubicaciones, ...partida.ubicaciones_partida])
                  cambiar({ ubicaciones: [...edicion.ubicaciones, nueva] })
                  setActiva(nueva.id)
                }}
              />
            </section>

            <SolicitudesPorCapturar pedidoId={pedido.id} marcadas={capturadas} onCambiar={setCapturadas} />
          </fieldset>

          <div className="space-y-2">
            {cambiaTotal && (
              <Aviso>
                De {partida.cantidad_total_piezas} a {total} piezas.
                {partida.partidas_precios && ' El importe y el total del pedido se recalculan con los mismos precios.'}
                {partida.estado_piezas === 'completo_en_taller' &&
                  total > partida.cantidad_total_piezas &&
                  ' El semáforo de piezas dice “Completo”: actualízalo en el pedido si faltan por llegar.'}
              </Aviso>
            )}
            {!cambiaTotal && cambiaCobro && (
              <Aviso>Cambió en qué piezas va algo que se cobra: el importe y el total del pedido se recalculan.</Aviso>
            )}
            {sinDiseno.length > 0 && (
              <Aviso>
                La ubicación nueva queda sin diseño{partida.partidas_precios && sinDiseno.some((u) => u.id !== incluido) && ' y sin precio'}. Captúralo después de guardar.
              </Aviso>
            )}
            {etiquetaNueva && partida.partidas_precios && (
              <Aviso>La etiqueta queda sin precio. Si la cobras aparte, captúralo en “Editar precios”.</Aviso>
            )}
            {!conNombres && nombresAntes && nombresAntes.length > 0 && (
              <Aviso>Se quitará la lista de {plural(nombresAntes.length, 'nombre')}.</Aviso>
            )}
            {quitaDiseno && <Aviso>Se quitará una ubicación que ya tenía diseño. El diseño sigue en la bóveda.</Aviso>}
            {partida.estado_produccion === 'terminado' && (
              <Aviso>Este producto está terminado. Al guardar regresa a “En curso” para que el taller lo confirme.</Aviso>
            )}
            {admiteSolicitudes(pedido.estado_general) && (
              <Aviso>El taller ya empezó: la orden subirá de versión. Avisa al taller.</Aviso>
            )}
          </div>

          <MensajeError mensaje={error ?? (guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null)} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-12" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Aviso({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{children}</p>
}
