import { CircleCheckBig, PackageX, TriangleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { Button } from '@/components/ui/button'
import { useAvance, useMarcarAvance, useMotivoPausa, type Trabajo } from '@/hooks/use-taller'
import { piezasFaltantes, porRevisar, tareasDe } from '@/lib/avance-taller'
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { AvisoPiezas, DatosPrenda } from '@/pages/taller/avisos-piezas'
import { BotonEmpezar } from '@/pages/taller/boton-empezar'
import { DialogoDanados, DialogoPendiente } from '@/pages/taller/dialogos-taller'
import { TarjetaTarea } from '@/pages/taller/tarjeta-tarea'
import type { Servicio } from '@/types/database'

const TITULO: Record<Servicio, string> = {
  bordado: 'Qué hay que bordar',
  laser: 'Qué hay que grabar',
  vinil: 'Qué hay que poner',
}

/** El trabajo en el orden en que se hace: empezar, un bordado a la vez y terminar. */
export function GuiaTrabajo({ trabajo: t, enOperacion }: { trabajo: Trabajo; enOperacion: boolean }) {
  const avance = useAvance(t.id)
  const marcar = useMarcarAvance(t.id)
  const [dialogo, setDialogo] = useState<'pendiente' | 'terminar' | 'danados' | null>(null)
  const [elegida, setElegida] = useState<string | null>(null)
  const cerrar = () => setDialogo(null)
  const queHacer = useRef<HTMLElement>(null)
  const verQueHacer = () => queHacer.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const terminado = t.estado_produccion === 'terminado'
  const pausado = t.estado_produccion === 'pausado_con_problema'
  const motivo = useMotivoPausa(t.id, pausado).data
  const trabajando = enOperacion && t.estado_produccion === 'en_proceso'
  const tareas = tareasDe(t)
  const porHacer = tareas.filter((x) => !x.hecha)
  const actual = trabajando ? (porHacer.find((x) => x.id === elegida) ?? porHacer[0]) : undefined
  const faltan = nombresFaltantes(t)
  const sinLlegar = piezasFaltantes(t)

  const primeraPieza = () =>
    avance.mutate({
      cambios: { primera_pieza_verificada: true },
      aviso: t.revision === 'muestra' ? 'Muestra aprobada. Sigue con las demás' : 'Primera pieza correcta. Sigue con las demás',
    })

  return (
    <div className="space-y-5">
      <Progreso hechos={tareas.length - porHacer.length} total={tareas.length} terminado={terminado} />

      {pausado && enOperacion && (
        <div className="space-y-3 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-lg font-semibold text-red-800">
            <TriangleAlert className="size-6 shrink-0" aria-hidden />
            En pausa. Pendiente por:
          </p>
          {motivo && <p className="text-lg break-words whitespace-pre-line">{motivo}</p>}
          <BotonEmpezar pausado partidaId={t.id} producto={t.tipo_producto} onEmpezado={verQueHacer} />
        </div>
      )}

      {enOperacion && t.estado_produccion === 'en_espera' && (
        <BotonEmpezar pausado={false} partidaId={t.id} producto={t.tipo_producto} className="h-16 text-xl" onEmpezado={verQueHacer} />
      )}
      {enOperacion && <AvisoPiezas trabajo={t} editable />}

      <section ref={queHacer} aria-label={TITULO[t.servicio]} className="scroll-mt-4 space-y-3">
        <h2 className="text-xl font-semibold">{TITULO[t.servicio]}</h2>
        {tareas.length === 0 && (
          <p className="text-lg font-medium text-amber-900">No hay nada capturado. Pregunta a tienda antes de empezar.</p>
        )}
        <ol className="space-y-4">
          {tareas.map((x) => (
            <TarjetaTarea
              key={x.id}
              trabajo={t}
              tarea={x}
              actual={x === actual}
              guardando={avance.isPending}
              enOperacion={enOperacion}
              onMarcar={trabajando ? (cambios) => marcar.mutate(cambios) : undefined}
              onElegir={trabajando ? () => setElegida(x.id) : undefined}
              onPrimeraPieza={primeraPieza}
            />
          ))}
        </ol>
      </section>

      <DatosPrenda trabajo={t} />

      {trabajando && porHacer.length === 0 && (
        <section aria-label="Terminar" className="space-y-3 rounded-xl border-2 border-emerald-700 bg-card p-4">
          <p className="text-xl font-semibold">Ya está todo. Revisa las piezas y entrega.</p>
          {faltan > 0 && <p className="text-lg font-medium text-amber-900">{textoFaltantes(faltan)}. No puedes terminar sin la lista completa.</p>}
          {porRevisar(t) ? (
            <Button className="h-14 w-full text-lg" disabled={avance.isPending} onClick={primeraPieza}>
              {t.revision === 'muestra' ? 'La muestra ya se aprobó' : 'La primera pieza quedó bien'}
            </Button>
          ) : (
            <Button
              className="h-14 w-full text-lg"
              disabled={avance.isPending || marcar.isPending || faltan > 0}
              onClick={() => setDialogo('terminar')}
            >
              <CircleCheckBig aria-hidden />
              Terminar trabajo
            </Button>
          )}
        </section>
      )}

      {/* Pegada abajo mientras se recorre la guía, arriba del menú: algo puede faltar en cualquier momento. */}
      {enOperacion && (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 grid grid-cols-2 gap-2 rounded-xl border bg-card p-2 shadow-lg lg:bottom-4">
          <Button variant="outline" className="h-auto min-h-12 whitespace-normal" onClick={() => setDialogo('danados')}>
            <PackageX aria-hidden />
            <span>Productos dañados{t.merma_piezas > 0 && `: ${t.merma_piezas}`}</span>
          </Button>
          <Button
            variant="aviso"
            className="h-auto min-h-12 whitespace-normal"
            disabled={pausado}
            onClick={() => setDialogo('pendiente')}
          >
            <TriangleAlert aria-hidden />
            {pausado ? 'Ya se avisó' : 'Pendiente por…'}
          </Button>
        </div>
      )}

      <ConfirmarAccion
        abierto={dialogo === 'terminar'}
        titulo="¿Terminaste este trabajo?"
        descripcion={
          sinLlegar > 0
            ? `Anotaste que ${sinLlegar === 1 ? 'falta' : 'faltan'} ${plural(sinLlegar, 'pieza')} por llegar. Termina solo si ya no se van a hacer.`
            : t.estado_piezas !== 'completo_en_taller'
              ? 'Recepción no ha marcado las piezas completas. Termina solo si ya se hicieron todas.'
              : 'Confirma que todas las piezas están listas.'
        }
        textoConfirmar="Sí, terminé"
        destructiva={false}
        onConfirmar={() => avance.mutate({ cambios: { estado_produccion: 'terminado' }, aviso: 'Trabajo terminado' })}
        onCerrar={cerrar}
      />
      {dialogo === 'pendiente' && <DialogoPendiente trabajo={t} onCerrar={cerrar} />}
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
