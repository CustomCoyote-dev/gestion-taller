import { Download } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useDescargar } from '@/hooks/use-url-firmada'

export function BotonDescargar({
  ruta,
  nombre,
  className = 'h-11',
  children,
}: {
  ruta: string
  nombre: string
  className?: string
  children: ReactNode
}) {
  const descargar = useDescargar()
  return (
    <Button
      variant="outline"
      className={className}
      title={nombre}
      disabled={descargar.isPending}
      onClick={() => descargar.mutate({ ruta, nombre })}
    >
      <Download aria-hidden />
      {children}
    </Button>
  )
}
