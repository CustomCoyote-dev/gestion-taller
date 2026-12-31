import type { ReactNode } from 'react'

/**
 * Lo que avanza o guarda, siempre a la vista. En celular ocupa el lugar del menú inferior (ver
 * `sinMenuInferior`); en PC se queda pegada al fondo de la página.
 */
export function BarraCaptura({ children }: { children: ReactNode }) {
  return (
    <>
      <div
        role="region"
        aria-label="Avanzar o guardar"
        className="fixed inset-x-0 bottom-0 z-30 space-y-2 border-t bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgb(15_23_42/0.08)] lg:sticky lg:bottom-4 lg:rounded-xl lg:border lg:p-4 lg:shadow-lg"
      >
        {children}
      </div>
      {/* Para que lo último de la página no quede debajo. */}
      <div aria-hidden className="h-20 lg:hidden" />
    </>
  )
}
