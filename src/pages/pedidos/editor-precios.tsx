import { useId } from 'react'
import { CampoNumero } from '@/components/campo-numero'
import { importePartida, type Cotizable, type PreciosBorrador } from '@/lib/pedidos'
import { pesos, plural } from '@/lib/texto'

/** El precio de un producto, sumando la prenda y todo lo que lleva. */
export function EditorPrecios({
  titulo,
  cotizable: c,
  valor,
  onCambiar,
}: {
  titulo: string
  cotizable: Cotizable
  valor: PreciosBorrador
  onCambiar: (precios: PreciosBorrador) => void
}) {
  const { unitario, importe, bordados } = importePartida(c, valor)
  const cambiar = (cambios: Partial<PreciosBorrador>) => onCambiar({ ...valor, ...cambios })
  const empezado = [valor.prenda, valor.nombre, valor.ponchado, ...Object.values(valor.bordados)].some(Boolean)
  const sinPrecio = c.bordados.filter((b, i) => !b.incluido && bordados[i].precio === null).map((b) => b.etiqueta)

  return (
    <section aria-label={`Precios de ${titulo}`} className="space-y-2 rounded-md border p-3">
      <h3 className="font-medium break-words">
        {titulo} · {plural(c.piezas, 'pieza')}
      </h3>
      <Renglon etiqueta={c.tipo} valor={valor.prenda} onValor={(prenda) => cambiar({ prenda })} />
      {c.bordados.map((b) => (
        <Renglon
          key={b.id}
          etiqueta={b.etiqueta}
          ayuda={b.incluido ? 'Incluido en la gorra. Escribe solo si cobras algo extra.' : undefined}
          valor={valor.bordados[b.id] ?? ''}
          onValor={(precio) => cambiar({ bordados: { ...valor.bordados, [b.id]: precio } })}
        />
      ))}
      <Suma etiqueta="Precio por pieza" cantidad={unitario} />
      {c.nombres > 0 && (
        <Renglon
          etiqueta={`Cada nombre (${c.nombres})`}
          ayuda="Vacío si no lo cobras aparte."
          valor={valor.nombre}
          onValor={(nombre) => cambiar({ nombre })}
        />
      )}
      {c.servicio === 'bordado' && (
        <Renglon
          etiqueta="Ponchado"
          ayuda="Se cobra una sola vez. Vacío si no aplica; 0 si lo regalas."
          valor={valor.ponchado}
          onValor={(ponchado) => cambiar({ ponchado })}
        />
      )}
      <Suma etiqueta="Importe" cantidad={importe} />
      {empezado && sinPrecio.length > 0 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm break-words text-amber-900">
          Sin precio: {sinPrecio.join(', ')}. Si va incluido, escribe 0.
        </p>
      )}
    </section>
  )
}

function Renglon({
  etiqueta,
  ayuda,
  valor,
  onValor,
}: {
  etiqueta: string
  ayuda?: string
  valor: string
  onValor: (valor: string) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1 text-sm">
        <label htmlFor={id} className="break-words">
          {etiqueta}
        </label>
        {ayuda && (
          <p id={`${id}-ayuda`} className="text-muted-foreground">
            {ayuda}
          </p>
        )}
      </div>
      <span className="text-muted-foreground" aria-hidden>
        $
      </span>
      <CampoNumero
        id={id}
        aria-describedby={ayuda && `${id}-ayuda`}
        className="w-28 shrink-0 text-right"
        value={valor}
        onValor={onValor}
      />
    </div>
  )
}

function Suma({ etiqueta, cantidad }: { etiqueta: string; cantidad: number }) {
  return (
    <p className="flex justify-between gap-3 border-t pt-2 font-medium">
      <span>{etiqueta}</span>
      <span className="tabular-nums">{pesos(cantidad)}</span>
    </p>
  )
}
