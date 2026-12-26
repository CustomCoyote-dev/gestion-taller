import { BotonDescargar } from '@/components/boton-descargar'
import { SemaforoDual } from '@/components/insignias-pedido'
import { ListaNombres } from '@/components/lista-nombres'
import { NombreColor } from '@/components/muestra-color'
import { Miniatura } from '@/components/miniatura'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import type { PartidaDetalle, PedidoDetalle, UbicacionDetalle } from '@/hooks/use-pedidos'
import { nombreProduccion } from '@/lib/archivos'
import { ETIQUETA_ORIGEN, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { nombresAlDia } from '@/lib/nombres'
import { ordenMedidas, textoMedidas } from '@/lib/medidas'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import { pesos, plural } from '@/lib/texto'
import { AsignarDiseno } from '@/pages/pedidos/asignar-diseno'
import { EditarPartida } from '@/pages/pedidos/editar-partida'
import { EsperaPonchador, FichaPonchador } from '@/pages/pedidos/ficha-ponchador'
import type { MatrizTallasColores } from '@/types/database'

export function TarjetaPartida({ pedido, partida: p }: { pedido: PedidoDetalle; partida: PartidaDetalle }) {
  return (
    <Card className="gap-4 p-4">
      <div className="flex flex-wrap gap-4">
        <Miniatura ruta={p.foto_producto_path} alt={`Foto de ${p.tipo_producto}`} className="size-20 shrink-0 sm:size-28" />
        <div className="min-w-0 flex-1 basis-40 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{p.tipo_producto}</h3>
            <Badge variant="secondary">{ETIQUETA_SERVICIO[p.servicio]}</Badge>
            <span className="text-sm">{plural(p.cantidad_total_piezas, 'pieza')}</span>
          </div>
          {p.marca && (
            <p className="text-sm break-words">
              Marca: <span className="font-semibold">{p.marca}</span>
            </p>
          )}
          {p.descripcion_producto && (
            <p className="text-sm break-words whitespace-pre-line">{p.descripcion_producto}</p>
          )}
          <SemaforoDual arte={p.estado_arte} piezas={p.estado_piezas} />
          <p className="text-sm text-muted-foreground">
            {ETIQUETA_ORIGEN[p.origen_mercancia]}
          </p>
          {p.estado_piezas === 'recibido_parcial' && p.notas_recepcion && (
            <p className="text-sm break-words whitespace-pre-line text-amber-900">
              <span className="font-medium">Falta por llegar:</span> {p.notas_recepcion}
            </p>
          )}
          {p.partidas_precios && (
            <p className="text-sm">
              {pesos(p.partidas_precios.precio_unitario)} c/u · Importe{' '}
              <span className="font-medium">{pesos(p.partidas_precios.subtotal_partida)}</span>
            </p>
          )}
        </div>
      </div>

      <DesgloseTallas matriz={p.matriz_tallas_colores} />
      {p.lista_personalizacion && p.lista_personalizacion.length > 0 && (
        <details className="rounded-md border px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
            Prendas con nombre: {p.lista_personalizacion.length} de {p.cantidad_total_piezas}
          </summary>
          <ListaNombres lista={nombresAlDia(p)} />
        </details>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        <EditarPartida pedido={pedido} partida={p} />
      </div>

      {p.ubicaciones_partida.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {p.ubicaciones_partida.map((u) => (
            <li key={u.id} className="min-w-0">
              <Ubicacion pedido={pedido} partida={p} ubicacion={u} />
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
}: {
  pedido: PedidoDetalle
  partida: PartidaDetalle
  ubicacion: UbicacionDetalle
}) {
  const ligada = u.versiones_diseno
  const diseno = u.disenos_boveda
  const vigente = diseno?.vigentes[0]
  const nombre = diseno?.nombre_diseno ?? 'diseño'

  return (
    <article className="flex h-full flex-wrap gap-3 rounded-md border p-3">
      <Miniatura
        ruta={vigente?.vista_previa_path ?? diseno?.imagen_referencia_path ?? null}
        alt={`Vista de ${nombre}`}
        className="size-24 shrink-0"
      />
      <div className="min-w-0 flex-1 basis-40 space-y-2 text-sm">
        <h4 className="font-medium break-words">{u.ubicacion}</h4>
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
            {diseno && !vigente && ' · Aún sin versión de producción'}
            {vigente && ligada && vigente.id !== ligada.id && (
              <span className="text-muted-foreground"> (el pedido se levantó con la v{ligada.numero_version})</span>
            )}
          </p>
        ) : (
          <p className="text-muted-foreground">Sin diseño todavía</p>
        )}
        {u.instrucciones_especificas && (
          <p className="break-words whitespace-pre-line text-muted-foreground">{u.instrucciones_especificas}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {vigente?.archivo_produccion_path && (
            <BotonDescargar
              ruta={vigente.archivo_produccion_path}
              nombre={nombreProduccion(nombre, { ...vigente, archivo_produccion_path: vigente.archivo_produccion_path })}
            >
              Descargar
            </BotonDescargar>
          )}
          <AsignarDiseno pedido={pedido} partida={partida} ubicacion={u} />
          <FichaPonchador pedido={pedido} partida={partida} ubicacion={u} />
        </div>
        <EsperaPonchador partida={partida} ubicacion={u} />
      </div>
    </article>
  )
}
