import { Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import { useDisenos } from '@/hooks/use-disenos'
import { fotoDeCatalogo, modelosDeCatalogo } from '@/lib/catalogo'
import { ETIQUETA_ORIGEN, ETIQUETA_PIEZAS, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  conDisenoDelPedido,
  estadoPiezasDe,
  filaNueva,
  llevaMarca,
  marcaDe,
  nombresConCantidades,
  partidaDelPedido,
  TIPOS_PRODUCTO,
  totalPiezas,
  type Borrador,
  type CantidadesBorrador,
  type DisenoPedido,
  type FilaColor,
  type PartidaBorrador,
} from '@/lib/pedidos'
import { TALLAS } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import { FotoProducto } from '@/pages/pedidos/foto-producto'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { SelectorColor } from '@/pages/pedidos/selector-color'
import { SelectorMarca } from '@/pages/pedidos/selector-marca'
import { SelectorModelo } from '@/pages/pedidos/selector-modelo'
import { SelectorRevision } from '@/pages/pedidos/selector-revision'
import { UbicacionesProducto } from '@/pages/pedidos/ubicaciones-producto'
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
  const disenos = useDisenos().data ?? []
  function cambiarPartida(id: string, cambios: Partial<PartidaBorrador>, delPedido: Partial<Borrador> = {}) {
    cambiar({
      ...delPedido,
      partidas: b.partidas.map((p) => {
        if (p.id !== id) return p
        const nueva = { ...p, ...cambios }
        // Un diseño de bordado no sirve para láser, ni al revés.
        return nueva.servicio === p.servicio
          ? nueva
          : { ...nueva, ubicaciones: p.ubicaciones.map((u) => conDisenoDelPedido({ ...u, disenoId: '' }, nueva.servicio, b)) }
      }),
    })
  }
  function ponerDiseno(p: PartidaBorrador, ubicacionId: string, diseno: DisenoPedido) {
    cambiarPartida(
      p.id,
      { ubicaciones: p.ubicaciones.map((u) => (u.id === ubicacionId ? { ...u, disenoId: diseno.id, porEnviar: false } : u)) },
      b.disenos.some((d) => d.id === diseno.id) ? {} : { disenos: [...b.disenos, diseno], sinDiseno: null },
    )
  }
  const sinColocar = b.disenos.flatMap(({ id }) =>
    b.partidas.some((p) => p.ubicaciones.some((u) => u.disenoId === id)) ? [] : (disenos.find((d) => d.id === id)?.nombre_diseno ?? []),
  )

  return (
    <>
      {b.partidas.map((p, i) => (
        <EditorPartida
          key={p.id}
          partida={p}
          titulo={unico ? 'Producto' : `Producto ${i + 1}`}
          onCambiar={(cambios) => cambiarPartida(p.id, cambios)}
          onQuitar={b.partidas.length > 1 ? () => cambiar({ partidas: b.partidas.filter((x) => x.id !== p.id) }) : undefined}
        >
          <UbicacionesProducto
            b={b}
            partida={p}
            onCambiar={(cambios) => cambiarPartida(p.id, cambios)}
            onDiseno={(ubicacionId, diseno) => ponerDiseno(p, ubicacionId, diseno)}
          />
        </EditorPartida>
      ))}
      {!unico && sinColocar.length > 0 && (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm break-words text-amber-900">
          Todavía sin colocar: <span className="font-medium">{sinColocar.join(', ')}</span>. Ponlo en una ubicación o agrega el producto que lo lleva.
        </p>
      )}
      {!unico && (
        <Button variant="outline" className="h-12 w-full" onClick={() => cambiar({ partidas: [...b.partidas, partidaDelPedido(b)] })}>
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
  children,
}: {
  partida: PartidaBorrador
  titulo: string
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
  onQuitar?: () => void
  /** Sus ubicaciones. */
  children: ReactNode
}) {
  const { rol } = usePerfil()
  const fotos = useCatalogoFotos().data ?? []
  const piezas = totalPiezas(p)
  const estadoPiezas = estadoPiezasDe(p)
  const parcial = estadoPiezas === 'recibido_parcial'
  const otro = p.tipo === 'Otro'
  const descripcion = (
    <Campo
      etiqueta={otro ? 'Descripción' : 'Descripción (opcional)'}
      ayuda={otro ? '¿Qué producto es?' : 'Tela o cualquier detalle que ayude a identificarlo.'}
    >
      {(a) => <Textarea {...a} value={p.descripcion} onChange={(e) => onCambiar({ descripcion: e.target.value })} />}
    </Campo>
  )

  /** Con otra marca o modelo, la foto del catálogo es la que les toca. La que se tomó aquí se queda. */
  function cambiarModelo(cambios: Partial<Pick<PartidaBorrador, 'tipo' | 'marca' | 'modelo' | 'servicio' | 'modo'>>) {
    const nueva = { ...p, ...cambios }
    // Un modelo de la lista es de su marca: con otra ya no aplica. El escrito a mano se conserva.
    const deLista = modelosDeCatalogo(fotos, p.tipo, p.marca).includes(p.modelo)
    if (cambios.modelo === undefined && deLista && !modelosDeCatalogo(fotos, nueva.tipo, nueva.marca).includes(p.modelo)) nueva.modelo = ''
    const suya = (x: PartidaBorrador) => fotoDeCatalogo(fotos, { tipo: x.tipo, ...marcaDe(x) })
    // Una elegida a mano, sin marca ni modelo en el catálogo, sigue sirviendo mientras no haya otra mejor.
    const aMano = nueva.tipo === p.tipo && p.fotoCatalogo !== suya(p) ? p.fotoCatalogo : null
    onCambiar({ ...cambios, modelo: nueva.modelo, ...(!p.foto && { fotoCatalogo: suya(nueva) ?? aMano }) })
  }

  function cambiarTipo(tipo: string) {
    const { servicio = p.servicio, modo = p.modo } = valoresPorTipo(tipo)
    // Cambiar el modo esconde las cantidades ya capturadas: eso lo decide el usuario.
    const conservaModo = piezas > 0 && modo !== p.modo
    cambiarModelo({ tipo, servicio, modo: conservaModo ? p.modo : modo })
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
          <Button variant="destructive" className="h-11" onClick={onQuitar}>
            <Trash2 aria-hidden />
            Quitar producto
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 sm:order-last">
          <FotoProducto partida={p} onCambiar={onCambiar} />
        </div>
        <div className="min-w-0 space-y-4">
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
          {llevaMarca(p.tipo) && <SelectorMarca valor={p.marca} onCambiar={(marca) => cambiarModelo({ marca })} />}
          <SelectorModelo tipo={p.tipo} marca={p.marca} valor={p.modelo} onCambiar={(modelo) => cambiarModelo({ modelo })} />
        </div>
      </div>
      {/* De “Otro” no se sabe nada: ahí la descripción es lo indispensable. */}
      {otro && descripcion}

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

      <EditorCantidades tipo={p.tipo} valor={p} onCambiar={(c) => onCambiar({ ...c, nombres: nombresConCantidades(p, c) })} />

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
          ayuda="Captura el pedido completo. Si la prenda que falta lleva nombre, márcala en la lista de nombres de más abajo."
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
      {rol === 'admin' && <SelectorRevision valor={p.revision} onCambiar={(revision) => onCambiar({ revision })} />}
      {!otro && descripcion}
      {children}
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
              variant="outline"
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
                variant="ghost"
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
