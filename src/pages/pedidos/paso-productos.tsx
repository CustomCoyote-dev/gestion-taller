import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { MasDetalles } from '@/components/mas-detalles'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { ETIQUETA_ORIGEN, ETIQUETA_PIEZAS, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  estadoPiezasDe,
  filaNueva,
  llevaMarca,
  partidaNueva,
  TIPOS_PRODUCTO,
  totalPiezas,
  type CantidadesBorrador,
  type FilaColor,
  type PartidaBorrador,
} from '@/lib/pedidos'
import { seguirColor } from '@/lib/nombres'
import { TALLAS } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import { FotoProducto } from '@/pages/pedidos/foto-producto'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { SelectorColor } from '@/pages/pedidos/selector-color'
import { SelectorMarca } from '@/pages/pedidos/selector-marca'
import type { EstadoPiezas, OrigenMercancia, Servicio } from '@/types/database'

const ETIQUETA_MODO: Record<PartidaBorrador['modo'], string> = {
  tallas: 'Por tallas y colores',
  colores: 'Por color',
  unica: 'Cantidad única',
}

const PRENDAS = ['Camisa', 'Playera', 'Playera polo', 'Chamarra', 'Chaleco']

/** Lo más común de cada producto; todo se puede cambiar después. */
function valoresPorTipo(tipo: string): Partial<Pick<PartidaBorrador, 'servicio' | 'modo'>> {
  if (PRENDAS.includes(tipo)) return { servicio: 'bordado', modo: 'tallas' }
  if (tipo === 'Gorra') return { servicio: 'bordado', modo: 'colores' }
  if (tipo === 'Otro') return {}
  return { servicio: 'laser', modo: 'unica' }
}

/** Las gorras solo llevan color. Lo capturado de otra forma se sigue pudiendo ver y cambiar. */
function modosDe(tipo: string, actual: CantidadesBorrador['modo']): CantidadesBorrador['modo'][] {
  const modos: CantidadesBorrador['modo'][] = tipo === 'Gorra' ? ['colores'] : ['tallas', 'unica']
  return modos.includes(actual) ? modos : [...modos, actual]
}

export function PasoProductos({ b, cambiar, unico = false }: PropsPaso & { unico?: boolean }) {
  function cambiarPartida(id: string, cambios: Partial<PartidaBorrador>) {
    cambiar({
      partidas: b.partidas.map((p) => {
        if (p.id !== id) return p
        const nueva = { ...p, ...cambios }
        // Un diseño de bordado no sirve para láser, ni al revés.
        return nueva.servicio === p.servicio
          ? nueva
          : { ...nueva, estadoArte: null, ubicaciones: p.ubicaciones.map((u) => ({ ...u, disenoId: '' })) }
      }),
    })
  }

  return (
    <>
      {b.partidas.map((p, i) => (
        <EditorPartida
          key={p.id}
          partida={p}
          titulo={unico ? 'Producto' : `Producto ${i + 1}`}
          onCambiar={(cambios) => cambiarPartida(p.id, cambios)}
          onQuitar={b.partidas.length > 1 ? () => cambiar({ partidas: b.partidas.filter((x) => x.id !== p.id) }) : undefined}
        />
      ))}
      {!unico && (
        <Button variant="outline" className="h-12 w-full" onClick={() => cambiar({ partidas: [...b.partidas, partidaNueva()] })}>
          <Plus aria-hidden />
          Agregar otro producto
        </Button>
      )}
    </>
  )
}

function EditorPartida({
  partida: p,
  titulo,
  onCambiar,
  onQuitar,
}: {
  partida: PartidaBorrador
  titulo: string
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
  onQuitar?: () => void
}) {
  const piezas = totalPiezas(p)
  const estadoPiezas = estadoPiezasDe(p)
  const parcial = estadoPiezas === 'recibido_parcial'
  const otro = p.tipo === 'Otro'
  const descripcion = (
    <Campo
      etiqueta="Descripción"
      ayuda={`${llevaMarca(p.tipo) ? 'Modelo' : 'Marca, modelo'}, tela o cualquier detalle que ayude a identificarlo.`}
    >
      {(a) => <Textarea {...a} value={p.descripcion} onChange={(e) => onCambiar({ descripcion: e.target.value })} />}
    </Campo>
  )

  function cambiarTipo(tipo: string) {
    const { servicio = p.servicio, modo = p.modo } = valoresPorTipo(tipo)
    // Cambiar el modo esconde las cantidades ya capturadas: eso lo decide el usuario.
    const conservaModo = piezas > 0 && modo !== p.modo
    onCambiar({ tipo, servicio, modo: conservaModo ? p.modo : modo })
    if (conservaModo) {
      toast.info(
        `Conservamos las cantidades que ya capturaste. Si lo prefieres, cambia a “${ETIQUETA_MODO[modo]}”.`,
        { id: `modo-${p.id}` },
      )
    }
  }

  return (
    <Card className="gap-4 p-4" role="group" aria-label={titulo}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{titulo}</h2>
        {onQuitar && (
          <Button variant="outline" className="h-11 text-destructive" onClick={onQuitar}>
            <Trash2 aria-hidden />
            Quitar producto
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Tipo de producto">
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              value={p.tipo}
              onChange={(e) => cambiarTipo(e.target.value)}
            >
              {TIPOS_PRODUCTO.map((t) => (
                <NativeSelectOption key={t} value={t}>
                  {t}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
        <Campo etiqueta="¿Quién pone la mercancía?">
          {(a) => (
            <NativeSelect
              {...a}
              className="h-11"
              value={p.origen}
              onChange={(e) => onCambiar({ origen: e.target.value as OrigenMercancia, estadoPiezas: null })}
            >
              {Object.entries(ETIQUETA_ORIGEN).map(([valor, texto]) => (
                <NativeSelectOption key={valor} value={valor}>
                  {texto}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Campo>
      </div>

      {llevaMarca(p.tipo) && <SelectorMarca valor={p.marca} onCambiar={(marca) => onCambiar({ marca })} />}
      {/* De “Otro” no se sabe nada: ahí la descripción es lo indispensable. */}
      {otro && descripcion}

      <EditorCantidades tipo={p.tipo} valor={p} onCambiar={(c) => onCambiar({ ...c, nombres: seguirColor(p.nombres, p.filas, c.filas) })} />

      <MasDetalles
        resumen={[ETIQUETA_SERVICIO[p.servicio], ETIQUETA_PIEZAS[estadoPiezas], (p.foto || p.fotoCatalogo) && 'con foto']
          .filter(Boolean)
          .join(' · ')}
        abierto={parcial || (!otro && p.descripcion !== '')}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Servicio">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={p.servicio}
                onChange={(e) => onCambiar({ servicio: e.target.value as Servicio })}
              >
                {Object.entries(ETIQUETA_SERVICIO).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          <Campo etiqueta="Estado de las piezas" ayuda="Se sugiere según el origen; cámbialo si no corresponde.">
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={estadoPiezas}
                onChange={(e) => onCambiar({ estadoPiezas: e.target.value as EstadoPiezas })}
              >
                {Object.entries(ETIQUETA_PIEZAS).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
          {parcial && (
            <Campo
              etiqueta="¿Qué falta por llegar? (opcional)"
              ayuda="Captura el pedido completo. Si la prenda que falta lleva nombre, márcala en la lista de nombres del siguiente paso."
            >
              {(a) => (
                <Textarea
                  {...a}
                  placeholder="Ej. 1 playera talla S"
                  value={p.faltante}
                  onChange={(e) => onCambiar({ faltante: e.target.value })}
                />
              )}
            </Campo>
          )}
        </div>
        {!otro && descripcion}
        <FotoProducto valor={p} tipo={p.tipo} onCambiar={onCambiar} />
      </MasDetalles>
    </Card>
  )
}

/** Por tallas y colores, solo por color, o cantidad única. */
export function EditorCantidades({
  tipo,
  valor: p,
  onCambiar,
}: {
  tipo: string
  valor: CantidadesBorrador
  onCambiar: (cambios: Partial<CantidadesBorrador>) => void
}) {
  const modos = modosDe(tipo, p.modo)
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-medium">Cantidades</legend>
      {modos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {modos.map((modo) => (
            <Button
              type="button"
              key={modo}
              variant={p.modo === modo ? 'default' : 'outline'}
              aria-pressed={p.modo === modo}
              className="h-11"
              onClick={() => onCambiar({ modo })}
            >
              {ETIQUETA_MODO[modo]}
            </Button>
          ))}
        </div>
      )}
      {p.modo === 'unica' ? (
        <Campo etiqueta="Número de piezas">
          {(a) => (
            <CampoNumero
              {...a}
              entero
              className="sm:max-w-48"
              value={p.cantidadUnica}
              onValor={(cantidadUnica) => onCambiar({ cantidadUnica })}
            />
          )}
        </Campo>
      ) : (
        <RenglonesColor filas={p.filas} conTallas={p.modo === 'tallas'} onCambiar={(filas) => onCambiar({ filas })} />
      )}
      <p className="font-medium" aria-live="polite">
        Total: {plural(totalPiezas(p), 'pieza')}
      </p>
    </fieldset>
  )
}

function RenglonesColor({
  filas,
  conTallas,
  onCambiar,
}: {
  filas: FilaColor[]
  conTallas: boolean
  onCambiar: (filas: FilaColor[]) => void
}) {
  function cambiarFila(id: string, cambios: Partial<FilaColor>) {
    onCambiar(filas.map((f) => (f.id === id ? { ...f, ...cambios } : f)))
  }
  return (
    <div className="space-y-3">
      {filas.map((f, i) => (
        <div key={f.id} role="group" aria-label={`Color ${i + 1}`} className="space-y-3 rounded-md border p-3">
          <div className="flex items-start gap-2">
            <SelectorColor valor={f.color} numero={i + 1} onCambiar={(color) => cambiarFila(f.id, { color })} />
            {filas.length > 1 && (
              <Button
                type="button"
                variant="outline"
                className="size-11 text-destructive"
                aria-label={`Quitar color ${f.color || i + 1}`}
                onClick={() => onCambiar(filas.filter((x) => x.id !== f.id))}
              >
                <Trash2 aria-hidden />
              </Button>
            )}
          </div>
          {conTallas ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {TALLAS.map((t) => (
                <label key={t} className="space-y-1 text-center text-sm font-medium">
                  {t}
                  <CampoNumero
                    entero
                    placeholder="0"
                    className="text-center"
                    value={f.tallas[t]}
                    onValor={(valor) => cambiarFila(f.id, { tallas: { ...f.tallas, [t]: valor } })}
                  />
                </label>
              ))}
            </div>
          ) : (
            <label className="flex items-center gap-3 text-sm font-medium">
              Piezas
              <CampoNumero
                entero
                placeholder="0"
                className="w-32"
                value={f.piezas}
                onValor={(piezas) => cambiarFila(f.id, { piezas })}
              />
            </label>
          )}
        </div>
      ))}
      <Button type="button" variant="outline" className="h-11" onClick={() => onCambiar([...filas, filaNueva()])}>
        <Plus aria-hidden />
        Agregar color
      </Button>
    </div>
  )
}
