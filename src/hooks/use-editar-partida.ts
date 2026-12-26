import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useRefrescarPedido, type PartidaDetalle } from '@/hooks/use-pedidos'
import { filaNombre, listaNombres, type NombresBorrador } from '@/lib/nombres'
import { aNumero, filaNueva, matrizDe, type CantidadesBorrador, type UbicacionBorrador } from '@/lib/pedidos'
import { TALLAS, UNITALLA } from '@/lib/tallas'
import { supabase } from '@/lib/supabase'
import { textoONulo } from '@/lib/texto'
import type { Especificacion, NombreLista } from '@/types/database'

export type EdicionPartida = CantidadesBorrador & NombresBorrador & { marca: string | null; ubicaciones: UbicacionBorrador[] }

/** Lo que hay en pantalla, igual que `especificacion_partida` en la base: así detecta ediciones cruzadas. */
export function especificacionDe(p: PartidaDetalle): Especificacion {
  return {
    matriz: p.matriz_tallas_colores,
    ubicaciones: [...p.ubicaciones_partida]
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((u) => ({
        id: u.id,
        ubicacion: u.ubicacion,
        ancho: u.ancho_solicitado,
        alto: u.alto_solicitado,
        unidad: u.unidad_medida,
        instrucciones: u.instrucciones_especificas,
      })),
  }
}

export function edicionDe(p: PartidaDetalle): EdicionPartida {
  const matriz = p.matriz_tallas_colores
  const porTallas = Array.isArray(matriz) && matriz.length > 0
  // Sin una sola talla: gorras contadas por color.
  const soloColor = porTallas && matriz.every((fila) => TALLAS.every((t) => !Number(fila[t])))
  const nombres = (p.lista_personalizacion ?? []).map(filaNombre)
  return {
    marca: p.marca ?? '',
    conNombres: nombres.length > 0,
    nombres,
    nombresPegados: '',
    modo: soloColor ? 'colores' : porTallas ? 'tallas' : 'unica',
    cantidadUnica: porTallas ? '' : String(p.cantidad_total_piezas || ''),
    filas: porTallas
      ? matriz.map((fila) => {
          const nueva = filaNueva()
          for (const t of TALLAS) if (Number(fila[t]) > 0) nueva.tallas[t] = String(fila[t])
          return { ...nueva, color: String(fila.color ?? ''), piezas: soloColor ? String(fila[UNITALLA] ?? '') : '' }
        })
      : [filaNueva()],
    ubicaciones: p.ubicaciones_partida.map((u) => ({
      id: u.id,
      ubicacion: u.ubicacion,
      disenoId: u.diseno_id ?? '',
      ancho: u.ancho_solicitado === null ? '' : String(u.ancho_solicitado),
      alto: u.alto_solicitado === null ? '' : String(u.alto_solicitado),
      unidad: u.unidad_medida ?? 'cm',
      instrucciones: u.instrucciones_especificas ?? '',
    })),
  }
}

export function useEditarPartida(pedidoId: string, partidaId: string) {
  const refrescar = useRefrescarPedido()
  return useMutation({
    mutationFn: async ({
      antes,
      nombresAntes,
      marcaAntes,
      edicion,
      solicitudes,
    }: {
      antes: Especificacion
      nombresAntes: NombreLista[] | null
      marcaAntes: string | null
      edicion: EdicionPartida
      solicitudes: string[]
    }) => {
      const { data, error } = await supabase.rpc('editar_producto', {
        p_partida_id: partidaId,
        p_antes: antes,
        p_matriz: matrizDe(edicion),
        p_ubicaciones: edicion.ubicaciones.map((u) => ({
          id: u.id,
          ubicacion: u.ubicacion.trim(),
          ancho: u.ancho ? aNumero(u.ancho) : null,
          alto: u.alto ? aNumero(u.alto) : null,
          unidad: u.unidad,
          instrucciones: textoONulo(u.instrucciones),
        })),
        p_nombres_antes: nombresAntes,
        p_nombres: edicion.conNombres ? listaNombres(edicion.nombres) : [],
        p_solicitudes: solicitudes,
        p_marca_antes: marcaAntes,
        p_marca: edicion.marca,
      })
      if (error) throw error
      return data
    },
    onSuccess: ({ version }) =>
      toast.success(
        `Cambios guardados${version > 1 ? ` · orden v${version}. Imprime de nuevo la Hoja de Producción` : ''}`,
        { duration: 8000 },
      ),
    onSettled: () => refrescar(pedidoId),
  })
}
