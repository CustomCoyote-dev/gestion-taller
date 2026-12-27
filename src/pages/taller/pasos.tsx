import { Check, ChevronDown, CircleCheckBig, PackageX, Play, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ConfirmarAccion } from '@/components/confirmar-accion'
import { ListaNombres } from '@/components/lista-nombres'
import { Miniatura } from '@/components/miniatura'
import { NombreColor } from '@/components/muestra-color'
import { Button } from '@/components/ui/button'
import { useAvance, type Trabajo } from '@/hooks/use-taller'
import { ETIQUETA_ARTE, ETIQUETA_PIEZAS } from '@/lib/etiquetas'
import { nombresAlDia, nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { ubicacionNombres } from '@/lib/pedidos'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { DialogoDanados, DialogoProblema } from '@/pages/taller/dialogos-taller'
import { UbicacionTaller } from '@/pages/taller/ubicacion-taller'
import type { MatrizTallasColores } from '@/types/database'

const GRANDE = 'h-14 w-full text-lg [&_svg]:size-6'
const TOTAL = 4

/**
 * Los dos primeros pasos son un apoyo de quien trabaja: se recuerdan en este equipo, no en la base.
 * Al cambiar la versión de la orden se piden otra vez, porque lo revisado pudo cambiar.
 */
function usePasosLocales(clave: string) {
  const [hechos, setHechos] = useState<number[]>(() => {
    try {
      const guardado: unknown = JSON.parse(localStorage.getItem(clave) ?? '[]')
      return Array.isArray(guardado) ? guardado.filter((n) => typeof n === 'number') : []
    } catch {
      return []
    }
  })
  function marcar(paso: number, hecho: boolean) {
    const nuevos = hecho ? [...hechos.filter((n) => n !== paso), paso] : hechos.filter((n) => n !== paso)
    setHechos(nuevos)
    try {
      localStorage.setItem(clave, JSON.stringify(nuevos))
    } catch {
      // Sin almacenamiento, vale mientras la pantalla siga abierta.
    }
  }
  return [hechos, marcar] as const
}

/** Lista de pasos: uno abierto a la vez, y al completarlo se abre el que sigue. */
export function PasosTrabajo({ trabajo: t, enOperacion }: { trabajo: Trabajo; enOperacion: boolean }) {
  const avance = useAvance(t.id)
  const [locales, marcar] = usePasosLocales(`taller:${t.id}:v${t.pedidos.version_orden}`)
  const [dialogo, setDialogo] = useState<'problema' | 'terminar' | 'danados' | null>(null)
  const cerrar = () => setDialogo(null)

  const terminado = t.estado_produccion === 'terminado'
  const pausado = t.estado_produccion === 'pausado_con_problema'
  const verificada = t.primera_pieza_verificada
  // Con la primera pieza verificada, lo anterior ya se hizo, aunque fuera en otro equipo.
  const hechos = [locales.includes(1) || verificada || terminado, locales.includes(2) || verificada || terminado, verificada, terminado]
  const siguiente = hechos.indexOf(false) + 1
  // `null`: el que toca. 0: ninguno.
  const [elegido, setElegido] = useState<number | null>(null)
  const abierto = elegido ?? (pausado ? TOTAL : siguiente)
  const cuantos = hechos.filter(Boolean).length

  const faltan = nombresFaltantes(t)
  const nombres = nombresAlDia(t)
  const sinArchivo = t.ubicaciones_partida.filter(
    (u) => u.tipo === 'diseno' && !u.disenos_boveda?.vigentes[0]?.archivo_produccion_path,
  ).length
  const faltaEnPiezas = t.estado_piezas !== 'completo_en_taller' && `Piezas: ${ETIQUETA_PIEZAS[t.estado_piezas].toLowerCase()}`
  const faltaEnDisenos = [
    t.estado_arte !== 'listo' && `Diseño: ${ETIQUETA_ARTE[t.estado_arte].toLowerCase()}`,
    sinArchivo > 0 && `Sin archivo en ${plural(sinArchivo, 'ubicación', 'ubicaciones')}`,
    faltan > 0 && textoFaltantes(faltan),
  ]
    .filter(Boolean)
    .join(' · ')

  const propsPaso = (numero: number) => ({
    numero,
    hecho: hechos[numero - 1],
    abierto: abierto === numero,
    onAlternar: () => setElegido(abierto === numero ? 0 : numero),
  })
  const completar = (paso: number) => {
    marcar(paso, true)
    setElegido(null)
  }

  return (
    <section aria-label="Pasos del trabajo" className="space-y-3">
      <div className="space-y-2">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-xl font-semibold">{terminado ? 'Trabajo terminado' : 'Pasos'}</span>
          <span className="font-medium tabular-nums">
            {cuantos} de {TOTAL} pasos
          </span>
        </p>
        <div
          role="progressbar"
          aria-label="Avance"
          aria-valuemin={0}
          aria-valuemax={TOTAL}
          aria-valuenow={cuantos}
          aria-valuetext={`${cuantos} de ${TOTAL} pasos`}
          className="flex gap-1.5"
        >
          {hechos.map((hecho, i) => (
            <span key={i} className={cn('h-3 flex-1 rounded-full', hecho ? 'bg-emerald-600' : 'bg-slate-200')} />
          ))}
        </div>
      </div>

      <Paso {...propsPaso(1)} titulo="Revisar prendas / piezas" pendiente={!terminado && faltaEnPiezas}>
        {t.foto_producto_path && (
          <Miniatura ruta={t.foto_producto_path} alt={`Foto de ${t.tipo_producto}`} className="h-56 w-full" />
        )}
        {t.descripcion_producto && <p className="text-lg break-words whitespace-pre-line">{t.descripcion_producto}</p>}
        <Desglose matriz={t.matriz_tallas_colores} total={t.cantidad_total_piezas} />
        {t.notas_recepcion && (
          <div
            className={cn(
              'rounded-md border p-3',
              faltaEnPiezas ? 'border-red-300 bg-red-50 text-red-800' : 'bg-secondary text-secondary-foreground',
            )}
          >
            <p className="font-semibold">Notas de recepción</p>
            <p className="break-words whitespace-pre-line">{t.notas_recepcion}</p>
          </div>
        )}
        {enOperacion && !hechos[0] && (
          <Button className={GRANDE} onClick={() => completar(1)}>
            <Check aria-hidden />
            Piezas revisadas
          </Button>
        )}
      </Paso>

      <Paso {...propsPaso(2)} titulo="Preparar diseños / archivos" pendiente={!terminado && faltaEnDisenos}>
        {/* Pedidos de antes: los demás la llevan en su ubicación. */}
        {nombres.length > 0 && !ubicacionNombres(t.ubicaciones_partida) && (
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">Nombres ({nombres.length})</h3>
            <ListaNombres lista={nombres} className="text-lg" />
            <p className="text-lg font-medium text-red-800">Falta decir dónde van. Pregunta al encargado.</p>
          </div>
        )}
        {t.ubicaciones_partida.length === 0 && (
          <p className="text-lg font-medium text-red-800">No hay ubicaciones capturadas. Pregunta al encargado antes de empezar.</p>
        )}
        {t.ubicaciones_partida.map((u, i) => (
          <UbicacionTaller key={u.id} ubicacion={u} numero={i + 1} servicio={t.servicio} nombres={nombres} faltan={faltan} />
        ))}
        {enOperacion && !hechos[1] && (
          <Button className={GRANDE} onClick={() => completar(2)}>
            <Check aria-hidden />
            Diseños preparados
          </Button>
        )}
      </Paso>

      <Paso {...propsPaso(3)} titulo="Verificar primera pieza">
        <p className="text-lg">Haz una pieza y compárala con el diseño: medidas, lugar, colores y ortografía.</p>
        {enOperacion && !terminado && (
          <Button
            variant={verificada ? 'outline' : 'default'}
            className={GRANDE}
            disabled={avance.isPending}
            onClick={() =>
              avance.mutate(
                {
                  cambios: { primera_pieza_verificada: !verificada },
                  aviso: verificada ? 'Se quitó la verificación de la primera pieza' : 'Primera pieza verificada',
                },
                { onSuccess: () => setElegido(null) },
              )
            }
          >
            {!verificada && <Check aria-hidden />}
            {verificada ? 'Quitar verificación' : 'Primera pieza verificada'}
          </Button>
        )}
      </Paso>

      <Paso {...propsPaso(4)} titulo="Finalizar producción" pendiente={pausado && 'En pausa por un problema'}>
        {terminado && <p className="text-lg">Todas las piezas están listas.</p>}
        {enOperacion &&
          !terminado &&
          (t.estado_produccion === 'en_proceso' ? (
            <>
              <Button
                className={`${GRANDE} bg-emerald-700 hover:bg-emerald-800`}
                disabled={avance.isPending || !verificada || faltan > 0}
                onClick={() => setDialogo('terminar')}
              >
                <CircleCheckBig aria-hidden />
                Marcar terminado
              </Button>
              {faltan > 0 && (
                <p className="text-lg font-medium text-red-800">
                  {textoFaltantes(faltan)}. No puedes terminar hasta tener la lista completa.
                </p>
              )}
              {!verificada && <p className="text-lg font-medium text-red-800">Falta verificar la primera pieza.</p>}
            </>
          ) : (
            <Button
              className={GRANDE}
              disabled={avance.isPending}
              onClick={() => avance.mutate({ cambios: { estado_produccion: 'en_proceso' }, aviso: 'Trabajo en proceso' })}
            >
              <Play aria-hidden />
              {pausado ? 'Reanudar trabajo' : 'Iniciar trabajo'}
            </Button>
          ))}
      </Paso>

      {/* Siempre a la mano: un problema puede salir en cualquier paso. */}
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
        descripcion="Confirma que todas las piezas están listas."
        textoConfirmar="Sí, terminé"
        destructiva={false}
        onConfirmar={() =>
          avance.mutate(
            { cambios: { estado_produccion: 'terminado' }, aviso: 'Trabajo terminado' },
            { onSuccess: () => setElegido(null) },
          )
        }
        onCerrar={cerrar}
      />
      {dialogo === 'problema' && <DialogoProblema trabajo={t} onCerrar={cerrar} />}
      {dialogo === 'danados' && <DialogoDanados trabajo={t} onCerrar={cerrar} />}
    </section>
  )
}

function Paso({
  numero,
  titulo,
  hecho,
  abierto,
  pendiente,
  onAlternar,
  children,
}: {
  numero: number
  titulo: string
  hecho: boolean
  abierto: boolean
  /** Lo que falta, en rojo. */
  pendiente?: string | false
  onAlternar: () => void
  children: ReactNode
}) {
  return (
    <div className={cn('rounded-xl border bg-card shadow-sm', hecho && !pendiente && 'border-emerald-300 bg-emerald-50/50')}>
      <h2>
        <button
          type="button"
          aria-expanded={abierto}
          className="flex min-h-16 w-full items-center gap-3 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={onAlternar}
        >
          <span
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-lg font-bold',
              hecho ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-400 text-slate-700',
            )}
          >
            {hecho ? <Check className="size-6" strokeWidth={3} aria-label="Hecho" /> : numero}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold">{titulo}</span>
            {pendiente && <span className="block text-sm font-medium break-words text-red-800">{pendiente}</span>}
          </span>
          <ChevronDown className={cn('size-6 shrink-0 text-muted-foreground', abierto && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      {abierto && <div className="space-y-4 px-4 pb-4">{children}</div>}
    </div>
  )
}

/** Bloques que se acomodan al ancho: en un celular no hay tabla que se corte. */
function Desglose({ matriz, total }: { matriz: MatrizTallasColores | null; total: number }) {
  if (!Array.isArray(matriz) || matriz.length === 0) {
    return (
      <p className="text-lg">
        Cantidad: <span className="text-2xl font-bold tabular-nums">{total}</span>
      </p>
    )
  }
  return (
    <ul aria-label="Piezas por color y talla" className="space-y-3">
      {matriz.map((fila, i) => {
        const tallas = TALLAS.filter((t) => Number(fila[t]) > 0)
        return (
          <li key={i} className="space-y-2 rounded-md border p-3">
            <p className="flex flex-wrap justify-between gap-2 text-lg font-semibold">
              <NombreColor color={String(fila.color ?? '')} className="size-7" />
              <span>{plural([...tallas, UNITALLA].reduce((suma, t) => suma + (Number(fila[t]) || 0), 0), 'pieza')}</span>
            </p>
            <ul className="flex flex-wrap gap-2 empty:hidden">
              {tallas.map((t) => (
                <li key={t} className="flex items-baseline gap-2 rounded-md bg-secondary px-3 py-2">
                  <span>{t}</span>
                  <span className="text-2xl font-bold tabular-nums">{fila[t]}</span>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}
