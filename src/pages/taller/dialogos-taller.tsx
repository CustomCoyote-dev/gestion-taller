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
import { useAvance, useReportarProblema, type Trabajo } from '@/hooks/use-taller'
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

export function DialogoProblema({ trabajo, onCerrar }: { trabajo: Trabajo; onCerrar: () => void }) {
  const reportar = useReportarProblema(trabajo.id)
  const [motivo, setMotivo] = useState('')

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !reportar.isPending && onCerrar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">¿Qué problema hay?</DialogTitle>
          <DialogDescription className="text-base">
            El trabajo quedará en pausa y el encargado verá tu mensaje.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            reportar.mutate(motivo.trim(), { onSuccess: onCerrar })
          }}
        >
          <Campo etiqueta="Motivo">
            {(a) => (
              <Textarea
                {...a}
                autoFocus
                className="min-h-28 text-base md:text-base"
                placeholder="Ejemplo: se rompió la aguja, falta hilo azul"
                value={motivo}
                disabled={reportar.isPending}
                onChange={(e) => setMotivo(e.target.value)}
              />
            )}
          </Campo>
          <MensajeError mensaje={reportar.error && mensajeError(reportar.error)} />
          <DialogFooter className="gap-3">
            <Button type="button" variant="outline" className="h-14 text-base" disabled={reportar.isPending} onClick={onCerrar}>
              Volver
            </Button>
            <Button
              type="submit"
              variant="destructive"
              className="h-14 text-base"
              disabled={reportar.isPending || !motivo.trim()}
            >
              {reportar.isPending ? 'Enviando…' : 'Pausar y avisar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
