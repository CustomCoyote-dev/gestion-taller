import { ExternalLink, SearchX, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { BotonDescargar } from '@/components/boton-descargar'
import { DiagramaProducto, NumeroUbicacion } from '@/components/diagrama-producto'
import { EncabezadoDetalle } from '@/components/encabezado-detalle'
import { FechaCompromiso, InsigniaEtiqueta, InsigniaPrioridad, InsigniaProduccion } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { ListaNombres } from '@/components/lista-nombres'
import { MenuUsuario } from '@/components/menu-usuario'
import { nombresAlDia, nombresFaltantes, textoFaltantes } from '@/lib/nombres'
import { ubicacionNombres } from '@/lib/pedidos'
import { NombreColor } from '@/components/muestra-color'
import { Miniatura } from '@/components/miniatura'
import { PantallaMensaje } from '@/components/pantalla-mensaje'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePerfil } from '@/contexts/auth-context'
import { nombreCliente } from '@/hooks/use-clientes'
import { useClientesDeMisPartidas, useTrabajo, type Trabajo, type UbicacionTrabajo } from '@/hooks/use-taller'
import { nombreProduccion } from '@/lib/archivos'
import { ESTADOS_OPERATIVOS } from '@/lib/cola'
import { ETIQUETA_ARTE, ETIQUETA_ESTACION, ETIQUETA_ESTADO, ETIQUETA_PIEZAS } from '@/lib/etiquetas'
import { ordenMedidas, textoMedidas } from '@/lib/medidas'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import { leerParametros, TITULO_PARAMETROS } from '@/pages/boveda/parametros'
import { ControlesAvance } from '@/pages/taller/controles-avance'
import type { MatrizTallasColores, NombreLista, Servicio } from '@/types/database'

export default function PaginaTrabajo() {
  const { id = '' } = useParams()
  const trabajo = useTrabajo(id)

  if (trabajo.data === undefined) {
    return trabajo.isError ? (
      <ListaError error={trabajo.error} reintentar={() => void trabajo.refetch()} />
    ) : (
      <ListaCargando />
    )
  }
  if (trabajo.data === null) {
    return (
      <PantallaMensaje
        icono={SearchX}
        titulo="Este trabajo no está disponible"
        acciones={
          <Button asChild className="h-12 px-6">
            <Link to="/taller">Ver mis trabajos</Link>
          </Button>
        }
      >
        Puede haberse asignado a otra persona o eliminado.
      </PantallaMensaje>
    )
  }
  return <DetalleTrabajo key={id} trabajo={trabajo.data} />
}

function DetalleTrabajo({ trabajo: t }: { trabajo: Trabajo }) {
  const esOperario = usePerfil().rol === 'operario'
  const clientes = useClientesDeMisPartidas()
  const pedido = t.pedidos
  const cliente = clientes.data?.[pedido.id]
  const enOperacion = (ESTADOS_OPERATIVOS as readonly string[]).includes(pedido.estado_general)
  const nombres = nombresAlDia(t)
  const faltan = nombresFaltantes(t)
  const pendientes = [
    t.estado_arte !== 'listo' && `diseño (${ETIQUETA_ARTE[t.estado_arte].toLowerCase()})`,
    t.estado_piezas !== 'completo_en_taller' && `piezas (${ETIQUETA_PIEZAS[t.estado_piezas].toLowerCase()})`,
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <EncabezadoDetalle
        volverA="/taller"
        textoVolver="Volver a trabajos"
        titulo={pedido.folio}
        insignias={
          <>
            <InsigniaProduccion estado={t.estado_produccion} />
            {pedido.prioridad !== 'normal' && <InsigniaPrioridad prioridad={pedido.prioridad} />}
            {pedido.tiene_cambios_pendientes && <Badge variant="destructive">MODIFICADO</Badge>}
          </>
        }
        accion={
          esOperario ? (
            <MenuUsuario />
          ) : (
            <Button asChild variant="outline" className="h-12 bg-card">
              <Link to={`/pedidos/${pedido.id}`}>
                <ExternalLink aria-hidden />
                Pedido
              </Link>
            </Button>
          )
        }
      />

      <Card className="gap-2 p-4">
        {esOperario && (
          <p className="text-xl font-medium break-words">
            {cliente ? nombreCliente(cliente) : clientes.isPending ? 'Cargando cliente…' : 'Cliente no disponible'}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <FechaCompromiso
            iso={pedido.fecha_compromiso}
            cumplido={t.estado_produccion === 'terminado'}
            className="text-lg"
          />
          <Badge variant="secondary">{ETIQUETA_ESTACION[t.estacion_asignada]}</Badge>
        </div>
        <p>
          Versión de la orden: <span className="font-bold">v{pedido.version_orden}</span>. Si tu hoja impresa dice otra, pide
          una nueva.
        </p>
      </Card>

      {pedido.tiene_cambios_pendientes && (
        <p className="flex items-start gap-3 rounded-md bg-destructive p-4 text-lg text-white">
          <TriangleAlert className="mt-1 size-6 shrink-0" aria-hidden />
          <span className="min-w-0">
            <span className="font-bold">MODIFICADO.</span> Tienda pidió un cambio en este pedido. Pregunta al encargado antes de
            seguir.
          </span>
        </p>
      )}

      {!enOperacion && (
        <Aviso>El pedido está en “{ETIQUETA_ESTADO[pedido.estado_general]}”. No hay trabajo que hacer aquí.</Aviso>
      )}
      {enOperacion && t.estado_produccion !== 'terminado' && pendientes.length > 0 && (
        <Aviso>Todavía no está listo para producir. Falta: {pendientes.join(' y ')}.</Aviso>
      )}

      {enOperacion && faltan > 0 && (
        <Aviso>
          {textoFaltantes(faltan)}: el cliente no ha mandado toda la lista. Puedes avanzar con lo demás, pero no terminar.
        </Aviso>
      )}

      <Card className="gap-4 p-4">
        <h2 className="text-2xl font-semibold break-words">
          {t.tipo_producto} · {plural(t.cantidad_total_piezas, 'pieza')}
        </h2>
        {t.marca && (
          <p className="text-lg break-words">
            Marca: <span className="font-semibold">{t.marca}</span>
          </p>
        )}
        {t.descripcion_producto && <p className="text-lg break-words whitespace-pre-line">{t.descripcion_producto}</p>}
        {t.foto_producto_path && (
          <Miniatura ruta={t.foto_producto_path} alt={`Foto de ${t.tipo_producto}`} className="h-64 w-full" />
        )}
        <Desglose matriz={t.matriz_tallas_colores} total={t.cantidad_total_piezas} />
        {/* Pedidos de antes: los demás la llevan en su ubicación. */}
        {nombres.length > 0 && !ubicacionNombres(t.ubicaciones_partida) && (
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">Nombres ({nombres.length})</h3>
            <ListaNombres lista={nombres} className="text-lg" />
            <p className="text-lg font-medium text-red-800">Falta decir dónde van. Pregunta al encargado.</p>
          </div>
        )}
        {t.notas_recepcion && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
            <p className="font-semibold">Notas de recepción</p>
            <p className="break-words whitespace-pre-line">{t.notas_recepcion}</p>
          </div>
        )}
      </Card>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Dónde va</h2>
        <DiagramaProducto tipo={t.tipo_producto} ubicaciones={t.ubicaciones_partida} className="max-w-md text-lg" />
        {t.ubicaciones_partida.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center">
            No hay ubicaciones capturadas. Pregunta al encargado antes de empezar.
          </p>
        ) : (
          t.ubicaciones_partida.map((u, i) => (
            <Ubicacion key={u.id} ubicacion={u} numero={i + 1} servicio={t.servicio} nombres={nombres} faltan={faltan} />
          ))
        )}
      </section>

      {enOperacion && <ControlesAvance trabajo={t} />}
    </div>
  )
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-4 text-lg text-amber-900">
      <TriangleAlert className="mt-1 size-5 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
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

function Ubicacion({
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
    <Card className="gap-4 p-4">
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
        <p className="text-lg font-medium text-amber-900">Sin instrucciones de la etiqueta. Pregunta al encargado cómo va.</p>
      )}

      {esNombres && (
        <div className="space-y-1">
          <h4 className="text-lg font-semibold">
            {plural(nombres.length, 'nombre')}
            {faltan > 0 && <span className="text-amber-900"> · {textoFaltantes(faltan)}</span>}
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
        <div className="overflow-x-auto">
          <table className="w-full text-base">
            <caption className="pb-2 text-left text-lg font-semibold">Secuencia de hilos</caption>
            <thead>
              <tr className="border-b text-left">
                <th scope="col" className="py-2 pr-1">
                  Orden
                </th>
                <th scope="col" className="px-1 py-2">
                  Marca
                </th>
                <th scope="col" className="px-1 py-2">
                  Código
                </th>
                <th scope="col" className="px-1 py-2">
                  Color
                </th>
              </tr>
            </thead>
            <tbody>
              {hilos.map((h) => (
                <tr key={h.orden} className="border-b align-top last:border-0">
                  <td className="py-3 text-lg font-bold tabular-nums">{h.orden}</td>
                  <td className="px-1 py-3 break-words">{h.marca || '—'}</td>
                  <td className="px-1 py-3 font-semibold break-words">{h.codigo_hilo || '—'}</td>
                  <td className="px-1 py-3 break-words">{h.nombre_color || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
    </Card>
  )
}
