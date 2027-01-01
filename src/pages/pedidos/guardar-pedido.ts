import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { subirFotoPartida } from '@/lib/archivos'
import { filaEntrega } from '@/lib/entrega'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { esperadosDe, listaNombres } from '@/lib/nombres'
import {
  aNumero,
  cotizableDe,
  estadoArteDe,
  estadoPiezasDe,
  fechaCompromisoIso,
  coloresDe,
  importePartida,
  llevaMarca,
  matrizDe,
  puedeCobrar,
  redondear,
  totalesDe,
  totalPiezas,
  ubicacionNombres,
  versionVigente,
  type Borrador,
  type PartidaBorrador,
} from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { plural, textoONulo } from '@/lib/texto'
import { llevaReferencia } from '@/pages/pedidos/campo-referencia'
import type { Database, EstadoGeneral, PerfilUsuario } from '@/types/database'

type Tablas = Database['public']['Tables']

/**
 * Todo lo que se va a escribir, con sus ids ya asignados. Como los ids no
 * cambian, ejecutarlo otra vez tras un corte de red no duplica nada.
 */
export type PlanPedido = {
  pedido: Tablas['pedidos']['Insert'] & { id: string }
  partidas: Tablas['partidas_pedido']['Insert'][]
  ubicaciones: Tablas['ubicaciones_partida']['Insert'][]
  entrega: Tablas['pedidos_entrega']['Insert']
  precios: Tablas['partidas_precios']['Insert'][]
  preciosUbicacion: Tablas['ubicaciones_precios']['Insert'][]
  financiero: Tablas['pedidos_financiero']['Insert'] | null
  pago: Tablas['pagos_pedido']['Insert'] | null
  aprobacion: { nombre: string; fecha: string } | null
  usuarioId: string
  nota: string | null
  eventos: { creacion: string; aprobacion: string; nota: string }
}

/** Un producto tal como se guarda. La foto ya está subida. */
export function filaPartida(p: PartidaBorrador, id: string, foto: string | null, disenos: DisenoConDetalle[]) {
  const piezas = totalPiezas(p)
  const estadoPiezas = estadoPiezasDe(p)
  if (!p.origen) throw new ErrorUsuario('Elige quién pone las piezas')
  const conNombres = ubicacionNombres(p.ubicaciones)
  const nombres = conNombres && !p.listaPendiente
    ? listaNombres(
        p.nombres.map((n) => ({ ...n, falta: n.falta && estadoPiezas === 'recibido_parcial' })),
        conNombres.ubicacion,
      )
    : []
  return {
    id,
    tipo_producto: p.tipo,
    servicio: p.servicio,
    estacion_asignada: p.servicio,
    descripcion_producto: textoONulo(p.descripcion),
    marca: llevaMarca(p.tipo) ? textoONulo(p.marca ?? '') : null,
    modelo: textoONulo(p.modelo),
    revision: p.revision,
    foto_producto_path: foto,
    matriz_tallas_colores: matrizDe(p),
    cantidad_total_piezas: piezas,
    lista_personalizacion: nombres.length > 0 ? nombres : null,
    nombres_esperados: conNombres ? esperadosDe(p, piezas) : null,
    origen_mercancia: p.origen,
    estado_piezas: estadoPiezas,
    cantidad_piezas_recibidas: estadoPiezas === 'completo_en_taller' ? piezas : 0,
    notas_recepcion: estadoPiezas === 'recibido_parcial' ? textoONulo(p.faltante) : null,
    estado_arte: estadoArteDe(p, disenos),
  }
}

/** Sus ubicaciones, con los ids que les tocan. */
export function filasUbicacion(p: PartidaBorrador, ids: Map<string, string>, disenos: DisenoConDetalle[]) {
  return p.ubicaciones.map((u) => {
    const version = versionVigente(disenos, u.disenoId)
    return {
      id: ids.get(u.id)!,
      tipo: u.tipo,
      ubicacion: u.ubicacion.trim(),
      diseno_id: u.disenoId || null,
      version_diseno_id: version?.id ?? null,
      diseno_por_enviar: u.tipo === 'diseno' && !u.disenoId && u.porEnviar === true,
      ancho_solicitado: u.ancho ? aNumero(u.ancho) : null,
      alto_solicitado: u.alto ? aNumero(u.alto) : null,
      unidad_medida: u.unidad,
      instrucciones_especificas: textoONulo(u.instrucciones),
      colores: coloresDe(p, u),
    }
  })
}

/** Los ids en orden ascendente conservan el orden de captura al leer. */
export function idsEnOrden(cuantos: number): string[] {
  return Array.from({ length: cuantos }, () => crypto.randomUUID()).sort()
}

/** Sube las fotos y arma el plan. Si una foto falla, todavía no existe el pedido. */
export async function prepararPedido(
  b: Borrador & { cliente: NonNullable<Borrador['cliente']> },
  {
    yo,
    disenos,
    sucursalUnicaId,
    aprobar,
  }: { yo: PerfilUsuario; disenos: DisenoConDetalle[]; sucursalUnicaId: string | null; aprobar: boolean },
): Promise<PlanPedido> {
  const pedidoId = crypto.randomUUID()
  const ids = idsEnOrden(b.partidas.length)
  const idsUbicacion = new Map(
    b.partidas.flatMap((p) => {
      const nuevos = idsEnOrden(p.ubicaciones.length)
      return p.ubicaciones.map((u, j) => [u.id, nuevos[j]] as const)
    }),
  )
  const cobra = puedeCobrar(yo.rol)
  const importes = cobra ? b.partidas.map((p) => importePartida(cotizableDe(p, disenos), p.precios)) : []

  const fotos = await Promise.all(
    b.partidas.map((p, i) => (p.foto ? subirFotoPartida(pedidoId, ids[i], p.foto) : p.fotoCatalogo)),
  )

  return {
    pedido: {
      id: pedidoId,
      cliente_id: b.cliente.id,
      sucursal_origen_id: sucursalUnicaId ?? textoONulo(b.sucursalOrigenId),
      sucursal_produccion_id: sucursalUnicaId ?? textoONulo(b.sucursalProduccionId),
      creado_por: yo.id,
      fecha_compromiso: b.fechaCompromiso ? fechaCompromisoIso(b.fechaCompromiso) : null,
      prioridad: b.prioridad,
      estado_general: 'cotizacion',
    },
    partidas: b.partidas.map((p, i) => ({ ...filaPartida(p, ids[i], fotos[i], disenos), pedido_id: pedidoId })),
    ubicaciones: b.partidas.flatMap((p, i) =>
      filasUbicacion(p, idsUbicacion, disenos).map((u) => ({ ...u, partida_id: ids[i] })),
    ),
    entrega: filaEntrega(pedidoId, b.entrega),
    precios: importes.map((x, i) => ({
      partida_id: ids[i],
      precio_prenda: x.prenda ?? 0,
      precio_nombre: x.nombre,
      precio_ponchado: x.ponchado,
      precio_unitario: x.unitario,
      subtotal_partida: x.importe,
    })),
    preciosUbicacion: importes.flatMap((x) =>
      x.bordados.flatMap((u) => (u.precio === null ? [] : [{ ubicacion_id: idsUbicacion.get(u.id)!, precio: u.precio }])),
    ),
    financiero: cobra ? { pedido_id: pedidoId, ...totalesDe(b), anticipo_requerido: redondear(aNumero(b.anticipo)) } : null,
    pago:
      cobra && b.abono.activo
        ? {
            id: crypto.randomUUID(),
            pedido_id: pedidoId,
            monto: redondear(aNumero(b.abono.monto)),
            metodo_pago: b.abono.metodo,
            referencia: llevaReferencia(b.abono.metodo) ? textoONulo(b.abono.referencia) : null,
            recibido_por: yo.id,
          }
        : null,
    aprobacion: aprobar ? { nombre: yo.nombre_completo, fecha: new Date().toISOString() } : null,
    usuarioId: yo.id,
    nota: textoONulo(b.nota),
    eventos: { creacion: crypto.randomUUID(), aprobacion: crypto.randomUUID(), nota: crypto.randomUUID() },
  }
}

async function exigir(peticion: PromiseLike<{ error: unknown }>) {
  const { error } = await peticion
  if (error) throw error
}

export function mensajeAprobacion(nombre: string, estado: EstadoGeneral) {
  return `Aprobado por ${nombre}. El pedido pasó a “${ETIQUETA_ESTADO[estado]}”.`
}

/**
 * El pedido nace como cotización y solo al final pasa a preparación: si algo se
 * interrumpe, nunca queda un pedido incompleto en la cola del taller.
 */
export async function ejecutarPlan(
  plan: PlanPedido,
  /** Se llama en cuanto el pedido existe (`true`), o pudo haberse creado (`false`). */
  alCrear: (confirmado: boolean) => void,
): Promise<{ id: string; folio: string }> {
  const id = plan.pedido.id
  const siFalta = { ignoreDuplicates: true }
  const evento = { pedido_id: id, usuario_id: plan.usuarioId }

  const creado = await supabase.from('pedidos').upsert(plan.pedido, siFalta)
  // Con código, la base lo rechazó y no existe. Sin código, se perdió la respuesta.
  if (!creado.error?.code) alCrear(creado.error === null)
  if (creado.error) throw creado.error
  await exigir(supabase.from('partidas_pedido').upsert(plan.partidas, siFalta))
  await exigir(supabase.from('ubicaciones_partida').upsert(plan.ubicaciones, siFalta))
  await exigir(supabase.from('pedidos_entrega').upsert(plan.entrega, siFalta))
  if (plan.precios.length > 0) await exigir(supabase.from('partidas_precios').upsert(plan.precios, siFalta))
  if (plan.preciosUbicacion.length > 0) {
    await exigir(supabase.from('ubicaciones_precios').upsert(plan.preciosUbicacion, siFalta))
  }
  if (plan.financiero) await exigir(supabase.from('pedidos_financiero').upsert(plan.financiero, siFalta))
  if (plan.pago) await exigir(supabase.from('pagos_pedido').upsert(plan.pago, siFalta))

  const piezas = plan.partidas.reduce((suma, p) => suma + (p.cantidad_total_piezas ?? 0), 0)
  await exigir(
    supabase.from('bitacora_actividad').upsert(
      {
        ...evento,
        id: plan.eventos.creacion,
        tipo_evento: 'cambio_estado',
        mensaje: `Pedido creado como cotización con ${plural(plan.partidas.length, 'producto')} y ${plural(piezas, 'pieza')}.`,
        datos_nuevos: { estado_general: 'cotizacion' },
      },
      siFalta,
    ),
  )

  if (plan.aprobacion) {
    // En un reintento puede estar ya aprobado: el filtro lo deja como está.
    await exigir(
      supabase
        .from('pedidos')
        .update({
          estado_general: 'en_preparacion',
          aprobacion_cliente: true,
          aprobado_por_nombre: plan.aprobacion.nombre,
          fecha_aprobacion: plan.aprobacion.fecha,
        })
        .eq('id', id)
        .eq('estado_general', 'cotizacion'),
    )
  }

  const { data, error } = await supabase.from('pedidos').select('folio, estado_general').eq('id', id).single()
  if (error) throw error

  if (plan.aprobacion) {
    await exigir(
      supabase.from('bitacora_actividad').upsert(
        {
          ...evento,
          id: plan.eventos.aprobacion,
          tipo_evento: 'aprobacion',
          mensaje: mensajeAprobacion(plan.aprobacion.nombre, data.estado_general),
          datos_anteriores: { estado_general: 'cotizacion' },
          datos_nuevos: { estado_general: data.estado_general },
        },
        siFalta,
      ),
    )
  }
  if (plan.nota) {
    await exigir(
      supabase
        .from('bitacora_actividad')
        .upsert({ ...evento, id: plan.eventos.nota, tipo_evento: 'nota_turno', mensaje: plan.nota }, siFalta),
    )
  }
  return { id, folio: data.folio }
}
