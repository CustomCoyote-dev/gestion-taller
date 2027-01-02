import QRCode from 'qrcode'
import { fueraDelDibujo, tieneDiagrama } from '@/components/diagrama-producto'
import { leerConfiguracion } from '@/hooks/use-configuracion'
import { nombreParticipante, PARTICIPANTES, type Participante } from '@/hooks/use-participantes'
import { nombreProduccion } from '@/lib/archivos'
import { contactoCliente, nombreCliente } from '@/lib/clientes'
import { urlQrPedido } from '@/lib/env'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_ESTADO, ETIQUETA_ORIGEN, ETIQUETA_PIEZAS } from '@/lib/etiquetas'
import { esUrgente, marcaModelo } from '@/lib/pedidos'
import { mismasMedidas, ordenMedidas, textoMedidas } from '@/lib/medidas'
import { textoSoloEn } from '@/lib/piezas-ubicacion'
import { nombresAlDia, nombresFaltantes } from '@/lib/nombres'
import { supabase } from '@/lib/supabase'
import { fecha, fechaHora } from '@/lib/texto'
import { leerParametros } from '@/pages/boveda/parametros'
import type { Documento } from '@/pages/documentos/botones'
import { crearPdf } from '@/pages/documentos/comun'
import { desglosar, imprimible, sinEmojis, type DatosProduccion } from '@/pages/documentos/datos'
import { HojaProduccion } from '@/pages/documentos/hoja-produccion'
import { crearCargador } from '@/pages/documentos/imagenes'
import type {
  Cliente,
  EstadoGeneral,
  PartidaPedido,
  Pedido,
  SolicitudCambio,
  UbicacionPartida,
  VersionDiseno,
} from '@/types/database'

type Fila = Pick<
  Pedido,
  | 'id'
  | 'folio'
  | 'estado_general'
  | 'fecha_compromiso'
  | 'prioridad'
  | 'version_orden'
  | 'tiene_cambios_pendientes'
  | 'ultima_modificacion_en'
> & {
  clientes: Pick<Cliente, 'nombre_contacto' | 'nombre_empresa'> | null
  participantes_pedido: Participante[]
  solicitudes_cambio: Pick<SolicitudCambio, 'id' | 'descripcion_cambio' | 'revisado_en'>[]
  partidas_pedido: (Pick<
    PartidaPedido,
    | 'id'
    | 'tipo_producto'
    | 'servicio'
    | 'descripcion_producto'
    | 'marca'
    | 'modelo'
    | 'revision'
    | 'foto_producto_path'
    | 'matriz_tallas_colores'
    | 'cantidad_total_piezas'
    | 'lista_personalizacion'
    | 'nombres_esperados'
    | 'origen_mercancia'
    | 'estado_piezas'
    | 'notas_recepcion'
  > & {
    ubicaciones_partida: (UbicacionPartida & {
      disenos_boveda: {
        nombre_diseno: string
        imagen_referencia_path: string | null
        vigentes: Pick<
          VersionDiseno,
          | 'numero_version'
          | 'archivo_produccion_path'
          | 'archivo_produccion_nombre'
          | 'vista_previa_path'
          | 'conteo_puntadas'
          | 'ancho_valor'
          | 'alto_valor'
          | 'unidad_medida'
          | 'secuencia_hilos'
          | 'perfil_material_parametros'
          | 'notas_tecnicas'
        >[]
      } | null
    })[]
  })[]
}

/**
 * PRIVACIDAD: columnas por nombre y sin tablas de precios, totales, abonos ni
 * datos fiscales. No reutilizar aquí la consulta del detalle del pedido.
 */
async function leer(pedidoId: string): Promise<Fila> {
  const { data, error } = await supabase
    .from('pedidos')
    .select(
      `id, folio, estado_general, fecha_compromiso, prioridad, version_orden, tiene_cambios_pendientes, ultima_modificacion_en,
       clientes(nombre_contacto, nombre_empresa),
       ${PARTICIPANTES},
       solicitudes_cambio(id, descripcion_cambio, revisado_en),
       partidas_pedido(id, tipo_producto, servicio, descripcion_producto, marca, modelo, revision, foto_producto_path, matriz_tallas_colores,
         cantidad_total_piezas, lista_personalizacion, nombres_esperados, origen_mercancia, estado_piezas, notas_recepcion,
         ubicaciones_partida(*,
           disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
             vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(numero_version, archivo_produccion_path,
               archivo_produccion_nombre, vista_previa_path, conteo_puntadas, ancho_valor, alto_valor, unidad_medida,
               secuencia_hilos, perfil_material_parametros, notas_tecnicas))))`,
    )
    .eq('id', pedidoId)
    .is('eliminado_en', null)
    .is('partidas_pedido.eliminado_en', null)
    .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
    .eq('solicitudes_cambio.estado', 'aceptado_por_taller')
    // Lo ya capturado está en las cantidades de abajo.
    .is('solicitudes_cambio.aplicado_en', null)
    .order('revisado_en', { referencedTable: 'solicitudes_cambio' })
    .order('creado_en', { referencedTable: 'partidas_pedido' })
    .order('id', { referencedTable: 'partidas_pedido' })
    .order('id', { referencedTable: 'partidas_pedido.ubicaciones_partida' })
    .maybeSingle()
    .overrideTypes<Fila, { merge: false }>()
  if (error) throw error
  if (!data) throw new ErrorUsuario('El pedido ya no existe')
  return data
}

const ALTO: Partial<Record<EstadoGeneral, string>> = {
  cotizacion: 'COTIZACIÓN SIN APROBAR — NO PRODUCIR',
  en_preparacion: 'PEDIDO POR COMPLETAR — NO PRODUCIR',
  cancelado: 'PEDIDO CANCELADO — NO PRODUCIR',
  entregado: 'PEDIDO YA ENTREGADO — NO PRODUCIR',
}

export async function generarHojaProduccion(pedidoId: string): Promise<Documento> {
  const [pedido, { nombre_negocio }] = await Promise.all([leer(pedidoId), leerConfiguracion()])
  if (pedido.partidas_pedido.length === 0) throw new ErrorUsuario('Este pedido no tiene productos: no hay nada que producir')
  const { imagen, diagrama, logo, faltantes } = crearCargador()
  const urlQr = urlQrPedido(pedido.id)

  const datos: DatosProduccion = {
    negocio: sinEmojis(nombre_negocio),
    folio: pedido.folio,
    estado: ETIQUETA_ESTADO[pedido.estado_general],
    alto: ALTO[pedido.estado_general] ?? null,
    cambiosPendientes: pedido.tiene_cambios_pendientes,
    cambiosAceptados: pedido.solicitudes_cambio.map((s) => ({
      id: s.id,
      fecha: s.revisado_en ? fechaHora(s.revisado_en) : '',
      texto: s.descripcion_cambio,
    })),
    cliente: nombreCliente(pedido.clientes),
    contacto: contactoCliente(pedido.clientes),
    fechaCompromiso: pedido.fecha_compromiso ? fecha(pedido.fecha_compromiso) : 'POR DEFINIR',
    urgente: esUrgente(pedido),
    impresoEn: fechaHora(new Date().toISOString()),
    modificadoEn: fechaHora(pedido.ultima_modificacion_en),
    version: pedido.version_orden,
    qr: await QRCode.toDataURL(urlQr, { errorCorrectionLevel: 'M', margin: 2, width: 480 }),
    urlQr,
    logo: await logo(),
    partidas: await Promise.all(
      pedido.partidas_pedido.map(async (p) => ({
        id: p.id,
        producto: p.tipo_producto,
        marca: marcaModelo(p) || null,
        revision: p.revision,
        descripcion: p.descripcion_producto,
        servicio: p.servicio,
        foto: await imagen(p.foto_producto_path),
        diagrama: await diagrama(p.tipo_producto, p.ubicaciones_partida),
        fueraDelDibujo: tieneDiagrama(p.tipo_producto) ? fueraDelDibujo(p.tipo_producto, p.ubicaciones_partida) : null,
        piezas: p.cantidad_total_piezas,
        desglose: desglosar(p.matriz_tallas_colores),
        nombres: nombresAlDia(p),
        nombresFaltantes: nombresFaltantes(p),
        participantes: pedido.participantes_pedido.map(nombreParticipante).join(', ') || null,
        mercancia:
          p.estado_piezas !== 'completo_en_taller' || p.notas_recepcion
            ? `${ETIQUETA_ORIGEN[p.origen_mercancia]} · ${ETIQUETA_PIEZAS[p.estado_piezas]}`
            : null,
        notasRecepcion: p.notas_recepcion,
        ubicaciones: await Promise.all(
          p.ubicaciones_partida.map(async (u) => {
            const diseno = u.disenos_boveda
            const v = diseno?.vigentes.at(0)
            return {
              tipo: u.tipo,
              ubicacion: u.ubicacion,
              medidas: textoMedidas(u.ancho_solicitado, u.alto_solicitado, u.unidad_medida),
              ordenMedidas: ordenMedidas(u.ancho_solicitado, u.alto_solicitado),
              soloEn: textoSoloEn(p, u.colores),
              instrucciones: u.instrucciones_especificas,
              diseno: diseno?.nombre_diseno ?? (u.diseno_por_enviar ? 'El cliente aún no lo envía' : null),
              imagen: await imagen(v?.vista_previa_path ?? diseno?.imagen_referencia_path),
              archivo:
                diseno && v?.archivo_produccion_path
                  ? {
                      nombre: nombreProduccion(diseno.nombre_diseno, {
                        ...v,
                        archivo_produccion_path: v.archivo_produccion_path,
                      }),
                      version: v.numero_version,
                    }
                  : null,
              medidasArchivo:
                v &&
                !mismasMedidas(
                  { ancho: u.ancho_solicitado, alto: u.alto_solicitado, unidad: u.unidad_medida },
                  { ancho: v.ancho_valor, alto: v.alto_valor, unidad: v.unidad_medida },
                )
                  ? textoMedidas(v.ancho_valor, v.alto_valor, v.unidad_medida)
                  : null,
              puntadas: v?.conteo_puntadas ?? null,
              hilos: [...(v?.secuencia_hilos ?? [])]
                .sort((a, b) => a.orden - b.orden)
                .map((h) => ({ orden: h.orden, marca: h.marca, codigo: h.codigo_hilo, color: h.nombre_color })),
              parametros: leerParametros(p.servicio, v?.perfil_material_parametros ?? null),
              notasTecnicas: v?.notas_tecnicas ?? null,
            }
          }),
        ),
      })),
    ),
  }

  return {
    archivo: await crearPdf((hoja) => <HojaProduccion datos={imprimible(datos)} {...hoja} />),
    nombre: `${pedido.folio} - Hoja de produccion v${pedido.version_orden}.pdf`,
    imagenesFaltantes: faltantes(),
  }
}
