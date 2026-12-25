import { useMutation } from '@tanstack/react-query'
import { Type } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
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
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { filaNombre, gruposDe, listaNombres, LISTA_SIN_AGREGAR, problemaNombres, type FilaNombre } from '@/lib/nombres'
import { admiteSolicitudes, puedeEditarPartida } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { plural } from '@/lib/texto'
import { EditorNombres } from '@/pages/pedidos/editor-nombres'
import { SolicitudesPorCapturar } from '@/pages/pedidos/solicitudes-por-capturar'

type Props = { pedido: PedidoDetalle; partida: PartidaDetalle }

export function EditarNombres(props: Props) {
  const { rol } = usePerfil()
  const [abierto, setAbierto] = useState(false)
  const conNombre = props.partida.lista_personalizacion?.length ?? 0
  if (!abierto && !puedeEditarPartida(rol, props.pedido.estado_general)) return null
  return (
    <>
      <Button
        variant="outline"
        className="h-11"
        aria-label={`Prendas con nombre: ${props.partida.tipo_producto}`}
        onClick={() => setAbierto(true)}
      >
        <Type aria-hidden />
        {conNombre > 0 ? `Con nombre: ${conNombre} de ${props.partida.cantidad_total_piezas}` : 'Prendas con nombre'}
      </Button>
      {abierto && <DialogoNombres {...props} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

function DialogoNombres({ pedido, partida, onCerrar }: Props & { onCerrar: () => void }) {
  const refrescar = useRefrescarPedido()
  // Se fija al abrir: si otra persona edita mientras tanto, la base lo detecta.
  const [antes] = useState(partida.lista_personalizacion)
  const [filas, setFilas] = useState<FilaNombre[]>(() => (antes?.length ? antes.map(filaNombre) : [filaNombre()]))
  const [pegado, setPegado] = useState('')
  const [capturadas, setCapturadas] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const grupos = gruposDe(partida.matriz_tallas_colores)

  const guardar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('guardar_lista_nombres', {
        p_partida_id: partida.id,
        p_antes: antes,
        p_lista: listaNombres(filas),
        p_solicitudes: capturadas,
      })
      if (error) throw error
      return data
    },
    onSuccess: ({ nombres, version }) => {
      toast.success(
        `Lista guardada: ${plural(nombres, 'nombre')}${version > 1 ? ` · orden v${version}. Imprime de nuevo la Hoja de Producción` : ''}`,
        { duration: 8000 },
      )
      onCerrar()
    },
    onSettled: () => refrescar(pedido.id),
  })

  function cambiar(cambios: { filas?: FilaNombre[]; pegado?: string }) {
    setError(null)
    if (cambios.filas) setFilas(cambios.filas)
    if (cambios.pegado !== undefined) setPegado(cambios.pegado)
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
            Prendas con nombre: {partida.tipo_producto} · {pedido.folio}
          </DialogTitle>
          <DialogDescription>Solo las que llevan nombre. Escríbelo tal como debe quedar.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault()
            const problema = pegado.trim() ? LISTA_SIN_AGREGAR : problemaNombres(filas)
            setError(problema)
            if (!problema) guardar.mutate()
          }}
        >
          <fieldset disabled={guardar.isPending} className="min-w-0 space-y-6">
            <EditorNombres
              filas={filas}
              grupos={grupos}
              piezas={partida.cantidad_total_piezas}
              pegado={pegado}
              onCambiar={cambiar}
            />
            <SolicitudesPorCapturar pedidoId={pedido.id} marcadas={capturadas} onCambiar={setCapturadas} />
          </fieldset>

          <div className="space-y-2">
            {partida.estado_produccion === 'terminado' && (
              <Aviso>Este producto está terminado. Al guardar regresa a “En proceso” para que el operario lo confirme.</Aviso>
            )}
            {admiteSolicitudes(pedido.estado_general) && (
              <Aviso>El pedido está en producción: la orden subirá de versión. Avisa al operario.</Aviso>
            )}
          </div>

          <MensajeError mensaje={error ?? (guardar.error && !guardar.isPending ? mensajeError(guardar.error) : null)} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={guardar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-12" disabled={guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar lista'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Aviso({ children }: { children: string }) {
  return <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{children}</p>
}
