import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoNumero } from '@/components/campo-numero'
import { Casilla } from '@/components/casilla'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { ETIQUETA_ORIGEN, ETIQUETA_PIEZAS, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  aNumero,
  estadoPiezasDe,
  filaNueva,
  matrizDe,
  partidaNueva,
  puedeCobrar,
  subtotalPartida,
  TALLAS,
  TIPOS_PRODUCTO,
  totalPiezas,
  type CantidadesBorrador,
  type FilaColor,
  type PartidaBorrador,
} from '@/lib/pedidos'
import { filaNombre, gruposDe } from '@/lib/nombres'
import { enMayusculas, pesos, plural } from '@/lib/texto'
import { EditorNombres } from '@/pages/pedidos/editor-nombres'
import { FotoProducto } from '@/pages/pedidos/foto-producto'
import type { PropsPaso } from '@/pages/pedidos/nuevo'
import type { EstadoPiezas, OrigenMercancia, Servicio } from '@/types/database'

const ETIQUETA_MODO: Record<PartidaBorrador['modo'], string> = {
  tallas: 'Por tallas y colores',
  unica: 'Cantidad única',
}

const PRENDAS = ['Camisa', 'Playera', 'Playera polo', 'Chamarra', 'Chaleco']

/** Lo más común de cada producto; todo se puede cambiar después. */
function valoresPorTipo(tipo: string): Partial<Pick<PartidaBorrador, 'servicio' | 'modo'>> {
  if (PRENDAS.includes(tipo)) return { servicio: 'bordado', modo: 'tallas' }
  if (tipo === 'Gorra') return { servicio: 'bordado', modo: 'unica' }
  if (tipo === 'Otro') return {}
  return { servicio: 'laser', modo: 'unica' }
}

export function PasoProductos({ b, cambiar }: PropsPaso) {
  const cobra = puedeCobrar(usePerfil().rol)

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
      {!cobra && (
        <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          Los precios y abonos de este pedido los captura Tienda o un Administrador.
        </p>
      )}
      {b.partidas.map((p, i) => (
        <EditorPartida
          key={p.id}
          partida={p}
          numero={i + 1}
          cobra={cobra}
          onCambiar={(cambios) => cambiarPartida(p.id, cambios)}
          onQuitar={b.partidas.length > 1 ? () => cambiar({ partidas: b.partidas.filter((x) => x.id !== p.id) }) : undefined}
        />
      ))}
      <Button variant="outline" className="h-12 w-full" onClick={() => cambiar({ partidas: [...b.partidas, partidaNueva()] })}>
        <Plus aria-hidden />
        Agregar otro producto
      </Button>
    </>
  )
}

function EditorPartida({
  partida: p,
  numero,
  cobra,
  onCambiar,
  onQuitar,
}: {
  partida: PartidaBorrador
  numero: number
  cobra: boolean
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
  onQuitar?: () => void
}) {
  const piezas = totalPiezas(p)
  const estadoPiezas = estadoPiezasDe(p)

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

  /** Si corrigen un color, los nombres que ya lo tenían lo siguen. */
  function cambiarCantidades(cambios: Partial<CantidadesBorrador>) {
    const corregido = cambios.filas
      ?.map((f) => ({ antes: p.filas.find((x) => x.id === f.id)?.color ?? f.color, ahora: f.color }))
      .find((c) => c.antes !== c.ahora)
    onCambiar(
      corregido
        ? {
            ...cambios,
            nombres: p.nombres.map((n) =>
              n.talla && enMayusculas(n.color) === enMayusculas(corregido.antes) ? { ...n, color: enMayusculas(corregido.ahora) } : n,
            ),
          }
        : cambios,
    )
  }

  return (
    <Card className="gap-4 p-4" role="group" aria-label={`Producto ${numero}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Producto {numero}</h2>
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

      <Campo etiqueta="Descripción" ayuda="Marca, modelo, tela o cualquier detalle que ayude a identificarlo.">
        {(a) => <Textarea {...a} value={p.descripcion} onChange={(e) => onCambiar({ descripcion: e.target.value })} />}
      </Campo>

      <FotoProducto valor={p} tipo={p.tipo} onCambiar={onCambiar} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Origen de la mercancía">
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
        {estadoPiezas === 'recibido_parcial' && (
          <Campo etiqueta="Piezas recibidas">
            {(a) => (
              <CampoNumero {...a} entero value={p.piezasRecibidas} onValor={(piezasRecibidas) => onCambiar({ piezasRecibidas })} />
            )}
          </Campo>
        )}
      </div>

      <EditorCantidades valor={p} onCambiar={cambiarCantidades} />

      <div className="space-y-3">
        <Casilla
          etiqueta="Algunas prendas llevan nombre"
          marcada={p.conNombres}
          onCambiar={(conNombres) => onCambiar({ conNombres, nombres: p.nombres.length > 0 ? p.nombres : [filaNombre()] })}
        />
        {p.conNombres && (
          <EditorNombres
            filas={p.nombres}
            grupos={gruposDe(matrizDe(p))}
            piezas={piezas}
            pegado={p.nombresPegados}
            onCambiar={({ filas = p.nombres, pegado = p.nombresPegados }) => onCambiar({ nombres: filas, nombresPegados: pegado })}
          />
        )}
      </div>

      {cobra && (
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-48">
            <Campo etiqueta="Precio unitario ($)">
              {(a) => <CampoNumero {...a} value={p.precio} onValor={(precio) => onCambiar({ precio })} />}
            </Campo>
          </div>
          <p className="pb-2.5 text-sm">
            Importe: <span className="font-medium">{pesos(subtotalPartida(aNumero(p.precio), piezas))}</span>
          </p>
        </div>
      )}
    </Card>
  )
}

/** Por tallas y colores, o cantidad única. */
export function EditorCantidades({
  valor: p,
  onCambiar,
}: {
  valor: CantidadesBorrador
  onCambiar: (cambios: Partial<CantidadesBorrador>) => void
}) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-medium">Cantidades</legend>
      <div className="flex flex-wrap gap-2">
        {(['tallas', 'unica'] as const).map((modo) => (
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
        <CuadriculaTallas filas={p.filas} onCambiar={(filas) => onCambiar({ filas })} />
      )}
      <p className="font-medium" aria-live="polite">
        Total: {plural(totalPiezas(p), 'pieza')}
      </p>
    </fieldset>
  )
}

function CuadriculaTallas({ filas, onCambiar }: { filas: FilaColor[]; onCambiar: (filas: FilaColor[]) => void }) {
  function cambiarFila(id: string, cambios: Partial<FilaColor>) {
    onCambiar(filas.map((f) => (f.id === id ? { ...f, ...cambios } : f)))
  }
  return (
    <div className="space-y-3">
      {filas.map((f, i) => (
        <div key={f.id} role="group" aria-label={`Color ${i + 1}`} className="space-y-3 rounded-md border p-3">
          <div className="flex items-center gap-2">
            <Input
              aria-label="Color"
              placeholder="Color (ej. Azul marino)"
              autoComplete="off"
              className="h-11 uppercase placeholder:normal-case"
              value={f.color}
              onChange={(e) => cambiarFila(f.id, { color: e.target.value })}
            />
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
        </div>
      ))}
      <Button type="button" variant="outline" className="h-11" onClick={() => onCambiar([...filas, filaNueva()])}>
        <Plus aria-hidden />
        Agregar color
      </Button>
    </div>
  )
}
