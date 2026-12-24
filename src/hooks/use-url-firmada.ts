import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { crearUrlFirmada } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'

/** La URL dura 15 min; se renueva a los 10 para no entregar una por vencer. */
const FRESCA_MS = 10 * 60 * 1000

function consultaUrl(ruta: string, nombreDescarga?: string) {
  return queryOptions({
    queryKey: ['url-firmada', ruta, nombreDescarga ?? null],
    queryFn: () => crearUrlFirmada(ruta, nombreDescarga),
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
    mutationFn: ({ ruta, nombre }: { ruta: string; nombre: string }) =>
      queryClient.fetchQuery(consultaUrl(ruta, nombre)),
    onSuccess: (url) => {
      // Storage responde como archivo adjunto: descarga sin salir de la app.
      const enlace = document.createElement('a')
      enlace.href = url
      document.body.append(enlace)
      enlace.click()
      enlace.remove()
    },
    onError: (error) => toast.error(mensajeError(error)),
  })
}
