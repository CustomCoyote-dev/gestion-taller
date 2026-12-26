import { NativeSelectOption } from '@/components/ui/native-select'

/**
 * Texto de una lista sin elegir ("Elige una sucursal"). No aparece al desplegarla:
 * ahí se vería como una opción más. Dibujarla solo mientras el valor esté vacío.
 */
export function OpcionTitulo({ children }: { children: string }) {
  return (
    <NativeSelectOption value="" disabled hidden>
      {children}
    </NativeSelectOption>
  )
}
