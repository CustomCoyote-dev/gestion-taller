import { ImagePlus, Plus, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { Campo } from '@/components/campo'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_ARTE, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  arteSugerido,
  estadoArteDe,
  totalPiezas,
  ubicacionNueva,
  UBICACIONES_SUGERIDAS,
  type PartidaBorrador,
  type UbicacionBorrador,
} from '@/lib/pedidos'
import { plural } from '@/lib/texto'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { CampoNumero } from '@/pages/pedidos/paso-productos'
import type { EstadoArte, UnidadMedida } from '@/types/database'

export function PasoArte({ b, cambiar }: PropsPaso) {
  const disenos = useDisenos()
  const [nuevoPara, setNuevoPara] = useState<{ partida: PartidaBorrador; ubicacionId: string } | null>(null)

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
          <Card key={p.id} className="gap-4 p-4" role="group" aria-label={`Arte del producto ${i + 1}`}>
            <div>
              <h2 className="font-semibold">
                Producto {i + 1}: {p.tipo}
              </h2>
              <p className="text-sm break-words text-muted-foreground">
                {ETIQUETA_SERVICIO[p.servicio]} · {plural(totalPiezas(p), 'pieza')}
                {p.descripcion.trim() && ` · ${p.descripcion.trim()}`}
              </p>
            </div>

            {p.ubicaciones.map((u, j) => (
              <EditorUbicacion
                key={u.id}
                ubicacion={u}
                numero={j + 1}
                partida={p}
                disenos={delCliente}
                onCambiar={(cambios) => cambiarUbicacion(p, u.id, cambios)}
                onNuevoDiseno={() => setNuevoPara({ partida: p, ubicacionId: u.id })}
                onQuitar={
                  p.ubicaciones.length > 1
                    ? () =>
                        cambiarPartida(p.id, { ubicaciones: p.ubicaciones.filter((x) => x.id !== u.id), estadoArte: null })
                    : undefined
                }
              />
            ))}

            <Button
              variant="outline"
              className="h-11"
              onClick={() => cambiarPartida(p.id, { ubicaciones: [...p.ubicaciones, ubicacionNueva()], estadoArte: null })}
            >
              <Plus aria-hidden />
              Agregar otra ubicación
            </Button>

            <div className="sm:max-w-md">
              <Campo
                etiqueta="Estado del arte"
                ayuda={
                  arteSugerido(p, disenos.data) === 'listo'
                    ? 'Se sugiere “Listo”: todos los diseños tienen versión vigente con archivo de producción.'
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
  onNuevoDiseno,
  onQuitar,
}: {
  ubicacion: UbicacionBorrador
  numero: number
  partida: PartidaBorrador
  disenos: DisenoConDetalle[]
  onCambiar: (cambios: Partial<UbicacionBorrador>) => void
  onNuevoDiseno: () => void
  onQuitar?: () => void
}) {
  const idLista = useId()
  const diseno = disenos.find((d) => d.id === u.disenoId)
  const vigente = diseno?.versiones_diseno.find((v) => v.es_vigente)

  return (
    <div role="group" aria-label={`Ubicación ${numero}`} className="space-y-4 rounded-md border p-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Campo etiqueta={`Ubicación ${numero}`}>
            {(a) => (
              <Input
                {...a}
                list={idLista}
                autoComplete="off"
                placeholder={partida.servicio === 'bordado' ? 'Ej. Pecho izquierdo' : 'Ej. Lateral termo'}
                className="h-11"
                value={u.ubicacion}
                onChange={(e) => onCambiar({ ubicacion: e.target.value })}
              />
            )}
          </Campo>
          <datalist id={idLista}>
            {UBICACIONES_SUGERIDAS[partida.servicio].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        {onQuitar && (
          <Button
            variant="outline"
            className="size-11 text-destructive"
            aria-label={`Quitar ubicación ${numero}`}
            onClick={onQuitar}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>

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

      <div className="grid grid-cols-3 gap-3 sm:max-w-md">
        <Campo etiqueta="Ancho">
          {(a) => <CampoNumero {...a} value={u.ancho} onValor={(ancho) => onCambiar({ ancho })} />}
        </Campo>
        <Campo etiqueta="Alto">
          {(a) => <CampoNumero {...a} value={u.alto} onValor={(alto) => onCambiar({ alto })} />}
        </Campo>
        <Campo etiqueta="Unidad">
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              value={u.unidad}
              onChange={(e) => onCambiar({ unidad: e.target.value as UnidadMedida })}
            >
              <NativeSelectOption value="cm">cm</NativeSelectOption>
              <NativeSelectOption value="in">in</NativeSelectOption>
            </NativeSelect>
          )}
        </Campo>
      </div>

      <Campo etiqueta="Instrucciones específicas">
        {(a) => (
          <Textarea
            {...a}
            placeholder="Estabilizador, rotación, distancia desde el cuello…"
            value={u.instrucciones}
            onChange={(e) => onCambiar({ instrucciones: e.target.value })}
          />
        )}
      </Campo>
    </div>
  )
}
