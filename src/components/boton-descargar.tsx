import { Download } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useDescargar } from '@/hooks/use-url-firmada'

export function BotonDescargar({
  ruta,
  nombre,
  variante = 'outline',
  children,
}: {
  ruta: string
  nombre: string
  variante?: 'default' | 'outline'
  children: ReactNode
}) {
  const descargar = useDescargar()
  return (
    <Button
      variant={variante}
      className="h-11"
      title={nombre}
      disabled={descargar.isPending}
      onClick={() => descargar.mutate({ ruta, nombre })}
    >
      <Download aria-hidden />
      {children}
    </Button>
  )
}
