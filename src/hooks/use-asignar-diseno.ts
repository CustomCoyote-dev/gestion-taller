import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { usePerfil } from '@/contexts/auth-context'
import { registrarEvento, useRefrescarPedido } from '@/hooks/use-pedidos'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_ESTADO } from '@/lib/etiquetas'
import { admiteSolicitudes, puedeAsignarDiseno } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import type { EstadoGeneral, PerfilUsuario, Servicio } from '@/types/database'

type UbicacionActual = {
  ubicacion: string
  diseno_id: string | null
  version_diseno_id: string | null
  disenos_boveda: { nombre_diseno: string } | null
  versiones_diseno: { numero_version: number } | null
  partidas_pedido: {
    id: string
    tipo_producto: string
    servicio: Servicio
    pedidos: { cliente_id: string; estado_general: EstadoGeneral }
  }
}

function nombreConVersion(nombre: string, version: number | undefined) {
  return `“${nombre}” (${version === undefined ? 'sin versión' : `v${version}`})`
}

async function asignarDiseno(pedidoId: string, ubicacionId: string, disenoId: string, yo: PerfilUsuario) {
  // Se lee justo antes: la pantalla puede tener un estado viejo.
  const { data: antes, error } = await supabase
    .from('ubicaciones_partida')
    .select(
      `ubicacion, diseno_id, version_diseno_id,
       disenos_boveda!ubicaciones_partida_diseno_id_fkey(nombre_diseno),
       versiones_diseno!ubicaciones_partida_version_diseno_id_fkey(numero_version),
       partidas_pedido!inner(id, tipo_producto, servicio, pedidos!inner(cliente_id, estado_general))`,
    )
    .eq('id', ubicacionId)
    .single()
    .overrideTypes<UbicacionActual, { merge: false }>()
  if (error) throw error
  const partida = antes.partidas_pedido
  const { cliente_id: clienteId, estado_general: estado } = partida.pedidos
  if (!puedeAsignarDiseno(yo.rol, estado)) {
    throw new ErrorUsuario(`El pedido está en “${ETIQUETA_ESTADO[estado]}” y ya no puedes cambiar sus diseños`)
  }

  const { data: diseno, error: errorDiseno } = await supabase
    .from('disenos_boveda')
    .select('nombre_diseno, cliente_id, clientes!inner(es_taller), vigentes:versiones_diseno!versiones_diseno_diseno_id_fkey(id, numero_version)')
    .eq('id', disenoId)
    .eq('tipo_servicio', partida.servicio)
    .is('eliminado_en', null)
    .eq('vigentes.es_vigente', true)
    .maybeSingle()
  if (errorDiseno) throw errorDiseno
  if (!diseno || (diseno.cliente_id !== clienteId && !diseno.clientes.es_taller)) throw new ErrorUsuario('Ese diseño ya no está disponible para este cliente y servicio. Elige otro')
  const vigente = diseno.vigentes.at(0)

  const { data: guardada, error: errorGuardar } = await supabase
    .from('ubicaciones_partida')
    .update({ diseno_id: disenoId, version_diseno_id: vigente?.id ?? null })
    .eq('id', ubicacionId)
    .select('id')
    .maybeSingle()
  if (errorGuardar) throw errorGuardar
  // El RLS no devuelve la fila si el pedido se congeló entre la lectura y el cambio.
  if (!guardada) throw new ErrorUsuario('No se guardó el cambio: el taller ya empezó el pedido o no tienes permiso')

  if (admiteSolicitudes(estado)) {
    const anterior = antes.disenos_boveda
      ? nombreConVersion(antes.disenos_boveda.nombre_diseno, antes.versiones_diseno?.numero_version)
      : antes.diseno_id
        ? 'un diseño eliminado'
        : 'sin diseño'
    try {
      await registrarEvento({
        pedido_id: pedidoId,
        usuario_id: yo.id,
        tipo_evento: 'edicion_produccion',
        mensaje: `Cambio de diseño con el pedido en trabajo. ${partida.tipo_producto}, ${antes.ubicacion}: de ${anterior} a ${nombreConVersion(diseno.nombre_diseno, vigente?.numero_version)}.`,
        datos_anteriores: {
          partida_id: partida.id,
          ubicacion_id: ubicacionId,
          diseno_id: antes.diseno_id,
          version_diseno_id: antes.version_diseno_id,
        },
        datos_nuevos: {
          partida_id: partida.id,
          ubicacion_id: ubicacionId,
          diseno_id: disenoId,
          version_diseno_id: vigente?.id ?? null,
        },
      })
    } catch {
      throw new ErrorUsuario('El diseño sí se cambió, pero no se pudo anotar en la bitácora. Agrega una nota de turno en el pedido')
    }
  }
  return diseno.nombre_diseno
}

export function useAsignarDiseno(pedidoId: string, ubicacion: { id: string; ubicacion: string }) {
  const yo = usePerfil()
  const refrescar = useRefrescarPedido()
  return useMutation({
    mutationFn: (disenoId: string) => asignarDiseno(pedidoId, ubicacion.id, disenoId, yo),
    onSuccess: (nombre) => toast.success(`${ubicacion.ubicacion}: se asignó “${nombre}”`),
    onSettled: () => refrescar(pedidoId),
  })
}
