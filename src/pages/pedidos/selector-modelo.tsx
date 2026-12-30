import { Campo } from '@/components/campo'
import { Input } from '@/components/ui/input'
import { NativeSelectOption } from '@/components/ui/native-select'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { modelosDeCatalogo } from '@/lib/catalogo'
import { llevaMarca } from '@/lib/pedidos'
import { ListaUbicaciones } from '@/pages/pedidos/campos-ubicacion'

/** Los modelos del catálogo, u “Otra” para escribirlo. Sin ninguno en el catálogo, solo se escribe. */
export function SelectorModelo({
  tipo,
  marca,
  valor,
  onCambiar,
}: {
  tipo: string
  marca: string | null
  valor: string
  onCambiar: (modelo: string) => void
}) {
  const catalogo = useCatalogoFotos()
  const modelos = modelosDeCatalogo(catalogo.data ?? [], tipo, marca)
  const ejemplo = llevaMarca(tipo) ? '5003' : 'Marca y modelo'
  return (
    <Campo etiqueta={llevaMarca(tipo) ? 'Modelo (opcional)' : 'Marca y modelo (opcional)'}>
      {(a) =>
        modelos.length > 0 ? (
          <ListaUbicaciones
            {...a}
            valor={valor}
            sugeridas={modelos}
            etiquetaOtra="¿Cuál modelo?"
            ejemplo={ejemplo}
            vacia={<NativeSelectOption value="">Sin especificar</NativeSelectOption>}
            onCambiar={onCambiar}
          />
        ) : (
          <Input
            {...a}
            autoComplete="off"
            maxLength={60}
            // Escrito antes de que cargue, no encontraría su foto.
            disabled={catalogo.isLoading}
            placeholder={catalogo.isLoading ? 'Cargando modelos…' : llevaMarca(tipo) ? 'Ej. 5003' : 'Ej. Dickies 574'}
            className="h-11"
            value={valor}
            onChange={(e) => onCambiar(e.target.value)}
          />
        )
      }
    </Campo>
  )
}
