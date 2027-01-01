import { useMutation } from '@tanstack/react-query'
import { useRef, type FormEvent } from 'react'
import { toast } from 'sonner'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { useRefrescarBoveda, type DisenoSinCliente } from '@/hooks/use-disenos'
import { useProporcionDiseno } from '@/hooks/use-proporcion'
import { mensajeError } from '@/lib/errores'
import { CamposVersion, type CapturaVersion } from '@/pages/boveda/campos-version'

export function FormularioVersion({
  diseno,
  conTitulo = true,
  onOcupado,
  onCerrar,
}: {
  diseno: DisenoSinCliente
  /** `false` si la ventana ya dice qué se sube. */
  conTitulo?: boolean
  /** Avisa mientras se sube, para que no se cierre la ventana a la mitad. */
  onOcupado: (ocupado: boolean) => void
  onCerrar: () => void
}) {
  const refrescar = useRefrescarBoveda()
  const captura = useRef<CapturaVersion>(null)
  const proporcionDiseno = useProporcionDiseno(diseno)

  const guardar = useMutation({
    onMutate: () => onOcupado(true),
    onSettled: () => onOcupado(false),
    mutationFn: () => captura.current!.guardar(diseno),
    onSuccess: ({ numero, vigente, faltoMarcar }) => {
      if (faltoMarcar) {
        toast.warning(`La versión ${numero} se guardó, pero no quedó vigente. Usa “Hacer vigente” en el historial`)
      } else {
        toast.success(vigente ? `La versión ${numero} se guardó y quedó vigente` : `Se guardó la versión ${numero}`)
      }
      onCerrar()
      return refrescar()
    },
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  return (
    <form onSubmit={enviar} className="min-w-0 space-y-4">
      {conTitulo && <h3 className="font-semibold">Subir versión nueva</h3>}
      <CamposVersion ref={captura} servicio={diseno.tipo_servicio} proporcionDiseno={proporcionDiseno} />

      <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
          Cancelar
        </Button>
        <Button type="submit" className="h-11" disabled={guardar.isPending}>
          {guardar.isPending ? 'Subiendo…' : 'Guardar versión'}
        </Button>
      </div>
    </form>
  )
}
