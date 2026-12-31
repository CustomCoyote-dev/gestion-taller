import { Check, Clock, ImagePlus, Images, X } from 'lucide-react'
import { useState } from 'react'
import { DiagramaInteractivo } from '@/components/diagrama-producto'
import { DisenosParaPedido, sirveParaPedido } from '@/components/disenos-para-pedido'
import { imagenDe } from '@/components/galeria-disenos'
import { InsigniaFaltaDiseno, type FaltaDiseno } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  cambiarTipoUbicacion,
  conDisenoDelPedido,
  conUbicacionNueva,
  estadoPiezasDe,
  textoVigente,
  ubicacionNombres,
  versionVigente,
  type Borrador,
  type DisenoPedido,
  type PartidaBorrador,
  type UbicacionBorrador,
} from '@/lib/pedidos'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import {
  BotonAgregarUbicacion,
  CampoUbicacion,
  ColoresUbicacion,
  MedidasUbicacion,
  SelectorTipoUbicacion,
} from '@/pages/pedidos/campos-ubicacion'
import { SeccionNombres } from '@/pages/pedidos/seccion-nombres'
import type { Servicio, TipoUbicacion } from '@/types/database'

/** Qué lleva el producto y dónde: diseño, nombres o etiqueta. */
export function UbicacionesProducto({
  b,
  partida: p,
  onCambiar,
  onDiseno,
}: {
  b: Borrador
  partida: PartidaBorrador
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
  /** Uno elegido aquí también queda entre los del pedido. */
  onDiseno: (ubicacionId: string, diseno: DisenoPedido) => void
}) {
  const disenos = useDisenos()
  const [nuevoPara, setNuevoPara] = useState<string | null>(null)
  // La ubicación que se coloca al tocar el dibujo.
  const [activa, setActiva] = useState<string | null>(null)

  if (!disenos.data) {
    return disenos.isError ? (
      <ListaError error={disenos.error} reintentar={() => void disenos.refetch()} />
    ) : (
      <ListaCargando />
    )
  }

  const cambiarUbicacion = (id: string, cambios: Partial<UbicacionBorrador>) =>
    onCambiar({ ubicaciones: p.ubicaciones.map((u) => (u.id === id ? { ...u, ...cambios } : u)) })

  function cambiarTipo(id: string, tipo: TipoUbicacion) {
    const { ubicaciones = [], ...nombres } = cambiarTipoUbicacion(p, id, tipo)
    onCambiar({ ...nombres, ubicaciones: ubicaciones.map((u) => (u.id === id ? conDisenoDelPedido(u, p.servicio, b) : u)) })
  }

  return (
    <section aria-label="Ubicaciones" className="space-y-4 border-t pt-4">
      <h3 className="font-semibold">Qué lleva y dónde</h3>
      <DiagramaInteractivo
        tipo={p.tipo}
        ubicaciones={p.ubicaciones}
        activa={activa}
        onActivar={setActiva}
        onUbicar={(id, ubicacion) => cambiarUbicacion(id, { ubicacion })}
      />

      {p.ubicaciones.map((u, j) => (
        <EditorUbicacion
          key={u.id}
          ubicacion={u}
          numero={j + 1}
          partida={p}
          disenos={disenos.data.filter((d) => sirveParaPedido(d, b.cliente?.id) && d.tipo_servicio === p.servicio)}
          delPedido={b.disenos.flatMap(({ id }) => disenos.data.find((d) => d.id === id) ?? [])}
          clienteId={b.cliente?.id}
          onCambiar={(cambios) => cambiarUbicacion(u.id, cambios)}
          onTipo={(tipo) => cambiarTipo(u.id, tipo)}
          onDiseno={(id) => onDiseno(u.id, { id, servicio: p.servicio })}
          onPartida={onCambiar}
          onActivar={() => setActiva(u.id)}
          onNuevoDiseno={() => setNuevoPara(u.id)}
          onQuitar={
            p.ubicaciones.length > 1 ? () => onCambiar({ ubicaciones: p.ubicaciones.filter((x) => x.id !== u.id) }) : undefined
          }
        />
      ))}

      <BotonAgregarUbicacion
        onAgregar={() => {
          const { ubicaciones, nombres } = conUbicacionNueva(p, b)
          onCambiar({ ubicaciones, nombres })
          setActiva(ubicaciones[ubicaciones.length - 1].id)
        }}
      />

      <EstadoDiseno partida={p} disenos={disenos.data} />

      {nuevoPara && b.cliente && (
        <FormularioDiseno
          diseno={null}
          clienteInicial={b.cliente.id}
          servicioInicial={p.servicio}
          onCreado={(id, servicio) => onDiseno(nuevoPara, { id, servicio })}
          onCerrar={() => setNuevoPara(null)}
        />
      )}
    </section>
  )
}

/** No se elige: sale de los diseños. Que falte uno no detiene el pedido. */
function EstadoDiseno({ partida: p, disenos }: { partida: PartidaBorrador; disenos: DisenoConDetalle[] }) {
  const conDiseno = p.ubicaciones.filter((u) => u.tipo === 'diseno')
  if (conDiseno.length === 0) return null
  const faltas = [
    ...new Set(
      conDiseno.map((u): FaltaDiseno => {
        if (!u.disenoId) return u.porEnviar ? 'logo' : 'elegir'
        return versionVigente(disenos, u.disenoId)?.archivo_produccion_path ? 'nada' : 'archivo'
      }),
    ),
  ]
  const pendientes = faltas.filter((f) => f !== 'nada')
  return (
    <div role="status" aria-label="Estado del diseño" className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {(pendientes.length > 0 ? pendientes : faltas).map((f) => (
          <InsigniaFaltaDiseno key={f} falta={f} servicio={p.servicio} />
        ))}
      </div>
      {pendientes.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Puedes seguir.{' '}
          {pendientes.every((f) => f === 'archivo')
            ? 'Al subir su archivo a la bóveda, pasa a “Listo” solo.'
            : 'El diseño se puede agregar después desde el pedido.'}
        </p>
      )}
    </div>
  )
}

/** Los del pedido, a un toque. Primero los que sirven para el servicio de este producto. */
function DisenosRapidos({
  disenos,
  servicio,
  elegido,
  onElegir,
}: {
  disenos: DisenoConDetalle[]
  servicio: Servicio
  elegido: string
  onElegir: (id: string) => void
}) {
  const sirve = (d: DisenoConDetalle) => d.tipo_servicio === servicio
  const ordenados = [...disenos.filter(sirve), ...disenos.filter((d) => !sirve(d))]
  return (
    <div role="group" aria-label="Diseños del pedido" className="grid gap-2 sm:grid-cols-2">
      {ordenados.map((d) => (
        <Button
          key={d.id}
          type="button"
          variant="outline"
          aria-pressed={d.id === elegido}
          disabled={!sirve(d)}
          className="h-auto min-h-14 justify-start gap-3 p-1.5 text-left whitespace-normal has-[>svg]:px-1.5"
          onClick={() => onElegir(d.id)}
        >
          <Miniatura ruta={imagenDe(d)} alt="" className="size-11 shrink-0" />
          <span className="min-w-0 flex-1 break-words">
            {d.nombre_diseno}
            {!sirve(d) && <span className="block text-xs font-normal">Es de {ETIQUETA_SERVICIO[d.tipo_servicio].toLowerCase()}: no sirve aquí</span>}
          </span>
          {d.id === elegido && <Check className="mr-1.5" aria-hidden />}
        </Button>
      ))}
    </div>
  )
}

function EditorUbicacion({
  ubicacion: u,
  numero,
  partida,
  disenos,
  delPedido,
  clienteId,
  onCambiar,
  onTipo,
  onDiseno,
  onPartida,
  onActivar,
  onNuevoDiseno,
  onQuitar,
}: {
  ubicacion: UbicacionBorrador
  numero: number
  partida: PartidaBorrador
  /** Los de la bóveda que sirven aquí. */
  disenos: DisenoConDetalle[]
  delPedido: DisenoConDetalle[]
  clienteId: string | undefined
  onCambiar: (cambios: Partial<UbicacionBorrador>) => void
  onTipo: (tipo: TipoUbicacion) => void
  onDiseno: (id: string) => void
  onPartida: (cambios: Partial<PartidaBorrador>) => void
  onActivar: () => void
  onNuevoDiseno: () => void
  onQuitar?: () => void
}) {
  const diseno = disenos.find((d) => d.id === u.disenoId)
  const vigente = diseno?.versiones_diseno.find((v) => v.es_vigente)
  const [eligiendo, setEligiendo] = useState(false)
  // Con uno solo ya se colocó; vuelve a ofrecerse si se quitó de aquí.
  const rapidos = delPedido.length > 1 || (delPedido.length === 1 && delPedido[0].id !== u.disenoId)

  return (
    <div
      role="group"
      aria-label={`Ubicación ${numero}`}
      className="space-y-4 rounded-md border p-3"
      onFocusCapture={onActivar}
    >
      <CampoUbicacion
        ubicacion={u}
        numero={numero}
        tipo={partida.tipo}
        servicio={partida.servicio}
        onCambiar={onCambiar}
        onQuitar={onQuitar}
      />
      <SelectorTipoUbicacion
        valor={u.tipo}
        producto={partida.tipo}
        hayNombres={!!ubicacionNombres(partida.ubicaciones)}
        onCambiar={onTipo}
      />

      {u.tipo === 'diseno' && (
        <div role="group" aria-label={`Diseño de la ubicación ${numero}`} className="space-y-3">
          {rapidos && <DisenosRapidos disenos={delPedido} servicio={partida.servicio} elegido={u.disenoId} onElegir={onDiseno} />}
          {/* Entre los botones rápidos ya se ve cuál es. */}
          {u.disenoId && !rapidos && (
            <div className="flex items-center gap-3">
              <Miniatura
                ruta={diseno ? imagenDe(diseno) : null}
                alt={diseno ? `Vista de ${diseno.nombre_diseno}` : ''}
                className="size-24 shrink-0"
              />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium break-words">{diseno?.nombre_diseno ?? 'Cargando diseño…'}</p>
                {diseno && diseno.cliente_id !== clienteId && <p>Diseño del taller</p>}
                {diseno && <p className="text-muted-foreground">{textoVigente(vigente)}</p>}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-11" aria-expanded={eligiendo} onClick={() => setEligiendo(!eligiendo)}>
              <Images aria-hidden />
              {eligiendo ? 'Cerrar bóveda' : rapidos ? 'Buscar otro en la bóveda' : u.disenoId ? 'Cambiar diseño' : 'Elegir de la bóveda'}
            </Button>
            {u.disenoId ? (
              <Button variant="outline" className="h-11" onClick={() => onCambiar({ disenoId: '' })}>
                <X aria-hidden />
                Quitar
              </Button>
            ) : (
              <Button
                variant="outline"
                aria-pressed={u.porEnviar === true}
                className="h-11"
                onClick={() => {
                  onCambiar({ porEnviar: !u.porEnviar })
                  setEligiendo(false)
                }}
              >
                {u.porEnviar ? <Check aria-hidden /> : <Clock aria-hidden />}
                El cliente aún no lo envía
              </Button>
            )}
          </div>
          {eligiendo && (
            <div className="space-y-3">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  setEligiendo(false)
                  onNuevoDiseno()
                }}
              >
                <ImagePlus aria-hidden />
                Nuevo diseño
              </Button>
              {disenos.length > 0 ? (
                <DisenosParaPedido
                  disenos={disenos}
                  clienteId={clienteId}
                  elegido={u.disenoId}
                  onElegir={(disenoId) => {
                    onDiseno(disenoId)
                    setEligiendo(false)
                  }}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Este cliente no tiene diseños de {ETIQUETA_SERVICIO[partida.servicio].toLowerCase()} en la bóveda.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <ColoresUbicacion ubicacion={u} numero={numero} cantidades={partida} onCambiar={onCambiar} />
      <MedidasUbicacion ubicacion={u} onCambiar={onCambiar} />
      {u.tipo === 'nombres' && (
        <SeccionNombres
          valor={partida}
          tipo={partida.tipo}
          servicio={partida.servicio}
          ubicacion={u.ubicacion}
          parcial={estadoPiezasDe(partida) === 'recibido_parcial'}
          onCambiar={onPartida}
        />
      )}
    </div>
  )
}
