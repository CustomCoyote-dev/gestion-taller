import { Check, ChevronDown, CircleCheckBig, Undo2 } from 'lucide-react'
import { BotonDescargar } from '@/components/boton-descargar'
import { NumeroUbicacion, tieneVista, VistaUbicacion } from '@/components/diagrama-producto'
import { InsigniaEtiqueta } from '@/components/insignias-pedido'
import { Miniatura } from '@/components/miniatura'
import { NombreColor } from '@/components/muestra-color'
import { Button } from '@/components/ui/button'
import type { Trabajo } from '@/hooks/use-taller'
import { nombreProduccion } from '@/lib/archivos'
import { piezasPorColor, porRevisar, renglonesPiezas, type NombrePorHacer, type Tarea } from '@/lib/avance-taller'
import { tonoUbicacion } from '@/lib/colores-ubicacion'
import { FALTA_ARCHIVO } from '@/lib/etiquetas'
import { textoMedidas } from '@/lib/medidas'
import { nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { marcaModelo } from '@/lib/pedidos'
import { archivoListo, faseArchivo, PRUEBA } from '@/lib/ponchado'
import { UNITALLA } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import { cn } from '@/lib/utils'
import { CodigosMadeira, sinCodigoMadeira } from '@/pages/taller/codigos-madeira'
import { leerParametros, TITULO_PARAMETROS } from '@/pages/boveda/parametros'

/** Un bordado completo, en el orden en que se necesita: dónde va, el diseño, los códigos que falten y las piezas. */
export function TarjetaTarea({
  trabajo: t,
  tarea,
  actual,
  abierta,
  onMarcar,
  onElegir,
  onConsultar,
  onPrimeraPieza,
  guardando,
  enOperacion,
}: {
  trabajo: Trabajo
  tarea: Tarea
  /** La que se está haciendo: es la única con botones de avance. */
  actual: boolean
  /** Desplegada. Las demás son un renglón que se toca. */
  abierta: boolean
  /** Sin definir, solo se consulta. */
  onMarcar?: (cambios: Record<string, true | null>) => void
  /** Hacer esta ahora. Sin definir, tocar el renglón solo la consulta. */
  onElegir?: () => void
  onConsultar: () => void
  onPrimeraPieza: () => void
  guardando: boolean
  /** El pedido está en el taller: se pueden completar códigos aunque no se haya empezado. */
  enOperacion: boolean
}) {
  const u = tarea.ubicacion
  const diseno = u?.disenos_boveda
  const vigente = diseno?.vigentes[0]
  const ruta = vigente?.archivo_produccion_path
  const medidas = u && textoMedidas(u.ancho_solicitado, u.alto_solicitado, u.unidad_medida)
  const hilos = [...(vigente?.secuencia_hilos ?? [])].sort((a, b) => a.orden - b.orden)
  const sinCodigo = hilos.filter(sinCodigoMadeira)
  const puntadas = vigente?.conteo_puntadas ? `${vigente.conteo_puntadas.toLocaleString('es-MX')} puntadas` : null
  const parametros = leerParametros(t.servicio, vigente?.perfil_material_parametros ?? null)
  const faltan = tarea.tipo === 'nombres' ? nombresFaltantes(t) : 0
  const escritos = t.lista_personalizacion?.length ?? 0
  const nombresHechos = tarea.nombres.filter((n) => t.avance_taller[n.clave]).length
  const terminado = t.estado_produccion === 'terminado'

  const faltaArchivo = tarea.tipo === 'diseno' && !ruta
  const pendiente = tarea.hecha
    ? null
    : [
        faltaArchivo && (diseno ? FALTA_ARCHIVO[t.servicio] : 'Falta diseño'),
        tarea.tipo === 'etiqueta' && !u?.instrucciones_especificas && 'Sin instrucciones',
        tarea.sinLlegar > 0 && `${tarea.sinLlegar === 1 ? 'Falta' : 'Faltan'} ${tarea.sinLlegar} por llegar`,
        faltan > 0 && textoFaltantes(faltan, escritos),
      ]
        .filter(Boolean)
        .join(' · ')

  const deshacer = tarea.hecha && !terminado && onMarcar && (
    <Button
      variant="outline"
      className="h-12 shrink-0"
      aria-label={`Deshacer: ${tarea.titulo} todavía no está listo`}
      onClick={() =>
        onMarcar(
          // En los nombres solo se reabre el último: los demás siguen hechos.
          tarea.tipo === 'nombres' && tarea.nombres.length > 0
            ? { [tarea.nombres[tarea.nombres.length - 1].clave]: null }
            : { [tarea.clave]: null },
        )
      }
    >
      <Undo2 aria-hidden />
      Deshacer
    </Button>
  )
  const numero = <NumeroUbicacion numero={tarea.numero} tipo={tarea.tipo} className="h-8 w-9 shrink-0" />
  const listo = tarea.hecha && (
    <span className="flex items-center gap-1 font-semibold text-emerald-800">
      <CircleCheckBig className="size-5" aria-hidden />
      Listo
    </span>
  )
  const borde = { borderLeftColor: tonoUbicacion(tarea.numero).fuerte }

  if (!abierta) {
    return (
      <li
        aria-label={tarea.titulo}
        className={cn('flex items-center gap-2 rounded-xl border border-l-8 bg-card shadow-sm', tarea.hecha && 'bg-emerald-50/50 pr-2')}
        style={borde}
      >
        <button
          type="button"
          aria-expanded={false}
          className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-lg p-3 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={onElegir ?? onConsultar}
        >
          {numero}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-3">
              <span className="min-w-0 text-lg font-bold break-words">{tarea.titulo}</span>
              {listo}
              {!tarea.hecha && <span className="text-sm">{resumenPiezas(t, tarea)}</span>}
            </span>
            {pendiente && <span className="block text-sm font-medium text-amber-900">{pendiente}</span>}
            {onElegir && <span className="block font-semibold text-primary">Hacer este ahora</span>}
          </span>
          <ChevronDown className="size-6 shrink-0 text-muted-foreground" aria-hidden />
        </button>
        {deshacer}
      </li>
    )
  }

  return (
    <li
      aria-label={tarea.titulo}
      aria-current={actual ? 'step' : undefined}
      className={cn(
        'scroll-mt-[calc(var(--alto-avisos)+1rem)] space-y-4 rounded-xl border border-l-8 bg-card p-4 shadow-sm',
        actual && 'ring-2 ring-primary',
        tarea.hecha && 'bg-emerald-50/50',
      )}
      style={borde}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {numero}
        <h3 className="min-w-0 text-2xl font-bold break-words">{tarea.titulo}</h3>
        {actual && <span className="rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground">Haz este</span>}
        {listo}
        {tarea.hecha && (
          <Button variant="ghost" className="ml-auto h-11" onClick={onConsultar}>
            Ocultar
          </Button>
        )}
      </div>

      {/* En PC: el dibujo y el diseño a la izquierda; con qué se hace y el botón, a la derecha. */}
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <div
          className={cn(
            'grid min-w-0 content-start gap-4',
            tarea.tipo === 'diseno' && tieneVista(t.tipo_producto, tarea.titulo) && 'sm:grid-cols-2 lg:grid-cols-1',
          )}
        >
          <section aria-label="Dónde va" className="min-w-0 space-y-2 empty:hidden">
            <VistaUbicacion
              tipo={t.tipo_producto}
              ubicacion={tarea.titulo}
              numero={tarea.numero}
              clase={tarea.tipo}
              className="h-48 w-full rounded-md border bg-white p-1 lg:h-56"
            />
            {tarea.tipo === 'etiqueta' && <InsigniaEtiqueta className="px-3 py-1 text-base" />}
            {u?.instrucciones_especificas && (
              <p className="rounded-md bg-secondary p-3 text-lg break-words whitespace-pre-line text-secondary-foreground">
                {u.instrucciones_especificas}
              </p>
            )}
            {!tarea.hecha && tarea.tipo === 'etiqueta' && !u?.instrucciones_especificas && (
              <p className="text-lg font-medium text-amber-900">Sin instrucciones de la etiqueta. Pregunta a tienda cómo va.</p>
            )}
            {!u && !tarea.hecha && <p className="text-lg font-medium text-amber-900">Falta decir dónde van. Pregunta a tienda.</p>}
            {tarea.tipo !== 'diseno' && medidas && <p className="text-lg font-semibold">{medidas}</p>}
          </section>

          {tarea.tipo === 'diseno' && (
            <section aria-label="Diseño" className="min-w-0 space-y-2 text-lg">
              <Miniatura
                ruta={vigente?.vista_previa_path ?? diseno?.imagen_referencia_path ?? null}
                alt={`Diseño ${diseno?.nombre_diseno ?? ''}`}
                className="h-48 w-full lg:h-56"
              />
              <p className="break-words">{diseno?.nombre_diseno ?? (u?.diseno_por_enviar ? 'El cliente aún no envía el diseño' : 'Sin diseño')}</p>
              {(medidas || puntadas) && <p className="font-semibold">{[medidas, puntadas].filter(Boolean).join(' · ')}</p>}
              {diseno && vigente && ruta ? (
                <>
                  {/* Una corrección puede subirse con el pedido ya en el taller. */}
                  {!archivoListo(vigente) && (
                    <p className="font-medium text-amber-900">
                      {faseArchivo(vigente) === 'por_probar'
                        ? `${PRUEBA[t.servicio].falta}: la v${vigente.numero_version} todavía no se aprueba.`
                        : `El cliente todavía no aprueba la v${vigente.numero_version}.`}
                    </p>
                  )}
                  <BotonDescargar
                    className="h-14 w-full text-lg"
                    ruta={ruta}
                    nombre={nombreProduccion(diseno.nombre_diseno, { ...vigente, archivo_produccion_path: ruta })}
                  >
                    Descargar diseño
                  </BotonDescargar>
                </>
              ) : (
                <p className="font-medium text-amber-900">{FALTA_ARCHIVO[t.servicio]}. Súbelo en la Bóveda o avisa con “Pendiente por…”.</p>
              )}
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {t.servicio === 'bordado' && hilos.length > 0 && (
            <div>
              <h4 className="pb-1 font-semibold">Secuencia de bordado</h4>
              <ol className="flex flex-wrap gap-2">
                {hilos.map((h) => (
                  <li key={h.orden} className="flex min-w-0 gap-2 rounded-md border bg-card px-3 py-2">
                    <span className="font-bold tabular-nums">{h.orden}</span>
                    <span className="min-w-0 break-words">
                      <span className="font-semibold">{h.nombre_color || 'Sin nombre de color'}</span>{' '}
                      <span className="tabular-nums">
                        {h.marca} {h.codigo_hilo}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {t.servicio !== 'bordado' && parametros.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold">{TITULO_PARAMETROS[t.servicio]}</h4>
              <dl className="grid gap-2 sm:grid-cols-2">
                {parametros.map((p) => (
                  <div key={p.etiqueta} className="rounded-md border bg-card p-3">
                    <dt>{p.etiqueta}</dt>
                    <dd className="text-xl font-bold break-words">{p.valor}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {vigente?.notas_tecnicas && <p className="break-words whitespace-pre-line">Notas técnicas: {vigente.notas_tecnicas}</p>}
          {!tarea.hecha && t.servicio === 'bordado' && enOperacion && vigente && sinCodigo.length > 0 && (
            <CodigosMadeira partidaId={t.id} versionId={vigente.id} hilos={sinCodigo} />
          )}

          <section aria-label="Piezas" className="space-y-1 text-lg">
            <Piezas trabajo={t} tarea={tarea} />
            {tarea.sinLlegar > 0 && !tarea.hecha && (
              <p className="font-medium text-amber-900">
                {tarea.sinLlegar === tarea.piezas ? 'Todavía no llegan' : `${tarea.sinLlegar === 1 ? 'Falta' : 'Faltan'} ${tarea.sinLlegar} por llegar`}
              </p>
            )}
          </section>

          {faltan > 0 && (
            <p className="text-lg font-medium text-amber-900">{textoFaltantes(faltan, escritos)}. Tienda tiene que mandar la lista completa.</p>
          )}

          {/* Solo si un administrador la pidió. Va una sola vez, en el primer bordado. */}
          {actual && onMarcar && porRevisar(t) ? (
            <div className="space-y-3 rounded-md border bg-secondary p-3">
              <p className="text-lg">
                <span className="font-semibold">Haz solo una pieza</span>{' '}
                {t.revision === 'muestra'
                  ? 'de muestra y enséñasela a tienda o a un administrador. Espera a que el cliente la apruebe.'
                  : 'y compárala: lugar, medida, colores y ortografía.'}
              </p>
              <Button className="h-14 w-full text-lg" disabled={guardando} onClick={onPrimeraPieza}>
                <Check aria-hidden />
                {t.revision === 'muestra' ? 'La muestra ya se aprobó' : 'La primera quedó bien'}
              </Button>
            </div>
          ) : (
            <>
              {tarea.nombres.length > 0 && (
                <div className="space-y-2">
                  <p className="flex justify-between gap-3 text-lg font-semibold">
                    <span>Hazlos uno por uno</span>
                    <span className="tabular-nums">
                      {nombresHechos} de {tarea.nombres.length}
                    </span>
                  </p>
                  <ul aria-label="Nombres" className="grid gap-2 sm:grid-cols-2">
                    {tarea.nombres.map((n) => (
                      <Nombre
                        key={n.clave}
                        nombre={n}
                        lugar={tarea.titulo}
                        hecho={t.avance_taller[n.clave] === true}
                        onCambiar={actual && onMarcar ? (hecho) => onMarcar({ [n.clave]: hecho || null }) : undefined}
                      />
                    ))}
                  </ul>
                </div>
              )}
              {actual && onMarcar && tarea.tipo !== 'nombres' && (
                <Button className="h-14 w-full text-lg" onClick={() => onMarcar({ [tarea.clave]: true })}>
                  <Check aria-hidden />
                  {tarea.titulo}: {textoListo(tarea)}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {deshacer}
    </li>
  )
}

/** Para el renglón plegado. */
function resumenPiezas(t: Trabajo, tarea: Tarea): string {
  if (tarea.tipo === 'nombres') {
    const hechos = tarea.nombres.filter((n) => t.avance_taller[n.clave]).length
    return `${hechos} de ${plural(tarea.nombres.length, 'nombre')}`
  }
  return tarea.ubicacion?.colores ? `Solo en ${plural(tarea.piezas, 'pieza')}` : plural(tarea.piezas, 'pieza')
}

function textoListo({ piezas, sinLlegar, ubicacion }: Tarea): string {
  if (sinLlegar === piezas) return 'listo'
  if (sinLlegar > 0) return `listo en las ${piezas - sinLlegar} que hay`
  return ubicacion?.colores ? `listo en las ${piezas}` : 'listo en todas'
}

/** En cuáles piezas va, por color y talla. Los nombres dicen de qué color es la prenda. */
function Piezas({ trabajo: t, tarea }: { trabajo: Trabajo; tarea: Tarea }) {
  const total = t.cantidad_total_piezas
  if (tarea.tipo !== 'nombres') {
    const colores = tarea.ubicacion?.colores ?? null
    const grupos = piezasPorColor(renglonesPiezas(t.matriz_tallas_colores, total), colores)
    return (
      <div className="space-y-1">
        <p className="text-xl font-bold">
          {colores ? `Solo en ${plural(tarea.piezas, 'pieza')}` : total === 1 ? 'En la única pieza' : `En las ${total} piezas`}
          {marcaModelo(t) && ` · ${marcaModelo(t)}`}
        </p>
        <ul className="space-y-1 empty:hidden">
          {grupos
            .filter((g) => g.color || g.tallas.length > 0)
            .map((g) => (
              <li key={g.color ?? ''} className="flex flex-wrap items-center gap-x-3">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="font-bold tabular-nums">{g.cantidad}</span>
                  {g.color && <NombreColor color={g.color} />}
                </span>
                {g.tallas.map((x) => (
                  <span key={x.talla} className="tabular-nums">
                    {x.talla}: <span className="font-semibold">{x.cantidad}</span>
                  </span>
                ))}
              </li>
            ))}
        </ul>
      </div>
    )
  }
  const porColor = new Map<string, number>()
  for (const n of tarea.nombres) if (n.color) porColor.set(n.color, (porColor.get(n.color) ?? 0) + 1)
  return (
    <div>
      <p className="text-xl font-bold">
        {tarea.nombres.length < total ? 'Solo en ' : 'En '}
        {plural(tarea.nombres.length, 'pieza')}, cada una con su nombre
      </p>
      <ul className="flex flex-wrap gap-x-4 font-medium empty:hidden">
        {[...porColor].map(([color, n]) => (
          <li key={color} className="flex items-center gap-1.5">
            <span className="tabular-nums">{n}</span>
            <NombreColor color={color} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function Nombre({
  nombre: n,
  lugar,
  hecho,
  onCambiar,
}: {
  nombre: NombrePorHacer
  lugar: string
  hecho: boolean
  onCambiar?: (hecho: boolean) => void
}) {
  return (
    <li>
      <label
        className={cn(
          'flex min-h-14 items-center gap-3 rounded-md border bg-card px-3 py-2',
          onCambiar && 'cursor-pointer',
          hecho && 'border-emerald-300 bg-emerald-50',
        )}
      >
        <input
          type="checkbox"
          className="size-7 shrink-0 accent-emerald-700"
          checked={hecho}
          disabled={!onCambiar}
          onChange={(e) => onCambiar?.(e.target.checked)}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-bold break-words whitespace-pre-wrap">{n.texto}</span>
          <span className="flex flex-wrap gap-x-3 empty:hidden">
            {n.color && <NombreColor color={n.color} />}
            {n.talla && n.talla !== UNITALLA && <span>Talla {n.talla}</span>}
            {n.ubicacion && n.ubicacion !== lugar && <span className="font-semibold">Va en: {n.ubicacion}</span>}
            {n.falta && <span className="font-medium text-amber-900">La prenda no ha llegado</span>}
          </span>
        </span>
      </label>
    </li>
  )
}
