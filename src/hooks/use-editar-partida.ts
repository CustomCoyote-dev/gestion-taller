import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { avisandoSiPasa } from '@/hooks/use-gestion'
import { useRefrescarPedido, type PartidaDetalle, type PedidoDetalle } from '@/hooks/use-pedidos'
import { esperadosDe, filaNombre, listaNombres, type NombresBorrador } from '@/lib/nombres'
import {
  aNumero,
  coloresDe,
  filaNueva,
  matrizDe,
  totalPiezas,
  ubicacionNombres,
  ubicacionSiguiente,
  type CantidadesBorrador,
  type UbicacionBorrador,
} from '@/lib/pedidos'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import { supabase } from '@/lib/supabase'
import { textoONulo } from '@/lib/texto'
import type { Especificacion, NombreLista } from '@/types/database'

export type EdicionPartida = CantidadesBorrador & NombresBorrador & { marca: string | null; modelo: string; ubicaciones: UbicacionBorrador[] }

/** Lo que hay en pantalla, igual que `especificacion_partida` en la base: así detecta ediciones cruzadas. */
export function especificacionDe(p: PartidaDetalle): Especificacion {
  return {
    matriz: p.matriz_tallas_colores,
    ubicaciones: [...p.ubicaciones_partida]
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((u) => ({
        id: u.id,
        tipo: u.tipo,
        ubicacion: u.ubicacion,
        ancho: u.ancho_solicitado,
        alto: u.alto_solicitado,
        unidad: u.unidad_medida,
        instrucciones: u.instrucciones_especificas,
        ...(u.colores && { colores: u.colores }),
      })),
  }
}

export function edicionDe(p: PartidaDetalle): EdicionPartida {
  const matriz = p.matriz_tallas_colores
  const porTallas = Array.isArray(matriz) && matriz.length > 0
  // Sin una sola talla: gorras contadas por color.
  const soloColor = porTallas && matriz.every((fila) => TALLAS.every((t) => !Number(fila[t])))
  const nombres = (p.lista_personalizacion ?? []).map(filaNombre)
  const filas = porTallas
    ? matriz.map((fila) => {
        const nueva = filaNueva()
        for (const t of TALLAS) if (Number(fila[t]) > 0) nueva.tallas[t] = String(fila[t])
        return { ...nueva, color: String(fila.color ?? ''), piezas: soloColor ? String(fila[UNITALLA] ?? '') : '' }
      })
    : [filaNueva()]
  return {
    marca: p.marca ?? '',
    modelo: p.modelo ?? '',
    nombres,
    nombresPegados: '',
    listaPendiente: p.nombres_esperados !== null,
    modo: soloColor ? 'colores' : porTallas ? 'tallas' : 'unica',
    cantidadUnica: porTallas ? '' : String(p.cantidad_total_piezas || ''),
    filas,
    ubicaciones: [
      ...p.ubicaciones_partida.map((u) => ({
        id: u.id,
        tipo: u.tipo,
        ubicacion: u.ubicacion,
        disenoId: u.diseno_id ?? '',
        ancho: u.ancho_solicitado === null ? '' : String(u.ancho_solicitado),
        alto: u.alto_solicitado === null ? '' : String(u.alto_solicitado),
        // Con medidas y sin unidad: se capturó cuando la única era cm.
        unidad: u.unidad_medida ?? (u.ancho_solicitado !== null || u.alto_solicitado !== null ? 'cm' : 'mm'),
        instrucciones: u.instrucciones_especificas ?? '',
        colores: u.colores && filas.filter((f) => u.colores!.includes(f.color)).map((f) => f.id),
      })),
      // Pedidos de antes: tienen nombres, pero no dónde van. Se pide al editar.
      ...(nombres.length > 0 && !ubicacionNombres(p.ubicaciones_partida) ? [ubicacionSiguiente(p.ubicaciones_partida, 'nombres')] : []),
    ],
  }
}

/**
 * Con la lista pendiente se esperan nombres para todas las piezas. Los pedidos de antes que dicen
 * cuántos serán lo conservan: es lo que se cobra, y editar otra cosa no debe cambiarlo.
 */
function esperadosAlEditar(edicion: EdicionPartida, antes: number | null, piezasAntes: number): number {
  const esperados = esperadosDe(edicion, totalPiezas(edicion)) ?? 0
  return antes !== null && antes < piezasAntes ? Math.min(antes, esperados) : esperados
}

export function useEditarPartida(pedido: Pick<PedidoDetalle, 'id' | 'folio'>, partidaId: string) {
  const refrescar = useRefrescarPedido()
  return useMutation({
    mutationFn: async ({
      antes,
      nombresAntes,
      marcaAntes,
      modeloAntes,
      esperadosAntes,
      piezasAntes,
      edicion,
      solicitudes,
    }: {
      antes: Especificacion
      nombresAntes: NombreLista[] | null
      marcaAntes: string | null
      modeloAntes: string | null
      esperadosAntes: number | null
      piezasAntes: number
      edicion: EdicionPartida
      solicitudes: string[]
    }) => {
      const conNombres = ubicacionNombres(edicion.ubicaciones)
      // Lo escrito con la casilla marcada no cuenta, pero lo que el pedido ya tenía no se borra.
      const nombres = !conNombres
        ? []
        : edicion.listaPendiente
          ? (nombresAntes ?? [])
          : listaNombres(edicion.nombres, conNombres.ubicacion)
      return avisandoSiPasa(pedido.id, async () => {
        const { data, error } = await supabase.rpc('editar_producto', {
          p_partida_id: partidaId,
          p_antes: antes,
          p_matriz: matrizDe(edicion),
          p_ubicaciones: edicion.ubicaciones.map((u) => ({
            id: u.id,
            tipo: u.tipo,
            ubicacion: u.ubicacion.trim(),
            ancho: u.ancho ? aNumero(u.ancho) : null,
            alto: u.alto ? aNumero(u.alto) : null,
            unidad: u.unidad,
            instrucciones: textoONulo(u.instrucciones),
            colores: coloresDe(edicion, u) ?? undefined,
          })),
          p_nombres_antes: nombresAntes,
          p_nombres: nombres,
          p_solicitudes: solicitudes,
          p_marca_antes: marcaAntes,
          p_marca: edicion.marca,
          p_modelo_antes: modeloAntes,
          p_modelo: edicion.modelo,
          p_esperados_antes: esperadosAntes,
          p_esperados: conNombres ? esperadosAlEditar(edicion, esperadosAntes, piezasAntes) : 0,
        })
        if (error) throw error
        return data
      })
    },
    onSuccess: ({ data: { version }, promovido }) =>
      toast.success(
        `${promovido ? `${pedido.folio} está completo y pasó al taller` : 'Cambios guardados'}${version > 1 ? ` · orden v${version}. Imprime de nuevo la Hoja de Producción` : ''}`,
        { duration: 8000 },
      ),
    onSettled: () => refrescar(pedido.id),
  })
}
