import { Plus, X } from 'lucide-react'
import { useId, useState } from 'react'
import { CampoNumero } from '@/components/campo-numero'
import { Button } from '@/components/ui/button'
import { importePartida, type Cotizable, type PreciosBorrador } from '@/lib/pedidos'
import { pesos, plural } from '@/lib/texto'

/** Un cobro además de la prenda. Solo se ve si ya tiene precio o se pidió con “+ Cobrar …”. */
type Cargo = {
  clave: string
  corta: string
  etiqueta: string
  ayuda?: string
  valor: string
  poner: (valor: string) => Partial<PreciosBorrador>
}

/** El precio de un producto: la prenda, y lo demás solo si se cobra. */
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
  const { unitario, importe } = importePartida(c, valor)
  const cambiar = (cambios: Partial<PreciosBorrador>) => onCambiar({ ...valor, ...cambios })

  const cargos = c.bordados.map((b) => ({
    enTodas: b.piezas === undefined,
    clave: b.id,
    corta: b.corta,
    etiqueta: b.etiqueta,
    ayuda: b.ayuda,
    valor: valor.bordados[b.id] ?? '',
    poner: (precio: string) => ({ bordados: { ...valor.bordados, [b.id]: precio } }),
  }))
  const porPieza: Cargo[] = cargos.filter((x) => x.enTodas)
  const enAlgunas: Cargo[] = cargos.filter((x) => !x.enTodas)
  const aparte: Cargo[] = [
    ...enAlgunas,
    c.nombres > 0 && {
      clave: 'nombre',
      corta: 'Nombres',
      etiqueta: `Cada nombre (${c.nombres})`,
      valor: valor.nombre,
      poner: (nombre: string) => ({ nombre }),
    },
    c.servicio === 'bordado' && {
      clave: 'ponchado',
      corta: 'Ponchado',
      etiqueta: 'Ponchado',
      ayuda: 'Se cobra una sola vez. Escribe 0 si lo regalas.',
      valor: valor.ponchado,
      poner: (ponchado: string) => ({ ponchado }),
    },
  ].filter((x) => x !== false)

  // Lo que ya tenía precio aparece desplegado, y sigue ahí aunque se borre el número para corregirlo.
  const [abiertos, setAbiertos] = useState(() => [...porPieza, ...aparte].filter((x) => x.valor !== '').map((x) => x.clave))
  const [reciente, setReciente] = useState<string | null>(null)
  const abierto = (x: Cargo) => abiertos.includes(x.clave) || x.valor !== ''
  const cerrados = [...porPieza, ...aparte].filter((x) => !abierto(x))

  const renglon = (x: Cargo) => (
    <Renglon
      key={x.clave}
      etiqueta={x.etiqueta}
      ayuda={x.ayuda}
      valor={x.valor}
      enfocar={reciente === x.clave}
      onValor={(precio) => {
        // Queda abierto aunque se vacíe el campo mientras se corrige.
        if (!abiertos.includes(x.clave)) setAbiertos([...abiertos, x.clave])
        cambiar(x.poner(precio))
      }}
      onQuitar={() => {
        setAbiertos(abiertos.filter((clave) => clave !== x.clave))
        cambiar(x.poner(''))
      }}
      textoQuitar={`No cobrar ${x.corta}`}
    />
  )

  return (
    <section aria-label={`Precios de ${titulo}`} className="space-y-2 rounded-lg bg-fondo p-3">
      <h3 className="font-medium break-words">
        {titulo} · {plural(c.piezas, 'pieza')}
      </h3>
      <Renglon etiqueta={c.tipo} valor={valor.prenda} onValor={(prenda) => cambiar({ prenda })} />
      {porPieza.filter(abierto).map(renglon)}
      {porPieza.some(abierto) && <Suma etiqueta="Precio por pieza" cantidad={unitario} />}
      {aparte.filter(abierto).map(renglon)}
      {cerrados.length > 0 && (
        <div role="group" aria-label="Cobros adicionales" className="flex flex-wrap gap-2 py-1">
          {cerrados.map((x) => (
            <Button
              key={x.clave}
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full rounded-full px-3 text-left whitespace-normal"
              onClick={() => {
                setAbiertos([...abiertos, x.clave])
                setReciente(x.clave)
              }}
            >
              <Plus aria-hidden />
              <span className="min-w-0 break-words">Cobrar {x.corta}</span>
            </Button>
          ))}
        </div>
      )}
      <Suma etiqueta="Importe" cantidad={importe} />
    </section>
  )
}

function Renglon({
  etiqueta,
  ayuda,
  valor,
  enfocar,
  onValor,
  onQuitar,
  textoQuitar,
}: {
  etiqueta: string
  ayuda?: string
  valor: string
  /** Recién agregado: listo para escribir. */
  enfocar?: boolean
  onValor: (valor: string) => void
  /** Sin él, el precio siempre está a la vista. */
  onQuitar?: () => void
  textoQuitar?: string
}) {
  const id = useId()
  return (
    <div>
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="min-w-0 flex-1 text-sm break-words">
          {etiqueta}
        </label>
        <span className="text-muted-foreground" aria-hidden>
          $
        </span>
        <CampoNumero
          id={id}
          aria-describedby={ayuda && `${id}-ayuda`}
          autoFocus={enfocar}
          className="w-24 shrink-0 text-right sm:w-28"
          value={valor}
          onValor={onValor}
        />
        {onQuitar ? (
          <Button type="button" variant="ghost" className="size-11 shrink-0" aria-label={textoQuitar} onClick={onQuitar}>
            <X aria-hidden />
          </Button>
        ) : (
          // Mismo ancho que la ×: los campos quedan alineados.
          <span className="w-11 shrink-0" aria-hidden />
        )}
      </div>
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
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
