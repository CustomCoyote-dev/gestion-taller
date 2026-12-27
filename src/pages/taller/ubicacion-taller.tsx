import { BotonDescargar } from '@/components/boton-descargar'
import { NumeroUbicacion } from '@/components/diagrama-producto'
import { InsigniaEtiqueta } from '@/components/insignias-pedido'
import { ListaNombres } from '@/components/lista-nombres'
import { Miniatura } from '@/components/miniatura'
import type { UbicacionTrabajo } from '@/hooks/use-taller'
import { nombreProduccion } from '@/lib/archivos'
import { tonoUbicacion } from '@/lib/colores-ubicacion'
import { ordenMedidas, textoMedidas } from '@/lib/medidas'
import { textoFaltantes } from '@/lib/nombres'
import { plural } from '@/lib/texto'
import { leerParametros, TITULO_PARAMETROS } from '@/pages/boveda/parametros'
import type { NombreLista, Servicio } from '@/types/database'

/** Lo que se necesita para trabajar en una ubicación, con el número y el color del dibujo. */
export function UbicacionTaller({
  ubicacion: u,
  numero,
  servicio,
  nombres,
  faltan,
}: {
  ubicacion: UbicacionTrabajo
  numero: number
  servicio: Servicio
  nombres: NombreLista[]
  faltan: number
}) {
  const esNombres = u.tipo === 'nombres'
  const llevaDiseno = u.tipo === 'diseno'
  const diseno = u.disenos_boveda
  const vigente = diseno?.vigentes[0]
  const ruta = llevaDiseno ? vigente?.archivo_produccion_path : null
  const imagen = vigente?.vista_previa_path ?? diseno?.imagen_referencia_path
  const medidas = textoMedidas(u.ancho_solicitado, u.alto_solicitado, u.unidad_medida)
  const hilos = [...(vigente?.secuencia_hilos ?? [])].sort((a, b) => a.orden - b.orden)
  const parametros = leerParametros(servicio, vigente?.perfil_material_parametros ?? null)

  return (
    <article className="space-y-4 rounded-lg border border-l-8 bg-card p-4" style={{ borderLeftColor: tonoUbicacion(numero).fuerte }}>
      <div>
        <h3 className="flex items-start gap-2 text-2xl font-bold">
          <NumeroUbicacion numero={numero} tipo={u.tipo} className="mt-0.5 h-8 w-9" />
          <span className="min-w-0 break-words">
            {u.ubicacion}
            {esNombres && ': nombres'}
          </span>
        </h3>
        {u.tipo === 'etiqueta' && <InsigniaEtiqueta className="my-2 px-3 py-1.5 text-lg [&>svg]:size-5!" />}
        {medidas ? (
          <p>
            <span className="text-3xl font-bold tabular-nums">{medidas}</span>
            {ordenMedidas(u.ancho_solicitado, u.alto_solicitado)}
          </p>
        ) : (
          <p className="text-lg">Sin medidas capturadas</p>
        )}
      </div>

      {u.instrucciones_especificas && (
        <div className="rounded-md bg-secondary p-3 text-lg text-secondary-foreground">
          <p className="font-semibold">{esNombres ? 'Letra e hilo' : u.tipo === 'etiqueta' ? 'Cómo es y cómo se cose' : 'Instrucciones'}</p>
          <p className="break-words whitespace-pre-line">{u.instrucciones_especificas}</p>
        </div>
      )}

      {u.tipo === 'etiqueta' && !u.instrucciones_especificas && (
        <p className="text-lg font-medium text-red-800">Sin instrucciones de la etiqueta. Pregunta al encargado cómo va.</p>
      )}

      {esNombres && (
        <div className="space-y-1">
          <h4 className="text-lg font-semibold">
            {plural(nombres.length, 'nombre')}
            {faltan > 0 && <span className="text-red-800"> · {textoFaltantes(faltan)}</span>}
          </h4>
          {nombres.length > 0 && <ListaNombres lista={nombres} ubicacion={u.ubicacion} className="text-lg" />}
        </div>
      )}

      {imagen && <Miniatura ruta={imagen} alt={`Vista de ${diseno?.nombre_diseno}`} className="h-56 w-full" />}

      {llevaDiseno && (
        <div className="space-y-1">
          <p className="text-lg font-medium break-words">
            {diseno?.nombre_diseno ?? 'Sin diseño'}
            {vigente && ` · versión ${vigente.numero_version}`}
          </p>
          {diseno && vigente && ruta ? (
            <p className="break-all">Archivo: {nombreProduccion(diseno.nombre_diseno, { ...vigente, archivo_produccion_path: ruta })}</p>
          ) : (
            <p className="font-medium text-red-800">Todavía no hay archivo vigente. Avisa al encargado.</p>
          )}
          {servicio === 'bordado' && vigente?.conteo_puntadas && (
            <p>
              Puntadas: <span className="font-semibold">{vigente.conteo_puntadas.toLocaleString('es-MX')}</span>
            </p>
          )}
        </div>
      )}

      {diseno && vigente && ruta && (
        <BotonDescargar
          variante="default"
          className="h-14 w-full text-base"
          ruta={ruta}
          nombre={nombreProduccion(diseno.nombre_diseno, { ...vigente, archivo_produccion_path: ruta })}
        >
          Descargar archivo
        </BotonDescargar>
      )}

      {llevaDiseno && servicio === 'bordado' && hilos.length > 0 && (
        <div>
          <h4 className="pb-1 text-lg font-semibold">Secuencia de hilos</h4>
          {/* En lista y no en tabla: en el teléfono cabe el nombre completo del color. */}
          <ol className="divide-y text-base">
            {hilos.map((h) => (
              <li key={h.orden} className="flex gap-3 py-2">
                <span className="w-6 shrink-0 font-semibold tabular-nums">{h.orden}</span>
                <span className="min-w-0 break-words">
                  <span className="font-semibold">{h.nombre_color || 'Sin nombre de color'}</span>
                  <span className="block">
                    {h.marca} <span className="font-semibold tabular-nums">{h.codigo_hilo}</span>
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {llevaDiseno && servicio !== 'bordado' && parametros.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-lg font-semibold">{TITULO_PARAMETROS[servicio]}</h4>
          <dl className="grid gap-2 sm:grid-cols-2">
            {parametros.map((p) => (
              <div key={p.etiqueta} className="rounded-md border p-3">
                <dt>{p.etiqueta}</dt>
                <dd className="text-xl font-bold break-words">{p.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {llevaDiseno && vigente?.notas_tecnicas && <p className="break-words whitespace-pre-line">Notas técnicas: {vigente.notas_tecnicas}</p>}
    </article>
  )
}
