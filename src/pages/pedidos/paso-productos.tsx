import { Copy, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { CamposOpcionales } from '@/components/campos-opcionales'
import { Riel } from '@/components/riel'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { ZonaError } from '@/components/zona-error'
import { usePerfil } from '@/contexts/auth-context'
import { useCatalogoFotos } from '@/hooks/use-catalogo-fotos'
import {
  coloresDeModelo,
  datosDeModelo,
  fotoDeCatalogo,
  fotosDeModelo,
  modelosDeCatalogo,
  prendaDe,
  type ModeloCatalogo,
} from '@/lib/catalogo'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  CAMPO,
  duplicarPartida,
  filaNueva,
  marcaDe,
  nombresConCantidades,
  partidaNueva,
  TIPOS_PRODUCTO,
  totalPiezas,
  type CantidadesBorrador,
  type FilaColor,
  type PartidaBorrador,
} from '@/lib/pedidos'
import { TALLAS } from '@/lib/tallas'
import { plural } from '@/lib/texto'
import { FotoProducto } from '@/pages/pedidos/foto-producto'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import { PreguntaPiezas } from '@/pages/pedidos/pregunta-piezas'
import { SelectorColor } from '@/pages/pedidos/selector-color'
import { SelectorModelo } from '@/pages/pedidos/selector-modelo'
import { SelectorRevision } from '@/pages/pedidos/selector-revision'
import { UbicacionesProducto } from '@/pages/pedidos/ubicaciones-producto'
import type { FotoCatalogo, Servicio } from '@/types/database'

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
  const [copia, setCopia] = useState<string | null>(null)

  function cambiarPartida(id: string, cambios: Partial<PartidaBorrador>) {
    cambiar({
      partidas: b.partidas.map((p) => {
        if (p.id !== id) return p
        const nueva = { ...p, ...cambios }
        // Un diseño de bordado no sirve para láser, ni al revés.
        return nueva.servicio === p.servicio
          ? nueva
          : { ...nueva, ubicaciones: p.ubicaciones.map((u) => ({ ...u, disenoId: '' })) }
      }),
    })
  }

  function duplicar(i: number) {
    const nueva = duplicarPartida(b.partidas[i])
    setCopia(nueva.id)
    cambiar({ partidas: [...b.partidas.slice(0, i + 1), nueva, ...b.partidas.slice(i + 1)] })
    toast.success('Copia lista: cambia el modelo o los colores')
  }

  return (
    <>
      {b.partidas.map((p, i) => (
        <EditorPartida
          key={p.id}
          partida={p}
          titulo={unico ? 'Producto' : `Producto ${i + 1}`}
          onCambiar={(cambios) => cambiarPartida(p.id, cambios)}
          recienCopiado={p.id === copia}
          onDuplicar={unico ? undefined : () => duplicar(i)}
          onQuitar={b.partidas.length > 1 ? () => cambiar({ partidas: b.partidas.filter((x) => x.id !== p.id) }) : undefined}
        >
          <UbicacionesProducto b={b} partida={p} onCambiar={(cambios) => cambiarPartida(p.id, cambios)} />
        </EditorPartida>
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
  recienCopiado,
  onDuplicar,
  onQuitar,
  children,
}: {
  partida: PartidaBorrador
  titulo: string
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
  /** Al aparecer, la pantalla va a él. */
  recienCopiado: boolean
  onDuplicar?: () => void
  onQuitar?: () => void
  /** Sus ubicaciones. */
  children: ReactNode
}) {
  const { rol } = usePerfil()
  const fotos = useCatalogoFotos().data ?? []
  const piezas = totalPiezas(p)
  const inicio = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!recienCopiado) return
    inicio.current?.scrollIntoView({ block: 'start' })
    inicio.current?.focus({ preventScroll: true })
  }, [recienCopiado])
  const otro = p.tipo === 'Otro'
  const descripcion = (
    <Campo
      etiqueta="Descripción"
      ayuda={otro ? '¿Qué producto es?' : 'Tela o cualquier detalle que ayude a identificarlo.'}
    >
      {(a) => <Textarea {...a} value={p.descripcion} onChange={(e) => onCambiar({ descripcion: e.target.value })} />}
    </Campo>
  )

  /** Con otra marca o modelo, la foto del catálogo es la que les toca. La que se tomó aquí se queda. */
  function cambiarModelo(cambios: Partial<Pick<PartidaBorrador, 'tipo' | 'marca' | 'modelo' | 'servicio' | 'modo'>>, elegido?: ModeloCatalogo) {
    const nueva = { ...p, ...cambios }
    // Un modelo de la lista es de su marca: con otra ya no aplica. El escrito a mano se conserva.
    const deLista = modelosDeCatalogo(fotos, p.tipo, p.marca).includes(p.modelo)
    if (cambios.modelo === undefined && deLista && !modelosDeCatalogo(fotos, nueva.tipo, nueva.marca).includes(p.modelo)) nueva.modelo = ''
    // Una elegida a mano, sin marca ni modelo en el catálogo, sigue sirviendo mientras no haya otra mejor.
    const deAntes = fotosDeModelo(fotos, prendaDe(p)).some((f) => f.foto_path === p.fotoCatalogo)
    const aMano = nueva.tipo === p.tipo && !deAntes ? p.fotoCatalogo : null
    const suya = elegido && !elegido.modelo ? elegido.portada.foto_path : fotoDeCatalogo(fotos, prendaDe(nueva), nueva)
    onCambiar({ ...cambios, modelo: nueva.modelo, ...(!p.foto && { fotoCatalogo: suya ?? aMano }) })
  }

  /** La foto sigue al primer color, si el modelo tiene la de ese color. */
  function cambiarCantidades(c: Partial<CantidadesBorrador>) {
    const antes = fotoDeCatalogo(fotos, prendaDe(p), p)
    const suya = fotoDeCatalogo(fotos, prendaDe(p), { ...p, ...c })
    onCambiar({ ...c, nombres: nombresConCantidades(p, c), ...(!p.foto && suya !== antes && { fotoCatalogo: suya }) })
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
        <h2 ref={inicio} tabIndex={-1} className="scroll-mt-[calc(var(--alto-avisos)+2rem)] font-semibold outline-none">
          {titulo}
        </h2>
        <div className="flex gap-2 empty:hidden">
          {onDuplicar && (
            <Button variant="outline" className="h-11" aria-label={`Duplicar ${titulo}`} onClick={onDuplicar}>
              <Copy aria-hidden />
              Duplicar
            </Button>
          )}
          {onQuitar && (
            <Button variant="ghost" className="h-11 text-destructive" aria-label={`Quitar ${titulo}`} onClick={onQuitar}>
              <Trash2 aria-hidden />
              Quitar
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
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
          <SelectorModelo tipo={p.tipo} marca={p.marca} modelo={p.modelo} campoMarca={CAMPO.marca(p.id)} onCambiar={cambiarModelo} />
        </div>
        <div className="min-w-0">
          <FotoProducto partida={p} onCambiar={onCambiar} onElegirModelo={(m) => cambiarModelo(datosDeModelo(m), m)} />
        </div>
      </div>
      {/* De “Otro” no se sabe nada: ahí la descripción es lo indispensable. */}
      {otro && <ZonaError campo={CAMPO.descripcion(p.id)}>{descripcion}</ZonaError>}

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
      </div>

      <ZonaError campo={CAMPO.cantidades(p.id)}>
        <EditorCantidades tipo={p.tipo} marca={p.marca} modelo={p.modelo} valor={p} onCambiar={cambiarCantidades} />
      </ZonaError>

      <PreguntaPiezas partida={p} onCambiar={onCambiar} />
      {rol === 'admin' && <SelectorRevision valor={p.revision} onCambiar={(revision) => onCambiar({ revision })} />}
      {!otro && (
        <CamposOpcionales
          etiqueta="Agregar al producto"
          opciones={[{ clave: 'descripcion', texto: 'Descripción', lleno: p.descripcion !== '', campo: descripcion }]}
        />
      )}
      {children}
    </Card>
  )
}

/** Por tallas y colores, solo por color, o cantidad única. */
export function EditorCantidades({
  tipo,
  marca,
  modelo,
  valor: p,
  onCambiar,
}: {
  tipo: string
  /** Con el modelo, dicen qué colores existen de verdad. */
  marca: string | null
  modelo: string
  valor: CantidadesBorrador
  onCambiar: (cambios: Partial<CantidadesBorrador>) => void
}) {
  const modos = modosDe(tipo, p.modo)
  const reales = coloresDeModelo(useCatalogoFotos().data ?? [], { tipo, ...marcaDe({ tipo, marca, modelo }) })
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-medium">Cantidades</legend>
      {modos.length > 1 && (
        <Riel
          etiqueta="Cómo se cuentan"
          className="sm:max-w-md"
          opciones={modos.map((modo) => ({ valor: modo, texto: ETIQUETA_MODO[modo] }))}
          elegida={p.modo}
          onElegir={(modo) => onCambiar({ modo })}
        />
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
        <RenglonesColor filas={p.filas} reales={reales} conTallas={p.modo === 'tallas'} onCambiar={(filas) => onCambiar({ filas })} />
      )}
      <p className="font-medium" aria-live="polite">
        Total: {plural(totalPiezas(p), 'pieza')}
      </p>
    </fieldset>
  )
}

function RenglonesColor({
  filas,
  reales,
  conTallas,
  onCambiar,
}: {
  filas: FilaColor[]
  /** Los colores del modelo en el catálogo. */
  reales: FotoCatalogo[]
  conTallas: boolean
  onCambiar: (filas: FilaColor[]) => void
}) {
  function cambiarFila(id: string, cambios: Partial<FilaColor>) {
    onCambiar(filas.map((f) => (f.id === id ? { ...f, ...cambios } : f)))
  }
  return (
    <div className="space-y-3">
      {filas.map((f, i) => (
        <ZonaError key={f.id} campo={CAMPO.color(f.id)}>
          <div role="group" aria-label={`Color ${i + 1}`} className="space-y-3 rounded-lg bg-fondo p-3">
            <div className="flex items-start gap-2">
              <SelectorColor valor={f.color} numero={i + 1} reales={reales} onCambiar={(color) => cambiarFila(f.id, { color })} />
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
        </ZonaError>
      ))}
      <Button type="button" variant="outline" className="h-11" onClick={() => onCambiar([...filas, filaNueva()])}>
        <Plus aria-hidden />
        Agregar color
      </Button>
    </div>
  )
}
