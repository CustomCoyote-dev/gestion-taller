import { Input } from '@/components/ui/input'

export function CampoNumero({
  entero = false,
  onValor,
  className,
  ...resto
}: { entero?: boolean; onValor: (valor: string) => void } & React.ComponentProps<typeof Input>) {
  return (
    <Input
      {...resto}
      type="number"
      min={0}
      step={entero ? 1 : 0.01}
      inputMode={entero ? 'numeric' : 'decimal'}
      className={`h-11 ${className ?? ''}`}
      // La rueda del ratón cambiaría la cantidad sin querer al desplazarse.
      onWheel={(e) => e.currentTarget.blur()}
      onChange={(e) => onValor(e.target.value)}
    />
  )
}
