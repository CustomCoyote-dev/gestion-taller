import { Check, Clock, ImagePlus, Images, X } from 'lucide-react'
import { useState } from 'react'
import { DiagramaInteractivo } from '@/components/diagrama-producto'
import { DisenosParaPedido, sirveParaPedido } from '@/components/disenos-para-pedido'
import { imagenDe } from '@/components/galeria-disenos'
import { InsigniaDiseno } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  cambiarTipoUbicacion,
  estadoArteDe,
  estadoPiezasDe,
  textoVigente,
  totalPiezas,
  ubicacionNombres,
  ubicacionNueva,
  type PartidaBorrador,
  type UbicacionBorrador,
} from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import {
  BotonAgregarUbicacion,
  CampoUbicacion,
  ColoresUbicacion,
  MedidasUbicacion,
  SelectorTipoUbicacion,
} from '@/pages/pedidos/campos-ubicacion'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { SeccionNombres } from '@/pages/pedidos/seccion-nombres'

export function PasoArte({ b, cambiar, unico = false }: PropsPaso & { unico?: boolean }) {
  const disenos = useDisenos()
  const [nuevoPara, setNuevoPara] = useState<{ partida: PartidaBorrador; ubicacionId: string } | null>(null)

  // La ubicación que se coloca al tocar el dibujo de cada producto.
  const [activas, setActivas] = useState<Record<string, string>>({})
  const activar = (partidaId: string, ubicacionId: string) => setActivas((a) => ({ ...a, [partidaId]: ubicacionId }))

  if (!disenos.data) {
    return disenos.isError ? (
      <ListaError error={disenos.error} reintentar={() => void disenos.refetch()} />
    ) : (
      <ListaCargando />
    )
  }

  function cambiarPartida(id: string, cambios: Partial<PartidaBorrador>) {
    cambiar({ partidas: b.partidas.map((p) => (p.id === id ? { ...p, ...cambios } : p)) })
  }
  function cambiarUbicacion(p: PartidaBorrador, id: string, cambios: Partial<UbicacionBorrador>) {
    cambiarPartida(p.id, {
      ubicaciones: p.ubicaciones.map((u) => (u.id === id ? { ...u, ...cambios } : u)),
    })
  }

  return (
    <>
      {b.partidas.map((p, i) => {
        const disponibles = disenos.data.filter((d) => sirveParaPedido(d, b.cliente?.id) && d.tipo_servicio === p.servicio)
        return (
          <Card key={p.id} className="gap-4 p-4" role="group" aria-label={`Diseño del producto ${i + 1}`}>
            <div>
              <h2 className="font-semibold">
                {unico ? 'Diseño' : `Producto ${i + 1}: ${p.tipo}`}
              </h2>
              <p className="text-sm break-words text-muted-foreground">
                {ETIQUETA_SERVICIO[p.servicio]} · {plural(totalPiezas(p), 'pieza')}
                {p.descripcion.trim() && ` · ${p.descripcion.trim()}`}
              </p>
            </div>

            <DiagramaInteractivo
              tipo={p.tipo}
              ubicaciones={p.ubicaciones}
              activa={activas[p.id] ?? null}
              onActivar={(id) => activar(p.id, id)}
              onUbicar={(id, ubicacion) => cambiarUbicacion(p, id, { ubicacion })}
            />

            {p.ubicaciones.map((u, j) => (
              <EditorUbicacion
                key={u.id}
                ubicacion={u}
                numero={j + 1}
                partida={p}
                disenos={disponibles}
                clienteId={b.cliente?.id}
                onCambiar={(cambios) => cambiarUbicacion(p, u.id, cambios)}
                onPartida={(cambios) => cambiarPartida(p.id, cambios)}
                onActivar={() => activar(p.id, u.id)}
                onNuevoDiseno={() => setNuevoPara({ partida: p, ubicacionId: u.id })}
                onQuitar={
                  p.ubicaciones.length > 1
                    ? () =>
                        cambiarPartida(p.id, { ubicaciones: p.ubicaciones.filter((x) => x.id !== u.id) })
                    : undefined
                }
              />
            ))}

            <BotonAgregarUbicacion
              onAgregar={() => {
                const nueva = ubicacionNueva()
                cambiarPartida(p.id, { ubicaciones: [...p.ubicaciones, nueva] })
                activar(p.id, nueva.id)
              }}
            />

            <EstadoDiseno partida={p} disenos={disenos.data} />
          </Card>
        )
      })}

      {nuevoPara && b.cliente && (
        <FormularioDiseno
          diseno={null}
          clienteInicial={b.cliente.id}
          servicioInicial={nuevoPara.partida.servicio}
          onCreado={(disenoId) => cambiarUbicacion(nuevoPara.partida, nuevoPara.ubicacionId, { disenoId, porEnviar: false })}
          onCerrar={() => setNuevoPara(null)}
        />
      )}
    </>
  )
}

/** No se elige: sale de los diseños. Que falte uno no detiene el pedido. */
function EstadoDiseno({ partida: p, disenos }: { partida: PartidaBorrador; disenos: DisenoConDetalle[] }) {
  const estado = estadoArteDe(p, disenos)
  const sinElegir = p.ubicaciones.filter((u) => u.tipo === 'diseno' && !u.disenoId)
  const ayuda =
    estado === 'pendiente'
      ? sinElegir.every((u) => u.porEnviar)
        ? 'El cliente aún no lo envía. Puedes seguir y agregarlo después desde el pedido.'
        : 'Puedes seguir y agregarlo después desde el pedido.'
      : estado === 'por_revisar'
        ? 'Falta subir su archivo a la bóveda. Al subirlo, pasa a “Listo” solo.'
        : p.ubicaciones.some((u) => u.tipo === 'diseno')
          ? 'Tiene su archivo vigente en la bóveda.'
          : 'No lleva ningún diseño que preparar.'
  return (
    <div role="status" aria-label="Estado del diseño" className="space-y-2">
      <InsigniaDiseno estado={estado} />
      <p className="text-sm text-muted-foreground">{ayuda}</p>
    </div>
  )
}

function EditorUbicacion({
  ubicacion: u,
  numero,
  partida,
  disenos,
  clienteId,
  onCambiar,
  onPartida,
  onActivar,
  onNuevoDiseno,
  onQuitar,
}: {
  ubicacion: UbicacionBorrador
  numero: number
  partida: PartidaBorrador
  disenos: DisenoConDetalle[]
  clienteId: string | undefined
  onCambiar: (cambios: Partial<UbicacionBorrador>) => void
  onPartida: (cambios: Partial<PartidaBorrador>) => void
  onActivar: () => void
  onNuevoDiseno: () => void
  onQuitar?: () => void
}) {
  const diseno = disenos.find((d) => d.id === u.disenoId)
  const vigente = diseno?.versiones_diseno.find((v) => v.es_vigente)
  const [eligiendo, setEligiendo] = useState(false)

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
        onCambiar={(tipo) => onPartida(cambiarTipoUbicacion(partida, u.id, tipo))}
      />

      {u.tipo === 'diseno' && (
        <div role="group" aria-label={`Diseño de la ubicación ${numero}`} className="space-y-3">
          {u.disenoId && (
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
              {eligiendo ? 'Cerrar bóveda' : u.disenoId ? 'Cambiar diseño' : 'Elegir de la bóveda'}
            </Button>
            {u.disenoId ? (
              <Button variant="ghost" className="h-11" onClick={() => onCambiar({ disenoId: '' })}>
                <X aria-hidden />
                Quitar
              </Button>
            ) : (
              <Button
                variant={u.porEnviar ? 'default' : 'outline'}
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
                variant="secondary"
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
                    onCambiar({ disenoId, porEnviar: false })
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
