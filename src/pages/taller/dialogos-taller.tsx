import { useState } from 'react'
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
import { useAvance, usePendientePor, type Trabajo } from '@/hooks/use-taller'
import { mensajeError } from '@/lib/errores'
import { textoONulo } from '@/lib/texto'

export function DialogoDanados({ trabajo: t, onCerrar }: { trabajo: Trabajo; onCerrar: () => void }) {
  const avance = useAvance(t.id)
  const [piezas, setPiezas] = useState(t.merma_piezas > 0 ? String(t.merma_piezas) : '')
  const [notas, setNotas] = useState(t.notas_merma ?? '')

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !avance.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Productos dañados</DialogTitle>
          <DialogDescription className="text-base">Escribe el total de este trabajo. Usa 0 si ya no hay ninguno.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            avance.mutate(
              { cambios: { merma_piezas: Number(piezas), notas_merma: textoONulo(notas) }, aviso: 'Productos dañados guardados' },
              { onSuccess: onCerrar },
            )
          }}
        >
          <Campo etiqueta="¿Cuántos?">
            {(a) => (
              <Input
                {...a}
                type="number"
                inputMode="numeric"
                required
                min={0}
                max={999999}
                step={1}
                className="h-14 text-xl md:text-xl"
                value={piezas}
                onChange={(e) => setPiezas(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="¿Qué pasó?">
            {(a) => <Textarea {...a} className="text-base md:text-base" value={notas} onChange={(e) => setNotas(e.target.value)} />}
          </Campo>
          <DialogFooter className="gap-3">
            <Button type="button" variant="outline" className="h-14 text-base" disabled={avance.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button type="submit" className="h-14 text-base" disabled={avance.isPending}>
              {avance.isPending ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const MOTIVOS = ['Faltan piezas', 'Falta hilo o insumo', 'Duda de diseño o ubicación', 'Problema con máquina']

export function DialogoPendiente({ trabajo: t, onCerrar }: { trabajo: Trabajo; onCerrar: () => void }) {
  const avisar = usePendientePor(t.id)
  const [motivo, setMotivo] = useState('')
  const terminado = t.estado_produccion === 'terminado'
  const enviar = (pausar: boolean) => avisar.mutate({ motivo: motivo.trim(), pausar }, { onSuccess: onCerrar })
  const bloqueado = avisar.isPending || !motivo.trim()

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !avisar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Pendiente por…</DialogTitle>
          <DialogDescription className="text-base">Tienda y el administrador reciben el aviso.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div role="group" aria-label="Motivos frecuentes" className="grid grid-cols-2 gap-2">
            {MOTIVOS.map((m) => (
              <Button
                key={m}
                type="button"
                variant="outline"
                aria-pressed={motivo.startsWith(m)}
                className="h-auto min-h-14 text-base whitespace-normal"
                disabled={avisar.isPending}
                onClick={() => {
                  // Cambiar de motivo conserva el detalle que ya se escribió.
                  const previo = MOTIVOS.find((x) => motivo.startsWith(x))
                  const detalle = previo ? motivo.slice(previo.length) : motivo.trim() && `: ${motivo.trim()}`
                  setMotivo((m + detalle).slice(0, 500))
                }}
              >
                {m}
              </Button>
            ))}
          </div>
          <Campo etiqueta="Qué falta">
            {(a) => (
              <Textarea
                {...a}
                maxLength={500}
                className="min-h-24 text-base md:text-base"
                placeholder="Ejemplo: Faltan piezas: 2 gorras verdes"
                value={motivo}
                disabled={avisar.isPending}
                onChange={(e) => setMotivo(e.target.value)}
              />
            )}
          </Campo>
          <MensajeError mensaje={avisar.error && mensajeError(avisar.error)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Button type="button" className="h-14 text-base" disabled={bloqueado} onClick={() => enviar(false)}>
              {terminado ? 'Solo avisar' : 'Avisar y seguir'}
            </Button>
            <Button type="button" variant="destructive" className="h-14 text-base" disabled={bloqueado} onClick={() => enviar(true)}>
              {terminado ? 'Avisar y reabrir' : 'Avisar y pausar'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
