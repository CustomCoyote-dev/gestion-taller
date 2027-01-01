import { CircleCheckBig, PackageX, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
  /** La que se abrió solo para consultarla: ya está hecha, o todavía no se empieza. */
  const [consultada, setConsultada] = useState<string | null>(null)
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
  // Una desplegada a la vez. Antes de empezar, la primera; ya terminado, ninguna hasta que la toquen.
  const abierta = actual ?? (trabajando ? undefined : (tareas.find((x) => x.id === consultada) ?? (terminado ? undefined : porHacer[0])))
  const faltan = nombresFaltantes(t)
  const sinLlegar = piezasFaltantes(t)
  const todoLlego = sinLlegar === 0 && t.estado_piezas === 'completo_en_taller'

  // Al marcar una se pliega y se abre la que sigue: la pantalla va con ella, o al cierre si era la última.
  const seccionTareas = useRef<HTMLOListElement>(null)
  const cierre = useRef<HTMLElement>(null)
  const idActual = actual?.id
  const anterior = useRef(idActual)
  useEffect(() => {
    if (anterior.current && anterior.current !== idActual && trabajando) {
      const sigue = idActual ? seccionTareas.current?.querySelector('[aria-current=step]') : cierre.current
      sigue?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    anterior.current = idActual
  }, [idActual, trabajando])

  const terminar = () =>
    avance.mutate(
      { cambios: { estado_produccion: 'terminado' }, aviso: 'Trabajo terminado' },
      // Arriba dice qué producto sigue.
      { onSuccess: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
    )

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
        <ol ref={seccionTareas} className="space-y-3">
          {tareas.map((x) => (
            <TarjetaTarea
              key={x.id}
              trabajo={t}
              tarea={x}
              actual={x === actual}
              abierta={x === abierta || (trabajando && x.hecha && x.id === consultada)}
              guardando={avance.isPending}
              enOperacion={enOperacion}
              onMarcar={trabajando ? (cambios) => marcar.mutate(cambios) : undefined}
              onElegir={trabajando && !x.hecha ? () => setElegida(x.id) : undefined}
              onConsultar={() => setConsultada(x.id === consultada ? null : x.id)}
              onPrimeraPieza={primeraPieza}
            />
          ))}
        </ol>
      </section>

      <DatosPrenda trabajo={t} />

      {trabajando && porHacer.length === 0 && (
        <section ref={cierre} aria-label="Terminar" className="scroll-mt-[calc(var(--alto-avisos)+1rem)] space-y-3 rounded-xl border-2 border-emerald-700 bg-card p-4">
          <p className="text-xl font-semibold">Ya está todo. Revisa las piezas y entrega.</p>
          {faltan > 0 && <p className="text-lg font-medium text-amber-900">{textoFaltantes(faltan, t.lista_personalizacion?.length ?? 0)}. No puedes terminar sin la lista completa.</p>}
          {porRevisar(t) ? (
            <Button className="h-14 w-full text-lg" disabled={avance.isPending} onClick={primeraPieza}>
              {t.revision === 'muestra' ? 'La muestra ya se aprobó' : 'La primera pieza quedó bien'}
            </Button>
          ) : (
            <Button
              className="h-14 w-full text-lg"
              disabled={avance.isPending || marcar.isPending || faltan > 0}
              // Ya se marcó todo: solo se vuelve a preguntar si falta mercancía.
              onClick={() => (todoLlego ? terminar() : setDialogo('terminar'))}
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
            : 'Recepción no ha marcado las piezas completas. Termina solo si ya se hicieron todas.'
        }
        textoConfirmar="Sí, terminé"
        destructiva={false}
        onConfirmar={terminar}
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
