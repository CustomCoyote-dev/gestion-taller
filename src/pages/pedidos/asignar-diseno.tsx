import { ImagePlus, Replace } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Miniatura } from '@/components/miniatura'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { useAsignarDiseno } from '@/hooks/use-asignar-diseno'
import { useDisenos } from '@/hooks/use-disenos'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { admiteSolicitudes, puedeAsignarDiseno } from '@/lib/pedidos'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import type { PartidaPedido, Pedido, UbicacionPartida } from '@/types/database'

type Props = {
  pedido: Pick<Pedido, 'id' | 'cliente_id' | 'estado_general'>
  partida: Pick<PartidaPedido, 'tipo_producto' | 'servicio' | 'estado_arte'>
  ubicacion: Pick<UbicacionPartida, 'id' | 'ubicacion' | 'diseno_id'>
}

/** Botón con su diálogo. No aparece si el rol no puede cambiar diseños en el estado actual. */
export function AsignarDiseno(props: Props) {
  const { rol } = usePerfil()
  const [abierto, setAbierto] = useState(false)
  // Si el pedido se congela con el diálogo abierto, se queda para poder explicarlo al guardar.
  if (!abierto && !puedeAsignarDiseno(rol, props.pedido.estado_general)) return null

  const texto = props.ubicacion.diseno_id ? 'Cambiar diseño' : 'Asignar diseño'
  return (
    <>
      <Button
        variant="outline"
        className="h-11"
        aria-label={`${texto}: ${props.partida.tipo_producto}, ${props.ubicacion.ubicacion}`}
        onClick={() => setAbierto(true)}
      >
        {props.ubicacion.diseno_id ? <Replace aria-hidden /> : <ImagePlus aria-hidden />}
        {texto}
      </Button>
      {abierto && <DialogoAsignar {...props} titulo={texto} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

function DialogoAsignar({ pedido, partida, ubicacion, titulo, onCerrar }: Props & { titulo: string; onCerrar: () => void }) {
  const disenos = useDisenos()
  const guardar = useAsignarDiseno(pedido.id, ubicacion)
  const [disenoId, setDisenoId] = useState(ubicacion.diseno_id ?? '')
  const [creando, setCreando] = useState(false)

  const opciones = (disenos.data ?? []).filter(
    (d) => d.cliente_id === pedido.cliente_id && d.tipo_servicio === partida.servicio,
  )
  const diseno = opciones.find((d) => d.id === disenoId)
  const vigente = diseno?.versiones_diseno.find((v) => v.es_vigente)
  const cambio = diseno !== undefined && disenoId !== ubicacion.diseno_id
  const servicio = ETIQUETA_SERVICIO[partida.servicio].toLowerCase()

  if (creando) {
    return (
      <FormularioDiseno
        diseno={null}
        clienteInicial={pedido.cliente_id}
        servicioInicial={partida.servicio}
        onCreado={setDisenoId}
        onCerrar={() => setCreando(false)}
      />
    )
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>
            {partida.tipo_producto} · {ubicacion.ubicacion} · {ETIQUETA_SERVICIO[partida.servicio]}
          </DialogDescription>
        </DialogHeader>

        {!disenos.data ? (
          disenos.isError ? (
            <ListaError error={disenos.error} reintentar={() => void disenos.refetch()} />
          ) : (
            <ListaCargando />
          )
        ) : (
          <form
            className="min-w-0 space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              guardar.mutate(disenoId, { onSuccess: onCerrar })
            }}
          >
            <Campo
              etiqueta="Diseño de la bóveda"
              ayuda={
                diseno
                  ? vigente
                    ? `Versión vigente: v${vigente.numero_version}${vigente.archivo_produccion_path ? '' : ' (sin archivo de producción)'}`
                    : 'Este diseño aún no tiene versión vigente. Cuando el taller la suba, aparecerá en el pedido.'
                  : opciones.length === 0
                    ? `Este cliente no tiene diseños de ${servicio}. Crea uno para asignarlo.`
                    : `Solo aparecen los diseños de ${servicio} de este cliente.`
              }
            >
              {(a) => (
                <NativeSelect
                  {...a}
                  className="h-11"
                  disabled={guardar.isPending}
                  value={disenoId}
                  onChange={(e) => setDisenoId(e.target.value)}
                >
                  {!disenoId && <OpcionTitulo>Elige un diseño</OpcionTitulo>}
                  {disenoId && !diseno && (
                    <NativeSelectOption value={disenoId} disabled>
                      {disenos.isFetching ? 'Cargando diseño…' : 'Diseño eliminado de la bóveda'}
                    </NativeSelectOption>
                  )}
                  {opciones.map((d) => (
                    <NativeSelectOption key={d.id} value={d.id}>
                      {d.nombre_diseno}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>
            {diseno && (
              <Miniatura
                ruta={vigente?.vista_previa_path ?? diseno.imagen_referencia_path}
                alt={`Vista de ${diseno.nombre_diseno}`}
                className="h-40 w-full"
              />
            )}
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={guardar.isPending}
              onClick={() => setCreando(true)}
            >
              <ImagePlus aria-hidden />
              Nuevo diseño en bóveda
            </Button>

            {cambio && partida.estado_arte === 'listo' && !vigente?.archivo_produccion_path && (
              <Aviso>
                El semáforo de diseño dice “Listo”, pero este diseño no tiene archivo de producción. Hay que actualizar el
                semáforo en el Pizarrón.
              </Aviso>
            )}
            {cambio && admiteSolicitudes(pedido.estado_general) && (
              <Aviso>
                El pedido ya está en producción. La orden subirá de versión: imprime de nuevo la Hoja de Producción y avisa
                al operario.
              </Aviso>
            )}
            <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />

            <DialogFooter>
              <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
                Cancelar
              </Button>
              <Button type="submit" className="h-11" disabled={!cambio || guardar.isPending}>
                {guardar.isPending ? 'Guardando…' : 'Guardar diseño'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Aviso({ children }: { children: string | string[] }) {
  return <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{children}</p>
}
