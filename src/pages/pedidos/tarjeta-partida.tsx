import { Scissors } from 'lucide-react'
import { Link } from 'react-router'
import { BotonDescargar } from '@/components/boton-descargar'
import { DiagramaProducto, NumeroUbicacion } from '@/components/diagrama-producto'
import { InsigniaDiseno, InsigniaEtiqueta, InsigniaNombres, InsigniaProduccion, SemaforoDual } from '@/components/insignias-pedido'
import { ListaNombres } from '@/components/lista-nombres'
import { NombreColor } from '@/components/muestra-color'
import { Miniatura } from '@/components/miniatura'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePerfil } from '@/contexts/auth-context'
import type { PartidaDetalle, PedidoDetalle, UbicacionDetalle } from '@/hooks/use-pedidos'
import { nombreProduccion } from '@/lib/archivos'
import { enTaller } from '@/lib/cola'
import { porCompletar } from '@/lib/completo'
import { ETIQUETA_ORIGEN, ETIQUETA_SERVICIO, FALTA_ARCHIVO } from '@/lib/etiquetas'
import { nombresAlDia, totalNombres } from '@/lib/nombres'
import { marcaModelo, ubicacionNombres } from '@/lib/pedidos'
import { ordenMedidas, textoMedidas } from '@/lib/medidas'
import { piezasEn, textoSoloEn } from '@/lib/piezas-ubicacion'
import { faseArchivo, PRUEBA } from '@/lib/ponchado'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import { pesos, plural } from '@/lib/texto'
import { AsignarDiseno } from '@/pages/pedidos/asignar-diseno'
import { EditarPartida } from '@/pages/pedidos/editar-partida'
import { EsperaPonchador, FichaPonchador } from '@/pages/pedidos/ficha-ponchador'
import { anclaDe } from '@/pages/pedidos/faltantes'
import { PedirRevision } from '@/pages/pedidos/pedir-revision'
import { QuitarProducto } from '@/pages/pedidos/quitar-producto'
import { Semaforos } from '@/pages/pedidos/semaforos'
import type { MatrizTallasColores } from '@/types/database'

export function TarjetaPartida({ pedido, partida: p }: { pedido: PedidoDetalle; partida: PartidaDetalle }) {
  const lista = nombresAlDia(p)
  const dondeNombres = ubicacionNombres(p.ubicaciones_partida)
  const precios = p.partidas_precios
  const { rol } = usePerfil()
  const gestiona = (rol === 'admin' || rol === 'encargado_taller') && enTaller(pedido)
  // Las piezas llegan al mostrador: mientras el pedido se completa, tienda las marca.
  const mueveSemaforos = gestiona || (rol !== 'operario' && porCompletar(pedido))
  const terminado = p.estado_produccion === 'terminado'
  return (
    <Card id={anclaDe(p.id)} tabIndex={-1} className="scroll-mt-[calc(var(--alto-avisos)+1rem)] gap-4 p-4 outline-none focus:ring-2 focus:ring-primary">
      <div className="flex flex-wrap gap-4">
        <Miniatura ruta={p.foto_producto_path} alt={`Foto de ${p.tipo_producto}`} className="size-20 shrink-0 sm:size-28" />
        <div className="min-w-0 flex-1 basis-40 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{p.tipo_producto}</h3>
            <Badge variant="secondary">{ETIQUETA_SERVICIO[p.servicio]}</Badge>
            <span className="text-sm">{plural(p.cantidad_total_piezas, 'pieza')}</span>
          </div>
          {marcaModelo(p) && <p className="text-sm font-semibold break-words">{marcaModelo(p)}</p>}
          {p.descripcion_producto && (
            <p className="text-sm break-words whitespace-pre-line">{p.descripcion_producto}</p>
          )}
          {enTaller(pedido) && <InsigniaProduccion estado={p.estado_produccion} />}
          {/* Quien mueve las piezas ya las tiene abajo, con su control. */}
          {!terminado &&
            (mueveSemaforos ? (
              <InsigniaDiseno estado={p.estado_arte} servicio={p.servicio} />
            ) : (
              <SemaforoDual arte={p.estado_arte} piezas={p.estado_piezas} servicio={p.servicio} />
            ))}
          {p.revision && (
            <Badge variant="outline" className={p.primera_pieza_verificada ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-950'}>
              {p.revision === 'muestra' ? 'Muestra' : 'Primera pieza'}: {p.primera_pieza_verificada ? 'aprobada' : 'pendiente'}
            </Badge>
          )}
          <InsigniaNombres partida={p} />
          <p className="text-sm text-muted-foreground">
            {ETIQUETA_ORIGEN[p.origen_mercancia]}
          </p>
          {p.estado_piezas === 'recibido_parcial' && p.notas_recepcion && (
            <p className="text-sm break-words whitespace-pre-line text-amber-900">
              <span className="font-medium">Falta por llegar:</span> {p.notas_recepcion}
            </p>
          )}
          {precios && (
            <p className="text-sm">
              {pesos(precios.precio_unitario)} por pieza
              {p.ubicaciones_partida.map(
                (u) =>
                  u.colores &&
                  !!u.ubicaciones_precios?.precio &&
                  ` · ${u.ubicacion}: ${pesos(u.ubicaciones_precios.precio)} en ${plural(piezasEn(p, u.colores), 'pieza')}`,
              )}
              {!!precios.precio_nombre && totalNombres(p) > 0 && ` · ${pesos(precios.precio_nombre)} por nombre`}
              {precios.precio_ponchado !== null &&
                ` · Ponchado ${precios.precio_ponchado > 0 ? pesos(precios.precio_ponchado) : 'de cortesía'}`}
              {' · Importe '}
              <span className="font-medium">{pesos(precios.subtotal_partida)}</span>
            </p>
          )}
        </div>
      </div>

      {mueveSemaforos && !terminado && <Semaforos pedido={pedido} partida={p} />}
      {rol === 'admin' && !terminado && pedido.estado_general !== 'entregado' && pedido.estado_general !== 'cancelado' && (
        <PedirRevision pedido={pedido} partida={p} />
      )}
      <DesgloseTallas matriz={p.matriz_tallas_colores} />
      {lista.length > 0 && (
        <details className="rounded-md border px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
            Prendas con nombre: {lista.length} de {p.cantidad_total_piezas}
          </summary>
          <ListaNombres lista={lista} ubicacion={dondeNombres?.ubicacion} />
        </details>
      )}
      {lista.length > 0 && !dondeNombres && (
        <p className="text-sm font-medium text-amber-900">Falta decir dónde va el nombre. Captúralo en “Editar”.</p>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        <EditarPartida pedido={pedido} partida={p} />
        <QuitarProducto pedido={pedido} partida={p} />
        {gestiona && (
          <Button asChild variant="outline" className="h-11">
            <Link to={`/taller/${p.id}`}>
              <Scissors aria-hidden />
              Guía de trabajo
            </Link>
          </Button>
        )}
      </div>

      <DiagramaProducto tipo={p.tipo_producto} ubicaciones={p.ubicaciones_partida} />

      {p.ubicaciones_partida.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {p.ubicaciones_partida.map((u, i) => (
            <li key={u.id} className="min-w-0">
              <Ubicacion pedido={pedido} partida={p} ubicacion={u} numero={i + 1} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function DesgloseTallas({ matriz }: { matriz: MatrizTallasColores | null }) {
  // La cantidad única ya se muestra como total de piezas.
  if (!Array.isArray(matriz) || matriz.length === 0) return null
  const tallas = TALLAS.filter((t) => matriz.some((fila) => Number(fila[t]) > 0))
  return (
    <div className="overflow-x-auto">
      <table className="text-sm">
        <caption className="sr-only">Piezas por color{tallas.length > 0 && ' y talla'}</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className="py-2 pr-4 text-left font-medium">
              Color
            </th>
            {tallas.map((t) => (
              <th key={t} scope="col" className="px-3 py-2 text-right font-medium">
                {t}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {matriz.map((fila, i) => (
            <tr key={i} className="border-b last:border-0">
              <th scope="row" className="max-w-48 py-2 pr-4 text-left font-normal break-words">
                <NombreColor color={String(fila.color ?? '')} />
              </th>
              {tallas.map((t) => (
                <td key={t} className="px-3 py-2 text-right tabular-nums">
                  {Number(fila[t]) || '—'}
                </td>
              ))}
              <td className="px-3 py-2 text-right font-medium tabular-nums">
                {[...tallas, UNITALLA].reduce((suma, t) => suma + (Number(fila[t]) || 0), 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Ubicacion({
  pedido,
  partida,
  ubicacion: u,
  numero,
}: {
  pedido: PedidoDetalle
  partida: PartidaDetalle
  ubicacion: UbicacionDetalle
  numero: number
}) {
  const ligada = u.versiones_diseno
  const diseno = u.disenos_boveda
  const vigente = diseno?.vigentes[0]
  const fase = faseArchivo(vigente)
  const nombre = diseno?.nombre_diseno ?? 'diseño'
  const llevaDiseno = u.tipo === 'diseno'
  const { rol } = usePerfil()

  return (
    <article
      id={anclaDe(u.id)}
      tabIndex={-1}
      className="flex h-full scroll-mt-[calc(var(--alto-avisos)+1rem)] flex-wrap gap-3 rounded-md border p-3 outline-none focus:ring-2 focus:ring-primary"
    >
      {(llevaDiseno || diseno) && (
        <Miniatura
          ruta={vigente?.vista_previa_path ?? diseno?.imagen_referencia_path ?? null}
          alt={`Vista de ${nombre}`}
          className="size-24 shrink-0"
        />
      )}
      <div className="min-w-0 flex-1 basis-40 space-y-2 text-sm">
        <h4 className="flex items-start gap-2 font-medium">
          <NumeroUbicacion numero={numero} tipo={u.tipo} className="-mt-0.5" />
          <span className="min-w-0 break-words">
            {u.ubicacion}
            {u.tipo === 'nombres' && ': nombres'}
          </span>
        </h4>
        {u.tipo === 'etiqueta' && <InsigniaEtiqueta />}
        {u.colores && <p className="font-semibold break-words">{textoSoloEn(partida, u.colores)}</p>}
        {(u.ancho_solicitado !== null || u.alto_solicitado !== null) && (
          <p>
            {textoMedidas(u.ancho_solicitado, u.alto_solicitado, u.unidad_medida)}
            {ordenMedidas(u.ancho_solicitado, u.alto_solicitado)}
          </p>
        )}
        {u.diseno_id ? (
          <p className="break-words">
            {diseno?.nombre_diseno ?? 'Diseño eliminado de la bóveda'}
            {vigente && ` · v${vigente.numero_version} vigente`}
            {diseno && !vigente && <span className="font-medium text-amber-900"> · {FALTA_ARCHIVO[partida.servicio]}</span>}
            {fase === 'por_probar' && <span className="font-medium text-amber-900"> · {PRUEBA[partida.servicio].falta}</span>}
            {fase === 'esperando_cliente' && <span className="font-medium text-amber-900"> · Falta que el cliente apruebe la prueba</span>}
            {vigente && ligada && vigente.id !== ligada.id && (
              <span className="text-muted-foreground"> (el pedido se levantó con la v{ligada.numero_version})</span>
            )}
          </p>
        ) : (
          llevaDiseno && <p className="font-medium text-amber-900">{u.diseno_por_enviar ? 'El cliente aún no envía el diseño' : 'Sin diseño todavía'}</p>
        )}
        {u.instrucciones_especificas && (
          <p className="break-words whitespace-pre-line text-muted-foreground">{u.instrucciones_especificas}</p>
        )}
        <div className="flex flex-wrap gap-2 empty:hidden">
          {/* Archivo de la máquina: a Tienda no le sirve aquí; lo tiene en la Bóveda. */}
          {rol !== 'tienda' && llevaDiseno && vigente?.archivo_produccion_path && (
            <BotonDescargar
              ruta={vigente.archivo_produccion_path}
              nombre={nombreProduccion(nombre, { ...vigente, archivo_produccion_path: vigente.archivo_produccion_path })}
            >
              Descargar
            </BotonDescargar>
          )}
          {llevaDiseno && (
            <>
              <AsignarDiseno pedido={pedido} partida={partida} ubicacion={u} />
              <FichaPonchador pedido={pedido} partida={partida} ubicacion={u} />
            </>
          )}
        </div>
        {llevaDiseno && <EsperaPonchador partida={partida} ubicacion={u} />}
      </div>
    </article>
  )
}
