import { marcaModelo } from '@/lib/pedidos'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Clock, ClipboardCopy, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { MensajeError } from '@/components/mensaje-error'
import { Badge } from '@/components/ui/badge'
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
import { useRefrescarBoveda } from '@/hooks/use-disenos'
import { useRefrescarPedido } from '@/hooks/use-pedidos'
import { crearUrlFirmada } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { ordenMedidas, textoMedidas } from '@/lib/medidas'
import { piezasEn } from '@/lib/piezas-ubicacion'
import { DIAS_PONCHADOR, diasConPonchador, type EnvioPonchador } from '@/lib/retraso'
import { supabase } from '@/lib/supabase'
import { fecha, plural } from '@/lib/texto'
import type { PartidaPedido, Pedido, UbicacionPartida } from '@/types/database'

/** El ponchador no siempre abre el enlace el mismo día: los 15 minutos de la app no le sirven. */
const DIAS_ENLACE = 7

type Props = {
  pedido: Pick<Pedido, 'id' | 'folio' | 'estado_general'>
  partida: Pick<
    PartidaPedido,
    'tipo_producto' | 'servicio' | 'marca' | 'descripcion_producto' | 'cantidad_total_piezas' | 'matriz_tallas_colores' | 'estado_arte'
  >
  ubicacion: Pick<
    UbicacionPartida,
    'id' | 'colores' | 'ubicacion' | 'ancho_solicitado' | 'alto_solicitado' | 'unidad_medida' | 'instrucciones_especificas'
  > & {
    disenos_boveda: {
      nombre_diseno: string
      imagen_referencia_path: string | null
      vigentes: { archivo_produccion_path: string | null }[]
      envios: EnvioPonchador[]
    } | null
  }
}

/** Días de espera, en rojo si ya se pasó de lo normal. */
export function EsperaPonchador({ partida, ubicacion }: Pick<Props, 'partida' | 'ubicacion'>) {
  const dias = diasConPonchador(partida.estado_arte, ubicacion.disenos_boveda?.envios)
  if (dias === null) return null
  const tarde = dias > DIAS_PONCHADOR
  return (
    <Badge
      variant="outline"
      className={tarde ? 'border-red-300 bg-red-50 text-red-800' : 'border-slate-300 bg-slate-100 text-slate-700'}
    >
      <Clock aria-hidden />
      {dias === 0 ? 'Con el ponchador desde hoy' : `Con el ponchador hace ${plural(dias, 'día')}`}
      {tarde && ' · retrasado'}
    </Badge>
  )
}

/** Regla 4.6. No aparece si el rol no puede enviarla o el arte ya tiene archivo. */
export function FichaPonchador(props: Props) {
  const { rol } = usePerfil()
  const [abierta, setAbierta] = useState(false)
  const { pedido, partida, ubicacion: u } = props
  const aplica =
    (rol === 'admin' || rol === 'encargado_taller') &&
    partida.servicio === 'bordado' &&
    partida.estado_arte !== 'listo' &&
    pedido.estado_general !== 'entregado' &&
    pedido.estado_general !== 'cancelado' &&
    u.disenos_boveda !== null &&
    !u.disenos_boveda.vigentes.some((v) => v.archivo_produccion_path)
  if (!abierta && !aplica) return null
  return (
    <>
      <Button
        variant="outline"
        className="h-11"
        aria-label={`Ficha para ponchador: ${partida.tipo_producto}, ${u.ubicacion}`}
        onClick={() => setAbierta(true)}
      >
        <Send aria-hidden />
        Ponchador
      </Button>
      {abierta && u.disenos_boveda && (
        <DialogoFicha {...props} diseno={u.disenos_boveda} onCerrar={() => setAbierta(false)} />
      )}
    </>
  )
}

function DialogoFicha({
  pedido,
  partida,
  ubicacion: u,
  diseno,
  onCerrar,
}: Props & { diseno: NonNullable<Props['ubicacion']['disenos_boveda']>; onCerrar: () => void }) {
  const refrescarPedido = useRefrescarPedido()
  const refrescarBoveda = useRefrescarBoveda()
  const [tela, setTela] = useState('')
  const [notas, setNotas] = useState('')
  const [sinCopiar, setSinCopiar] = useState(false)
  const ruta = diseno.imagen_referencia_path

  // Se pide al abrir: así, al tocar “Copiar”, Safari todavía permite usar el portapapeles.
  const enlace = useQuery({
    queryKey: ['enlace-ponchador', ruta],
    enabled: ruta !== null,
    gcTime: 0,
    staleTime: Infinity,
    networkMode: 'always',
    retry: 1,
    queryFn: async () => ({
      url: await crearUrlFirmada(ruta!, undefined, DIAS_ENLACE * 86_400),
      vence: fecha(new Date(Date.now() + DIAS_ENLACE * 86_400_000).toISOString()),
    }),
  })

  const conMedida = u.ancho_solicitado !== null || u.alto_solicitado !== null
  // PRIVACIDAD: sale del taller. Sin nombre del cliente, teléfono ni precios.
  const ficha = [
    'FICHA PARA PONCHADOR',
    `Folio: ${pedido.folio}`,
    `Prenda: ${partida.tipo_producto} (${plural(piezasEn(partida, u.colores), 'pieza')})`,
    marcaModelo(partida) && `Marca y modelo: ${marcaModelo(partida)}`,
    partida.descripcion_producto && `Descripción: ${partida.descripcion_producto}`,
    `Tela: ${tela.trim()}`,
    `Ubicación: ${u.ubicacion}`,
    `Medida exacta: ${textoMedidas(u.ancho_solicitado, u.alto_solicitado, u.unidad_medida ?? 'cm') ?? 'sin capturar'}${ordenMedidas(u.ancho_solicitado, u.alto_solicitado)}`,
    u.instrucciones_especificas && `Instrucciones: ${u.instrucciones_especificas}`,
    notas.trim() && `Notas: ${notas.trim()}`,
    enlace.data ? `Logo (el enlace vence el ${enlace.data.vence}): ${enlace.data.url}` : 'Logo: se envía por separado',
  ]
    .filter(Boolean)
    .join('\n')

  const marcar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('enviar_a_ponchador', { p_ubicacion_id: u.id, p_tela: tela.trim() })
      if (error) throw error
      return data
    },
    onSuccess: ({ reenvio }) => {
      toast.success(
        reenvio
          ? 'Ficha copiada. Se conservan los días que ya lleva con el ponchador'
          : 'Ficha copiada y marcada como enviada. Pégala en WhatsApp o en un correo',
        { duration: 8000 },
      )
      onCerrar()
    },
    onSettled: () => Promise.all([refrescarPedido(pedido.id), refrescarBoveda()]),
  })

  async function copiar() {
    try {
      await navigator.clipboard.writeText(ficha)
    } catch {
      setSinCopiar(true)
      return
    }
    marcar.mutate()
  }

  const listo = conMedida && tela.trim() !== '' && !enlace.isLoading && !enlace.isError

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !marcar.isPending && onCerrar()}>
      <DialogContent
        className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Ficha para ponchador · {pedido.folio}</DialogTitle>
          <DialogDescription>
            {partida.tipo_producto}, {u.ubicacion}. No incluye el nombre del cliente ni precios.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            void copiar()
          }}
        >
          {!conMedida && (
            <Aviso>Falta la medida exacta. Captúrala con “Editar” en este producto y vuelve a abrir la ficha.</Aviso>
          )}
          {!ruta && <Aviso>Este diseño no tiene imagen de referencia en la bóveda: tendrás que mandar el logo aparte.</Aviso>}
          {pedido.estado_general === 'cotizacion' && <Aviso>El cliente todavía no aprueba esta cotización.</Aviso>}
          {enlace.isError && (
            <div className="space-y-2">
              <MensajeError mensaje={`No se pudo crear el enlace al logo. ${mensajeError(enlace.error)}`} />
              <Button type="button" variant="outline" className="h-11" onClick={() => void enlace.refetch()}>
                Reintentar
              </Button>
            </div>
          )}

          <Campo etiqueta="Tela" ayuda="El tipo de tela cambia el ponchado.">
            {(a) => (
              <Input
                {...a}
                required
                maxLength={120}
                autoComplete="off"
                placeholder="Ej. piqué, mezclilla, gabardina, gorra rígida"
                className="h-11"
                value={tela}
                onChange={(e) => setTela(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Notas para el ponchador (opcional)">
            {(a) => <Textarea {...a} value={notas} onChange={(e) => setNotas(e.target.value)} />}
          </Campo>
          <Campo etiqueta="Así se enviará">
            {(a) => (
              <Textarea
                {...a}
                readOnly
                className="min-h-48 bg-muted text-sm break-words"
                value={ficha}
                onFocus={(e) => e.target.select()}
              />
            )}
          </Campo>

          {sinCopiar && (
            <Aviso>
              Este navegador no dejó copiar. Toca el texto de arriba, cópialo tú y después presiona “Ya la copié”.
            </Aviso>
          )}
          <MensajeError
            mensaje={
              marcar.error && !marcar.isPending
                ? `${sinCopiar ? '' : 'La ficha se copió, pero no quedó marcada como enviada. '}${mensajeError(marcar.error)}`
                : null
            }
          />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={marcar.isPending} onClick={onCerrar}>
              Cancelar
            </Button>
            {sinCopiar ? (
              <Button type="button" className="h-12" disabled={!listo || marcar.isPending} onClick={() => marcar.mutate()}>
                Ya la copié: marcar enviado
              </Button>
            ) : (
              <Button type="submit" className="h-12" disabled={!listo || marcar.isPending}>
                <ClipboardCopy aria-hidden />
                {marcar.isPending ? 'Guardando…' : enlace.isLoading ? 'Preparando enlace…' : 'Copiar y marcar enviado'}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Aviso({ children }: { children: string }) {
  return <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{children}</p>
}
