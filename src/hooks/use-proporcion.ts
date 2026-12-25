import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { DisenoConDetalle } from '@/hooks/use-disenos'
import { crearUrlFirmada, esImagen } from '@/lib/archivos'

/** Alto ÷ ancho de una imagen, o `null` si no se puede medir. */
async function medir(url: string): Promise<number | null> {
  const imagen = new Image()
  imagen.src = url
  await imagen.decode()
  // Un SVG sin medidas propias puede reportar cero.
  return imagen.naturalWidth > 0 && imagen.naturalHeight > 0 ? imagen.naturalHeight / imagen.naturalWidth : null
}

/**
 * Proporción (alto ÷ ancho) conocida de un diseño: las medidas de su versión
 * vigente o, si no las tiene, las de su imagen.
 */
export function useProporcionDiseno(diseno: DisenoConDetalle | undefined): number | null {
  const vigente = diseno?.versiones_diseno.find((v) => v.es_vigente)
  const medida = vigente?.ancho_valor && vigente.alto_valor ? vigente.alto_valor / vigente.ancho_valor : null
  const ruta = [vigente?.vista_previa_path, diseno?.imagen_referencia_path].find((r) => r && esImagen(r)) ?? null
  const imagen = useQuery({
    queryKey: ['proporcion', ruta],
    enabled: medida === null && ruta !== null,
    // Un archivo guardado nunca cambia: cada subida estrena ruta.
    staleTime: Infinity,
    networkMode: 'always',
    retry: 1,
    queryFn: async () => medir(await crearUrlFirmada(ruta!)),
  })
  return medida ?? (ruta ? (imagen.data ?? null) : null)
}

/** Lo mismo para una imagen que todavía no se sube. */
export function useProporcionArchivo(archivo: File | null): number | null {
  const [proporcion, setProporcion] = useState<number | null>(null)
  useEffect(() => {
    setProporcion(null)
    if (!archivo) return
    let vigente = true
    const url = URL.createObjectURL(archivo)
    medir(url)
      .then((p) => vigente && setProporcion(p))
      .catch(() => {})
      .finally(() => URL.revokeObjectURL(url))
    return () => {
      vigente = false
    }
  }, [archivo])
  return proporcion
}
