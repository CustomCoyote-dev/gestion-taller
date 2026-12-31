import { FileText, ImageOff, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { useUrlFirmada } from '@/hooks/use-url-firmada'
import { esImagen, extensionDe } from '@/lib/archivos'
import { cn } from '@/lib/utils'

/** Vista de un archivo privado: la imagen, o un ícono si no se puede mostrar. */
export function Miniatura({ ruta, alt, className }: { ruta: string | null; alt: string; className?: string }) {
  const visible = ruta !== null && esImagen(ruta)
  const url = useUrlFirmada(visible ? ruta : null)
  // Se guarda la URL que falló: al renovarse la firma, se intenta de nuevo.
  const [urlRota, setUrlRota] = useState<string | null>(null)

  let contenido
  if (!ruta) contenido = <Icono icono={ImageOff} texto="Sin imagen" />
  else if (!visible) contenido = <Icono icono={FileText} texto={`Archivo ${extensionDe(ruta).toUpperCase()}`} />
  else if (url.isError || (url.data && url.data === urlRota)) contenido = <Icono icono={ImageOff} texto="No se pudo cargar" />
  else if (!url.data) contenido = <Skeleton className="size-full rounded-none" />
  else {
    contenido = (
      <img
        src={url.data}
        alt={alt}
        loading="lazy"
        className="size-full object-contain"
        onError={() => setUrlRota(url.data)}
      />
    )
  }

  return (
    <div className={cn('@container flex items-center justify-center overflow-hidden rounded-md border bg-white', className)}>
      {contenido}
    </div>
  )
}

function Icono({ icono: Dibujo, texto }: { icono: LucideIcon; texto: string }) {
  return (
    <span className="flex flex-col items-center gap-1 p-2 text-center text-xs text-muted-foreground">
      <Dibujo className="size-8 @max-[4.5rem]:size-6" aria-hidden />
      {/* En las chicas solo cabe el ícono. */}
      <span className="@max-[4.5rem]:sr-only">{texto}</span>
    </span>
  )
}
