import QRCode from 'qrcode'
import { fueraDelDibujo, tieneDiagrama } from '@/components/diagrama-producto'
import { leerConfiguracion } from '@/hooks/use-configuracion'
import { contactoCliente, nombreCliente, personaCliente } from '@/lib/clientes'
import type { EntregaConSucursal } from '@/lib/entrega'
import { urlQrPedido } from '@/lib/env'
import { ErrorUsuario } from '@/lib/errores'
import { nombresFaltantes, totalNombres } from '@/lib/nombres'
import { ordenMedidas, textoMedidas } from '@/lib/medidas'
import { tasaIvaDe, marcaModelo } from '@/lib/pedidos'
import { piezasEn, textoSoloEn } from '@/lib/piezas-ubicacion'
import { supabase } from '@/lib/supabase'
import { fecha, fechaHora } from '@/lib/texto'
import type { DocumentoCliente } from '@/pages/documentos/botones'
import { crearPdf } from '@/pages/documentos/comun'
import { desglosar, imprimible, sinEmojis, type DatosCliente } from '@/pages/documentos/datos'
import { HojaCliente } from '@/pages/documentos/hoja-cliente'
import { crearCargador } from '@/pages/documentos/imagenes'
import { mensajeCliente } from '@/pages/documentos/mensaje-cliente'
import type {
  Cliente,
  PartidaPedido,
  PartidaPrecio,
  Pedido,
  PedidoFinanciero,
  Sucursal,
  UbicacionPartida,
} from '@/types/database'

type Fila = Pedido & {
  clientes: Pick<Cliente, 'nombre_contacto' | 'nombre_empresa' | 'telefono' | 'correo' | 'direccion_entrega'> | null
  sucursal: Pick<Sucursal, 'direccion' | 'telefono'> | null
  pedidos_entrega: EntregaConSucursal | null
  pedidos_financiero: PedidoFinanciero | null
  partidas_pedido: (PartidaPedido & {
    partidas_precios: Omit<PartidaPrecio, 'partida_id' | 'precio_prenda'> | null
    ubicaciones_partida: (UbicacionPartida & {
      ubicaciones_precios: { precio: number } | null
      disenos_boveda: {
        nombre_diseno: string
        imagen_referencia_path: string | null
        vigentes: { vista_previa_path: string | null }[]
      } | null
    })[]
  })[]
}

/**
 * Lee el pedido en el momento: el documento nunca sale de datos viejos en pantalla.
 * El cliente ve el precio por pieza y no el de cada bordado, salvo los que van solo en algunas.
 */
async function leer(pedidoId: string): Promise<Fila> {
  const { data, error } = await supabase
    .from('pedidos')
    .select(
      `*,
       clientes(nombre_contacto, nombre_empresa, telefono, correo, direccion_entrega),
       sucursal:sucursales!pedidos_sucursal_origen_id_fkey(direccion, telefono),
       pedidos_entrega(*, sucursales(nombre, direccion)),
       pedidos_financiero(*),
       partidas_pedido(*,
         partidas_precios(precio_unitario, precio_nombre, precio_ponchado, subtotal_partida),
         ubicaciones_partida(*, ubicaciones_precios(precio),
           disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno, imagen_referencia_path,
             vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(vista_previa_path))))`,
    )
    .eq('id', pedidoId)
    .is('eliminado_en', null)
    .is('partidas_pedido.eliminado_en', null)
    .eq('partidas_pedido.ubicaciones_partida.disenos_boveda.vigentes.es_vigente', true)
    .order('creado_en', { referencedTable: 'partidas_pedido' })
    .order('id', { referencedTable: 'partidas_pedido' })
    .order('id', { referencedTable: 'partidas_pedido.ubicaciones_partida' })
    .maybeSingle()
    .overrideTypes<Fila, { merge: false }>()
  if (error) throw error
  if (!data) throw new ErrorUsuario('El pedido ya no existe')
  return data
}

/** Un pedido anterior a la entrega por pedido usa la dirección que tenía su cliente. */
function entregaImpresa(e: EntregaConSucursal | null, direccionCliente: string | null): DatosCliente['entrega'] {
  if (!e) return { titulo: 'Dirección de entrega', texto: direccionCliente ?? 'Por definir' }
  if (e.tipo === 'envio') {
    const recibe = [e.recibe, e.telefono].filter(Boolean).join(', ')
    return {
      titulo: 'Envío a',
      texto: [e.direccion, recibe && `Recibe: ${recibe}`, e.indicaciones].filter(Boolean).join('\n'),
    }
  }
  return { titulo: 'Entrega en tienda', texto: [e.sucursales?.nombre, e.sucursales?.direccion].filter(Boolean).join(' · ') }
}

export async function generarHojaCliente(pedidoId: string): Promise<DocumentoCliente> {
  const [pedido, negocio] = await Promise.all([leer(pedidoId), leerConfiguracion()])
  if (pedido.partidas_pedido.length === 0) throw new ErrorUsuario('Este pedido no tiene productos: no hay nada que cotizar')
  const { imagen, diagrama, logo, faltantes } = crearCargador()
  const c = pedido.clientes
  const f = pedido.pedidos_financiero

  const datos: DatosCliente = {
    negocio: negocio.nombre_negocio,
    // Una cancelada antes de aprobarse sigue siendo cotización.
    titulo: pedido.estado_general === 'cotizacion' || !pedido.aprobacion_cliente ? 'Cotización' : 'Confirmación de pedido',
    folio: pedido.folio,
    qr: await QRCode.toDataURL(urlQrPedido(pedido.id), { errorCorrectionLevel: 'M', margin: 1, width: 320 }),
    nota: negocio.nota_pdf_cliente,
    cancelado: pedido.estado_general === 'cancelado',
    logo: await logo(),
    sucursal: { direccion: pedido.sucursal?.direccion ?? null, telefono: pedido.sucursal?.telefono ?? null },
    emitidoEn: fechaHora(new Date().toISOString()),
    fechaCompromiso: pedido.fecha_compromiso
      ? fecha(pedido.fecha_compromiso)
      : f && f.anticipo_requerido > f.anticipo_pagado
        ? 'Se define al recibir el anticipo'
        : 'Por definir',
    entrega: entregaImpresa(pedido.pedidos_entrega, c?.direccion_entrega ?? null),
    cliente: {
      nombre: nombreCliente(c),
      contacto: contactoCliente(c),
      persona: personaCliente(c),
      telefono: c?.telefono ?? null,
      correo: c?.correo ?? null,
    },
    partidas: await Promise.all(
      pedido.partidas_pedido.map(async (p) => ({
        id: p.id,
        producto: p.tipo_producto,
        marca: marcaModelo(p) || null,
        descripcion: p.descripcion_producto,
        servicio: p.servicio,
        foto: await imagen(p.foto_producto_path),
        diagrama: await diagrama(p.tipo_producto, p.ubicaciones_partida),
        fueraDelDibujo: tieneDiagrama(p.tipo_producto) ? fueraDelDibujo(p.tipo_producto, p.ubicaciones_partida) : null,
        piezas: p.cantidad_total_piezas,
        desglose: desglosar(p.matriz_tallas_colores),
        // Lo que falta por llegar es control interno.
        nombres: (p.lista_personalizacion ?? []).map((n) => ({ ...n, falta: undefined })),
        nombresFaltantes: nombresFaltantes(p),
        precio: p.partidas_precios && {
          unitario: p.partidas_precios.precio_unitario,
          nombre:
            p.partidas_precios.precio_nombre && totalNombres(p) > 0
              ? { precio: p.partidas_precios.precio_nombre, cantidad: totalNombres(p) }
              : null,
          parciales: p.ubicaciones_partida.flatMap((u) =>
            u.colores && u.ubicaciones_precios?.precio
              ? [
                  {
                    etiqueta: `${u.ubicacion}, solo ${u.colores.join(', ')}`,
                    precio: u.ubicaciones_precios.precio,
                    piezas: piezasEn(p, u.colores),
                  },
                ]
              : [],
          ),
          ponchado: p.partidas_precios.precio_ponchado,
          importe: p.partidas_precios.subtotal_partida,
        },
        ubicaciones: await Promise.all(
          p.ubicaciones_partida.map(async (u) => ({
            tipo: u.tipo,
            ubicacion: u.ubicacion,
            medidas: textoMedidas(u.ancho_solicitado, u.alto_solicitado, u.unidad_medida),
            ordenMedidas: ordenMedidas(u.ancho_solicitado, u.alto_solicitado),
            soloEn: textoSoloEn(p, u.colores),
            instrucciones: u.instrucciones_especificas,
            diseno: u.disenos_boveda?.nombre_diseno ?? null,
            imagen: await imagen(
              u.disenos_boveda?.vigentes.at(0)?.vista_previa_path ?? u.disenos_boveda?.imagen_referencia_path,
            ),
          })),
        ),
      })),
    ),
    montos: f && {
      subtotal: f.subtotal,
      iva: f.iva,
      tasaIva: tasaIvaDe(f),
      total: f.total,
      anticipoRequerido: f.anticipo_requerido,
      pagado: f.anticipo_pagado,
      saldo: f.saldo_pendiente,
    },
    aprobacion: pedido.aprobacion_cliente
      ? { nombre: pedido.aprobado_por_nombre, fecha: pedido.fecha_aprobacion && fechaHora(pedido.fecha_aprobacion) }
      : null,
  }

  const impresos = imprimible({ ...datos, negocio: sinEmojis(datos.negocio) || pedido.folio, nota: datos.nota && sinEmojis(datos.nota) })

  return {
    archivo: await crearPdf((hoja) => <HojaCliente datos={impresos} {...hoja} />),
    nombre: `${pedido.folio} - ${datos.titulo === 'Cotización' ? 'Cotizacion' : 'Confirmacion de pedido'}.pdf`,
    imagenesFaltantes: faltantes(),
    asunto: `${datos.titulo} ${pedido.folio} - ${datos.negocio}`,
    mensaje: mensajeCliente(
      datos,
      { pedido: pedido.pedidos_entrega, direccionCliente: c?.direccion_entrega ?? null },
      negocio.plantilla_whatsapp_cliente,
    ),
    telefono: datos.cliente.telefono,
    correo: datos.cliente.correo,
  }
}
