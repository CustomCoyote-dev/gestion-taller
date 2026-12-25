import { useMutation } from '@tanstack/react-query'
import { ListPlus, Plus, Trash2, Type } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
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
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { mensajeError } from '@/lib/errores'
import { filaNombre, filasUsadas, leerPegado, problemaNombres, type FilaNombre } from '@/lib/nombres'
import { admiteSolicitudes, puedeEditarPartida, TALLAS } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { enMayusculas, plural } from '@/lib/texto'
import { SolicitudesPorCapturar } from '@/pages/pedidos/solicitudes-por-capturar'

type Props = { pedido: PedidoDetalle; partida: PartidaDetalle }

export function EditarNombres(props: Props) {
  const { rol } = usePerfil()
  const [abierto, setAbierto] = useState(false)
  if (!abierto && !puedeEditarPartida(rol, props.pedido.estado_general)) return null
  return (
    <>
      <Button
        variant="outline"
        className="h-11"
        aria-label={`Lista de nombres: ${props.partida.tipo_producto}`}
        onClick={() => setAbierto(true)}
      >
        <Type aria-hidden />
        {props.partida.lista_personalizacion?.length ? 'Editar nombres' : 'Agregar nombres'}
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
  const nombres = filasUsadas(filas).length

  const guardar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('guardar_lista_nombres', {
        p_partida_id: partida.id,
        p_antes: antes,
        p_lista: filasUsadas(filas).map((f) => ({
          texto: f.texto.trim(),
          talla: enMayusculas(f.talla) || null,
          color: enMayusculas(f.color) || null,
        })),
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

  function cambiar(nuevas: FilaNombre[]) {
    setError(null)
    setFilas(nuevas)
  }
  function cambiarFila(id: string, cambios: Partial<FilaNombre>) {
    cambiar(filas.map((f) => (f.id === id ? { ...f, ...cambios } : f)))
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
            Nombres de {partida.tipo_producto} · {pedido.folio}
          </DialogTitle>
          <DialogDescription>Escríbelos tal como deben quedar, con acentos y mayúsculas.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault()
            const problema = pegado.trim()
              ? 'Todavía no agregas la lista que pegaste. Presiona “Agregar a la lista” o bórrala'
              : problemaNombres(filas)
            setError(problema)
            if (!problema) guardar.mutate()
          }}
        >
          <fieldset disabled={guardar.isPending} className="min-w-0 space-y-6">
            <details className="rounded-md border px-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-medium">Pegar una lista completa</summary>
              <div className="space-y-3 pb-3">
                <Campo
                  etiqueta="Una persona por renglón"
                  ayuda="Solo el nombre, o “nombre, talla, color”. También puedes copiar tres columnas de Excel."
                >
                  {(a) => (
                    <Textarea
                      {...a}
                      className="min-h-28"
                      placeholder={'Ana López, M, Azul\nBeto Ruiz, L, Azul'}
                      value={pegado}
                      onChange={(e) => setPegado(e.target.value)}
                    />
                  )}
                </Campo>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={!pegado.trim()}
                  onClick={() => {
                    cambiar([...filasUsadas(filas), ...leerPegado(pegado)])
                    setPegado('')
                  }}
                >
                  <ListPlus aria-hidden />
                  Agregar a la lista
                </Button>
              </div>
            </details>

            <ul className="space-y-3">
              {filas.map((f, i) => (
                <li key={f.id} className="flex items-start gap-2 rounded-md border p-2">
                  <span className="flex h-11 w-7 shrink-0 items-center justify-end text-sm text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
                    <Input
                      aria-label={`Nombre ${i + 1}`}
                      placeholder="Nombre o texto"
                      autoComplete="off"
                      className="col-span-2 h-11 sm:col-span-1"
                      value={f.texto}
                      onChange={(e) => cambiarFila(f.id, { texto: e.target.value })}
                    />
                    <Input
                      aria-label={`Talla ${i + 1}`}
                      placeholder="Talla"
                      list="tallas-nombres"
                      autoComplete="off"
                      className="h-11 uppercase placeholder:normal-case"
                      value={f.talla}
                      onChange={(e) => cambiarFila(f.id, { talla: e.target.value })}
                    />
                    <Input
                      aria-label={`Color ${i + 1}`}
                      placeholder="Color"
                      autoComplete="off"
                      className="h-11 uppercase placeholder:normal-case"
                      value={f.color}
                      onChange={(e) => cambiarFila(f.id, { color: e.target.value })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="size-11 text-destructive"
                    aria-label={`Quitar nombre ${i + 1}`}
                    onClick={() => cambiar(filas.filter((x) => x.id !== f.id))}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
            <datalist id="tallas-nombres">
              {TALLAS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <Button type="button" variant="outline" className="h-11" onClick={() => cambiar([...filas, filaNombre()])}>
              <Plus aria-hidden />
              Agregar otro nombre
            </Button>
            <SolicitudesPorCapturar pedidoId={pedido.id} marcadas={capturadas} onCambiar={setCapturadas} />
          </fieldset>

          <div className="space-y-2">
            <p className="font-medium" aria-live="polite">
              {plural(nombres, 'nombre')} para {plural(partida.cantidad_total_piezas, 'pieza')}
            </p>
            {nombres > 0 && nombres !== partida.cantidad_total_piezas && (
              <Aviso>
                {nombres > partida.cantidad_total_piezas
                  ? 'Hay más nombres que piezas. Revisa la lista o la cantidad del producto.'
                  : 'Hay piezas sin nombre. Puedes guardarlo así si es correcto.'}
              </Aviso>
            )}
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
