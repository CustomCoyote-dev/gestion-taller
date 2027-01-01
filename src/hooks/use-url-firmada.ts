import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { crearUrlFirmada, crearUrlMiniatura } from '@/lib/archivos'
import { ErrorUsuario, mensajeError } from '@/lib/errores'

/** La URL dura 15 min; se renueva a los 10 para no entregar una por vencer. */
const FRESCA_MS = 10 * 60 * 1000

function consultaUrl(ruta: string, nombreDescarga?: string) {
  return queryOptions({
    queryKey: ['url-firmada', ruta, nombreDescarga ?? null],
    queryFn: () => (nombreDescarga === undefined ? crearUrlMiniatura(ruta) : crearUrlFirmada(ruta, nombreDescarga)),
    staleTime: FRESCA_MS,
    networkMode: 'always',
    retry: 1,
  })
}

export function useUrlFirmada(ruta: string | null) {
  return useQuery({ ...consultaUrl(ruta ?? ''), enabled: ruta !== null })
}

export function useDescargar() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ ruta, nombre }: { ruta: string; nombre: string }) => {
      const url = await queryClient.fetchQuery(consultaUrl(ruta, nombre))
      if (!/\.svg$/i.test(ruta)) return url
      // Storage ignora el nombre en los SVG: sin esto se descargaría como "88746917-….svg".
      const respuesta = await fetch(url)
      if (!respuesta.ok) throw new ErrorUsuario('No se pudo descargar el archivo. Inténtalo de nuevo')
      return URL.createObjectURL(await respuesta.blob())
    },
    onSuccess: (url, { nombre }) => {
      // Storage responde como archivo adjunto: descarga sin salir de la app.
      const enlace = document.createElement('a')
      enlace.href = url
      // Solo cuenta en las URL locales; en las demás manda el nombre que envía Storage.
      enlace.download = nombre
      document.body.append(enlace)
      enlace.click()
      enlace.remove()
      if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 60_000)
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
}
