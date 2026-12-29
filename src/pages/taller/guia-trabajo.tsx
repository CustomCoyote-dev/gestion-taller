import { CircleCheckBig, PackageX, Play, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { Button } from '@/components/ui/button'
import { useAvance, useMarcarAvance, useMotivoPausa, type Trabajo } from '@/hooks/use-taller'
import { piezasContadas, piezasFaltantes, tareasDe } from '@/lib/avance-taller'
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { ConteoPiezas } from '@/pages/taller/conteo-piezas'
import { DialogoDanados, DialogoProblema } from '@/pages/taller/dialogos-taller'
import { TarjetaTarea } from '@/pages/taller/tarjeta-tarea'
import type { Servicio } from '@/types/database'

const TITULO: Record<Servicio, string> = {
  bordado: 'Qué hay que bordar',
  laser: 'Qué hay que grabar',
  vinil: 'Qué hay que poner',
}

/** El trabajo en el orden en que se hace: contar las piezas, un bordado a la vez y terminar. */
export function GuiaTrabajo({ trabajo: t, enOperacion }: { trabajo: Trabajo; enOperacion: boolean }) {
  const avance = useAvance(t.id)
  const marcar = useMarcarAvance(t.id)
  const [dialogo, setDialogo] = useState<'problema' | 'terminar' | 'danados' | null>(null)
  const [elegida, setElegida] = useState<string | null>(null)
  const cerrar = () => setDialogo(null)

  const terminado = t.estado_produccion === 'terminado'
  const pausado = t.estado_produccion === 'pausado_con_problema'
  const motivo = useMotivoPausa(t.id, pausado).data
  const contadas = piezasContadas(t)
  const trabajando = enOperacion && !terminado && !pausado && contadas
  const tareas = tareasDe(t)
  const porHacer = tareas.filter((x) => !x.hecha)
  const actual = trabajando ? (porHacer.find((x) => x.id === elegida) ?? porHacer[0]) : undefined
  const faltan = nombresFaltantes(t)
  const sinLlegar = piezasFaltantes(t)

  const primeraPieza = () =>
    avance.mutate({
      cambios: { primera_pieza_verificada: true, ...(t.estado_produccion === 'en_espera' && { estado_produccion: 'en_proceso' }) },
      aviso: 'Primera pieza correcta. Sigue con las demás',
    })

  return (
    <div className="space-y-5">
      <Progreso hechos={(contadas ? 1 : 0) + tareas.length - porHacer.length} total={tareas.length + 1} terminado={terminado} />

      {pausado && enOperacion && (
        <div className="space-y-3 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-lg font-semibold text-red-800">
            <TriangleAlert className="size-6 shrink-0" aria-hidden />
            En pausa por un problema
          </p>
          {motivo && <p className="text-lg break-words whitespace-pre-line">{motivo}</p>}
          <Button
            className="h-14 w-full text-lg"
            disabled={avance.isPending}
            onClick={() => avance.mutate({ cambios: { estado_produccion: 'en_proceso' }, aviso: 'Trabajo en proceso' })}
          >
            <Play aria-hidden />
            Reanudar trabajo
          </Button>
        </div>
      )}

      <ConteoPiezas trabajo={t} editable={enOperacion && !terminado && !pausado} />

      <section aria-label="Bordados" className="space-y-3">
        <h2 className="text-xl font-semibold">{TITULO[t.servicio]}</h2>
        {tareas.length === 0 && (
          <p className="text-lg font-medium text-red-800">No hay nada capturado. Pregunta al encargado antes de empezar.</p>
        )}
        <ol className="space-y-4">
          {tareas.map((x) => (
            <TarjetaTarea
              key={x.id}
              trabajo={t}
              tarea={x}
              actual={x === actual}
              guardando={avance.isPending}
              onMarcar={trabajando ? (cambios) => marcar.mutate(cambios) : undefined}
              onElegir={trabajando ? () => setElegida(x.id) : undefined}
              onPrimeraPieza={primeraPieza}
            />
          ))}
        </ol>
      </section>

      {trabajando && porHacer.length === 0 && (
        <section aria-label="Terminar" className="space-y-3 rounded-xl border-2 border-emerald-700 bg-card p-4">
          <p className="text-xl font-semibold">Ya está todo. Revisa las piezas y entrega.</p>
          {faltan > 0 && <p className="text-lg font-medium text-red-800">{textoFaltantes(faltan)}. No puedes terminar sin la lista completa.</p>}
          {!t.primera_pieza_verificada ? (
            <Button className="h-14 w-full text-lg" disabled={avance.isPending} onClick={primeraPieza}>
              La primera pieza quedó bien
            </Button>
          ) : (
            <Button
              className="h-14 w-full bg-emerald-700 text-lg hover:bg-emerald-800"
              disabled={avance.isPending || marcar.isPending || faltan > 0}
              onClick={() => setDialogo('terminar')}
            >
              <CircleCheckBig aria-hidden />
              Terminar trabajo
            </Button>
          )}
        </section>
      )}

      {/* Siempre a la mano: un problema puede salir en cualquier momento. */}
      {enOperacion && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-auto min-h-12 whitespace-normal" onClick={() => setDialogo('danados')}>
            <PackageX aria-hidden />
            <span>Productos dañados{t.merma_piezas > 0 && `: ${t.merma_piezas}`}</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto min-h-12 whitespace-normal text-destructive"
            disabled={pausado}
            onClick={() => setDialogo('problema')}
          >
            <TriangleAlert aria-hidden />
            {pausado ? 'Problema reportado' : 'Reportar problema'}
          </Button>
        </div>
      )}

      <ConfirmarAccion
        abierto={dialogo === 'terminar'}
        titulo="¿Terminaste este trabajo?"
        descripcion={
          sinLlegar > 0
            ? `Anotaste que ${sinLlegar === 1 ? 'falta' : 'faltan'} ${plural(sinLlegar, 'pieza')} por llegar. Termina solo si ya no se van a hacer.`
            : 'Confirma que todas las piezas están listas.'
        }
        textoConfirmar="Sí, terminé"
        destructiva={false}
        onConfirmar={() => avance.mutate({ cambios: { estado_produccion: 'terminado' }, aviso: 'Trabajo terminado' })}
        onCerrar={cerrar}
      />
      {dialogo === 'problema' && <DialogoProblema trabajo={t} onCerrar={cerrar} />}
      {dialogo === 'danados' && <DialogoDanados trabajo={t} onCerrar={cerrar} />}
    </div>
  )
}

function Progreso({ hechos, total, terminado }: { hechos: number; total: number; terminado: boolean }) {
  const texto = terminado ? 'Trabajo terminado' : `${hechos} de ${total} listos`
  return (
    <div className="space-y-1">
      <p className="font-medium tabular-nums">{texto}</p>
      <div
        role="progressbar"
        aria-label="Avance"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={hechos}
        aria-valuetext={texto}
        className="flex gap-1.5"
      >
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn('h-3 flex-1 rounded-full', i < hechos ? 'bg-emerald-600' : 'bg-slate-200')} />
        ))}
      </div>
    </div>
  )
}
