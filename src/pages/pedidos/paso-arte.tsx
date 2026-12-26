import { ImagePlus } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { DiagramaInteractivo } from '@/components/diagrama-producto'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_ARTE, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  arteSugerido,
  cambiarTipoUbicacion,
  estadoArteDe,
  estadoPiezasDe,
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
  MedidasUbicacion,
  SelectorTipoUbicacion,
} from '@/pages/pedidos/campos-ubicacion'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { SeccionNombres } from '@/pages/pedidos/seccion-nombres'
import type { EstadoArte } from '@/types/database'

export function PasoArte({ b, cambiar }: PropsPaso) {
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
      // Otro diseño puede cambiar la sugerencia del semáforo.
      ...(cambios.disenoId !== undefined && { estadoArte: null }),
    })
  }

  return (
    <>
      {b.partidas.map((p, i) => {
        const delCliente = disenos.data.filter((d) => d.cliente_id === b.cliente?.id && d.tipo_servicio === p.servicio)
        return (
          <Card key={p.id} className="gap-4 p-4" role="group" aria-label={`Diseño del producto ${i + 1}`}>
            <div>
              <h2 className="font-semibold">
                Producto {i + 1}: {p.tipo}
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
                disenos={delCliente}
                onCambiar={(cambios) => cambiarUbicacion(p, u.id, cambios)}
                onPartida={(cambios) => cambiarPartida(p.id, cambios)}
                onActivar={() => activar(p.id, u.id)}
                onNuevoDiseno={() => setNuevoPara({ partida: p, ubicacionId: u.id })}
                onQuitar={
                  p.ubicaciones.length > 1
                    ? () =>
                        cambiarPartida(p.id, { ubicaciones: p.ubicaciones.filter((x) => x.id !== u.id), estadoArte: null })
                    : undefined
                }
              />
            ))}

            <BotonAgregarUbicacion
              onAgregar={() => {
                const nueva = ubicacionNueva()
                cambiarPartida(p.id, { ubicaciones: [...p.ubicaciones, nueva], estadoArte: null })
                activar(p.id, nueva.id)
              }}
            />

            <div className="sm:max-w-md">
              <Campo
                etiqueta="Estado del diseño"
                ayuda={
                  arteSugerido(p, disenos.data) === 'listo'
                    ? p.ubicaciones.every((u) => u.tipo !== 'diseno')
                      ? 'Se sugiere “Listo”: no lleva ningún diseño que preparar.'
                      : 'Se sugiere “Listo”: todos los diseños tienen versión vigente con archivo de producción.'
                    : 'Se sugiere “Pendiente”: falta algún diseño con versión vigente y archivo de producción.'
                }
              >
                {(a) => (
                  <NativeSelect
                    {...a}
                    className="h-11"
                    value={estadoArteDe(p, disenos.data)}
                    onChange={(e) => cambiarPartida(p.id, { estadoArte: e.target.value as EstadoArte })}
                  >
                    {Object.entries(ETIQUETA_ARTE).map(([valor, texto]) => (
                      <NativeSelectOption key={valor} value={valor}>
                        {texto}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Campo>
            </div>
          </Card>
        )
      })}

      {nuevoPara && b.cliente && (
        <FormularioDiseno
          diseno={null}
          clienteInicial={b.cliente.id}
          servicioInicial={nuevoPara.partida.servicio}
          onCreado={(disenoId) => cambiarUbicacion(nuevoPara.partida, nuevoPara.ubicacionId, { disenoId })}
          onCerrar={() => setNuevoPara(null)}
        />
      )}
    </>
  )
}

function EditorUbicacion({
  ubicacion: u,
  numero,
  partida,
  disenos,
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
  onCambiar: (cambios: Partial<UbicacionBorrador>) => void
  onPartida: (cambios: Partial<PartidaBorrador>) => void
  onActivar: () => void
  onNuevoDiseno: () => void
  onQuitar?: () => void
}) {
  const diseno = disenos.find((d) => d.id === u.disenoId)
  const vigente = diseno?.versiones_diseno.find((v) => v.es_vigente)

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
        onCambiar={(tipo) => onPartida({ ...cambiarTipoUbicacion(partida, u.id, tipo), estadoArte: null })}
      />

      {u.tipo === 'diseno' && (
        <div className="flex flex-wrap items-start gap-3">
          {diseno && (
            <Miniatura
              ruta={vigente?.vista_previa_path ?? diseno.imagen_referencia_path}
              alt={`Vista de ${diseno.nombre_diseno}`}
              className="size-24 shrink-0"
            />
          )}
          <div className="min-w-0 flex-1 basis-56 space-y-2">
            <Campo
              etiqueta="Diseño de la bóveda"
              ayuda={
                diseno
                  ? vigente
                    ? `Versión vigente: v${vigente.numero_version}${vigente.archivo_produccion_path ? '' : ' (sin archivo de producción)'}`
                    : 'Este diseño aún no tiene versión vigente. Cuando el taller la suba, aparecerá en el pedido.'
                  : disenos.length === 0
                    ? `Este cliente no tiene diseños de ${ETIQUETA_SERVICIO[partida.servicio].toLowerCase()}. Puedes crear uno o dejarlo pendiente.`
                    : 'Puedes dejarlo pendiente si el cliente aún no lo entrega.'
              }
            >
              {(a) => (
                <NativeSelect {...a} className="h-11" value={u.disenoId} onChange={(e) => onCambiar({ disenoId: e.target.value })}>
                  <NativeSelectOption value="">Sin diseño todavía</NativeSelectOption>
                  {u.disenoId && !diseno && <NativeSelectOption value={u.disenoId}>Cargando diseño…</NativeSelectOption>}
                  {disenos.map((d) => (
                    <NativeSelectOption key={d.id} value={d.id}>
                      {d.nombre_diseno}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
            <Button variant="outline" className="h-11" onClick={onNuevoDiseno}>
              <ImagePlus aria-hidden />
              Nuevo diseño en bóveda
            </Button>
          </div>
        </div>
      )}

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
