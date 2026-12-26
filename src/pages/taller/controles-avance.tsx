import { CircleCheckBig, Play, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { textoONulo } from '@/lib/texto'

const GRANDE = 'h-16 min-w-0 flex-1 text-lg [&_svg]:size-6'

export function ControlesAvance({ trabajo: t }: { trabajo: Trabajo }) {
  const avance = useAvance(t.id)
  const [dialogo, setDialogo] = useState<'problema' | 'terminar' | null>(null)
  const cerrar = () => setDialogo(null)
  const estado = t.estado_produccion
  const terminado = estado === 'terminado'
  const guardando = avance.isPending
  const faltan = nombresFaltantes(t)
  const verificada = (guardando ? avance.variables.cambios.primera_pieza_verificada : undefined) ?? t.primera_pieza_verificada

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">Avance</h2>

      <label className="flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border-2 bg-card p-4 text-lg font-semibold has-checked:border-emerald-600 has-checked:bg-emerald-50 has-disabled:cursor-default">
        <input
          type="checkbox"
          className="size-8 shrink-0 accent-emerald-700"
          checked={verificada}
          disabled={guardando || terminado}
          onChange={(e) =>
            avance.mutate({
              cambios: { primera_pieza_verificada: e.target.checked },
              aviso: e.target.checked ? 'Primera pieza verificada' : 'Se quitó la verificación de la primera pieza',
            })
          }
        />
        Primera pieza verificada
      </label>

      {/* La clave descarta lo escrito cuando llega un valor nuevo de la base. */}
      <Merma key={`${t.merma_piezas}|${t.notas_merma}`} trabajo={t} avance={avance} />

      {/* Una sola fila: lo que sigue y, al lado, avisar de un problema. */}
      <div className="flex gap-3">
        {!terminado &&
          (estado === 'en_proceso' ? (
            <Button
              className={`${GRANDE} bg-emerald-700 hover:bg-emerald-800`}
              disabled={guardando || !t.primera_pieza_verificada || faltan > 0}
              onClick={() => setDialogo('terminar')}
            >
              <CircleCheckBig aria-hidden />
              Terminar
            </Button>
          ) : (
            <Button
              className={GRANDE}
              disabled={guardando}
              onClick={() => avance.mutate({ cambios: { estado_produccion: 'en_proceso' }, aviso: 'Trabajo en proceso' })}
            >
              <Play aria-hidden />
              {estado === 'pausado_con_problema' ? 'Reanudar' : 'Iniciar'}
            </Button>
          ))}
        {estado !== 'pausado_con_problema' && (
          <Button variant="destructive" className={GRANDE} disabled={guardando} onClick={() => setDialogo('problema')}>
            <TriangleAlert aria-hidden />
            <span>
              <span className="sr-only">Reportar </span>Problema
            </span>
          </Button>
        )}
      </div>
      {estado === 'en_proceso' && faltan > 0 && (
        <p className="text-center text-lg">{textoFaltantes(faltan)}. No puedes terminar hasta tener la lista completa.</p>
      )}
      {estado === 'en_proceso' && !verificada && (
        <p className="text-center text-lg">Para terminar, marca primero “Primera pieza verificada”.</p>
      )}

      <ConfirmarAccion
        abierto={dialogo === 'terminar'}
        titulo="¿Terminaste este trabajo?"
        descripcion="Confirma que todas las piezas están listas."
        textoConfirmar="Sí, terminé"
        destructiva={false}
        onConfirmar={() => avance.mutate({ cambios: { estado_produccion: 'terminado' }, aviso: 'Trabajo terminado' })}
        onCerrar={cerrar}
      />
      {dialogo === 'problema' && <DialogoProblema trabajo={t} onCerrar={cerrar} />}
    </section>
  )
}

function Merma({ trabajo: t, avance }: { trabajo: Trabajo; avance: ReturnType<typeof useAvance> }) {
  const [piezas, setPiezas] = useState(String(t.merma_piezas))
  const [notas, setNotas] = useState(t.notas_merma ?? '')
  const sinCambios = Number(piezas) === t.merma_piezas && notas.trim() === (t.notas_merma ?? '')

  return (
    <Card className="p-0">
      <details open={t.merma_piezas > 0}>
        <summary className="flex min-h-14 cursor-pointer items-center px-4 text-lg font-medium">
          Merma{t.merma_piezas > 0 ? `: ${t.merma_piezas}` : ' (opcional)'}
        </summary>
        <form
          className="space-y-4 p-4 pt-2"
          onSubmit={(e) => {
            e.preventDefault()
            avance.mutate({
              cambios: { merma_piezas: Number(piezas), notas_merma: textoONulo(notas) },
              aviso: 'Merma guardada',
            })
          }}
        >
          <Campo etiqueta="Piezas dañadas">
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
          <Button type="submit" variant="outline" className="h-14 w-full text-base" disabled={avance.isPending || sinCambios}>
            Guardar merma
          </Button>
        </form>
      </details>
    </Card>
  )
}

function DialogoProblema({ trabajo, onCerrar }: { trabajo: Trabajo; onCerrar: () => void }) {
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
