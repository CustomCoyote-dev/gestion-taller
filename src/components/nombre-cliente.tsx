import { contactoCliente, nombreCliente, type NombresCliente } from '@/lib/clientes'
import { cn } from '@/lib/utils'

/** Empresa y, debajo, su contacto si lo tiene. Con `span`, para usarlo también dentro de botones y enlaces. */
export function NombreCliente({ cliente, className }: { cliente: NombresCliente | null | undefined; className?: string }) {
  const contacto = contactoCliente(cliente)
  return (
    <span className="block min-w-0 break-words">
      <span className={cn('block font-medium', className)}>{nombreCliente(cliente)}</span>
      {contacto && <span className="block text-sm font-normal text-muted-foreground">{contacto}</span>}
    </span>
  )
}
