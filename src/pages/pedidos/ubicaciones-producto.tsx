import { Check, Clock, ImagePlus, Images, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Campo } from '@/components/campo'
import { DibujoTocable, NumeroUbicacion, tieneDiagrama, tieneVista, VistaUbicacion } from '@/components/diagrama-producto'
import { DisenosParaPedido, sirveParaPedido } from '@/components/disenos-para-pedido'
import { imagenDe } from '@/components/galeria-disenos'
import { InsigniaFaltaDiseno, type FaltaDiseno } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ZonaError } from '@/components/zona-error'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import {
  CAMPO,
  cambiarTipoUbicacion,
  disenosUsados,
  estadoPiezasDe,
  textoVigente,
  ubicacionesSugeridas,
  ubicacionNombres,
  ubicacionNueva,
  versionVigente,
  type Borrador,
  type PartidaBorrador,
  type UbicacionBorrador,
} from '@/lib/pedidos'
import { faseArchivo } from '@/lib/ponchado'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import {
  BotonAgregarUbicacion,
  ColoresUbicacion,
  ListaUbicaciones,
  MedidasUbicacion,
  SelectorTipoUbicacion,
} from '@/pages/pedidos/campos-ubicacion'
import { SeccionNombres } from '@/pages/pedidos/seccion-nombres'

/** Qué lleva el producto y dónde. Cada ubicación pide lo suyo: primero el diseño, luego el lugar. */
export function UbicacionesProducto({
  b,
  partida: p,
  onCambiar,
}: {
  b: Borrador
  partida: PartidaBorrador
  onCambiar: (cambios: Partial<PartidaBorrador>) => void
}) {
  const disenos = useDisenos()

  if (!disenos.data) {
    return disenos.isError ? (
      <ListaError error={disenos.error} reintentar={() => void disenos.refetch()} />
    ) : (
      <ListaCargando />
    )
  }

  const usados = disenosUsados(b)
  const opciones = disenos.data.filter((d) => sirveParaPedido(d, b.cliente?.id) && d.tipo_servicio === p.servicio)

  return (
    <section aria-label="Ubicaciones" className="space-y-4 border-t pt-4">
      <div>
        <h3 className="font-semibold">Qué lleva y dónde</h3>
        <p className="text-sm text-muted-foreground">Un diseño por ubicación. Si lleva otro, agrega otra ubicación.</p>
      </div>

      {p.ubicaciones.map((u, j) => (
        <EditorUbicacion
          key={u.id}
          ubicacion={u}
          numero={j + 1}
          partida={p}
          disenos={opciones}
          usados={opciones.filter((d) => usados.includes(d.id))}
          clienteId={b.cliente?.id}
          onCambiar={(cambios) => onCambiar({ ubicaciones: p.ubicaciones.map((x) => (x.id === u.id ? { ...x, ...cambios } : x)) })}
          onPartida={onCambiar}
          onQuitar={
            p.ubicaciones.length > 1 ? () => onCambiar({ ubicaciones: p.ubicaciones.filter((x) => x.id !== u.id) }) : undefined
          }
        />
      ))}

      <BotonAgregarUbicacion onAgregar={() => onCambiar({ ubicaciones: [...p.ubicaciones, ubicacionNueva()] })} />

      <EstadoDiseno partida={p} disenos={disenos.data} />
    </section>
  )
}

/** No se elige: sale de los diseños. Que falte uno no detiene el pedido. */
function EstadoDiseno({ partida: p, disenos }: { partida: PartidaBorrador; disenos: DisenoConDetalle[] }) {
  const conDiseno = p.ubicaciones.filter((u) => u.tipo === 'diseno')
  if (conDiseno.length === 0) return null
  const faltas = [
    ...new Set(
      conDiseno.map((u): FaltaDiseno => {
        if (!u.disenoId) return u.porEnviar ? 'logo' : 'elegir'
        const fase = faseArchivo(versionVigente(disenos, u.disenoId))
        return fase === 'listo' ? 'nada' : fase === 'sin_archivo' ? 'archivo' : 'prueba'
      }),
    ),
  ]
  const pendientes = faltas.filter((f) => f !== 'nada')
  return (
    <div role="status" aria-label="Estado del diseño" className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {(pendientes.length > 0 ? pendientes : faltas).map((f) => (
          <InsigniaFaltaDiseno key={f} falta={f} servicio={p.servicio} />
        ))}
      </div>
      {pendientes.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Puedes seguir.{' '}
          {pendientes.every((f) => f === 'archivo' || f === 'prueba')
            ? 'Cuando su archivo esté listo en la bóveda, el pedido se actualiza solo.'
            : 'El diseño se puede agregar después desde el pedido.'}
        </p>
      )}
    </div>
  )
}

function EditorUbicacion({
  ubicacion: u,
  numero,
  partida,
  disenos,
  usados,
  clienteId,
  onCambiar,
  onPartida,
  onQuitar,
}: {
  ubicacion: UbicacionBorrador
  numero: number
  partida: PartidaBorrador
  /** Los de la bóveda que sirven aquí. */
  disenos: DisenoConDetalle[]
  /** De esos, los que ya lleva el pedido. */
  usados: DisenoConDetalle[]
  clienteId: string | undefined
  onCambiar: (cambios: Partial<UbicacionBorrador>) => void
  onPartida: (cambios: Partial<PartidaBorrador>) => void
  onQuitar?: () => void
}) {
  return (
    <div role="group" aria-label={`Ubicación ${numero}`} className="space-y-4 rounded-lg bg-fondo p-3">
      <div className="flex min-h-11 items-center gap-2">
        <span aria-hidden>
          <NumeroUbicacion numero={numero} tipo={u.tipo} className="block" />
        </span>
        <h4 className="min-w-0 flex-1 font-medium break-words">
          Ubicación {numero}
          {u.ubicacion.trim() && `: ${u.ubicacion.trim()}`}
        </h4>
        {onQuitar && (
          <Button variant="ghost" className="size-11 text-destructive" aria-label={`Quitar ubicación ${numero}`} onClick={onQuitar}>
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>

      <SelectorTipoUbicacion
        valor={u.tipo}
        producto={partida.tipo}
        hayNombres={!!ubicacionNombres(partida.ubicaciones)}
        onCambiar={(tipo) => onPartida(cambiarTipoUbicacion(partida, u.id, tipo))}
      />
      {u.tipo === 'diseno' && (
        <DisenoUbicacion ubicacion={u} numero={numero} partida={partida} disenos={disenos} usados={usados} clienteId={clienteId} onCambiar={onCambiar} />
      )}
      <LugarUbicacion ubicacion={u} numero={numero} partida={partida} onCambiar={onCambiar} />

      <ColoresUbicacion ubicacion={u} numero={numero} cantidades={partida} onCambiar={onCambiar} />
      <MedidasUbicacion ubicacion={u} onCambiar={onCambiar} />
      {u.tipo === 'nombres' && (
        <ZonaError campo={CAMPO.nombres(partida.id)}>
          <SeccionNombres
            valor={partida}
            tipo={partida.tipo}
            servicio={partida.servicio}
            ubicacion={u.ubicacion}
            parcial={estadoPiezasDe(partida) === 'recibido_parcial'}
            onCambiar={onPartida}
          />
        </ZonaError>
      )}
    </div>
  )
}

/** El diseño de esta ubicación, y solo de esta. */
function DisenoUbicacion({
  ubicacion: u,
  numero,
  partida,
  disenos,
  usados,
  clienteId,
  onCambiar,
}: Omit<Parameters<typeof EditorUbicacion>[0], 'onPartida' | 'onQuitar'>) {
  const [eligiendo, setEligiendo] = useState(false)
  const [creando, setCreando] = useState(false)
  const diseno = disenos.find((d) => d.id === u.disenoId)

  function elegir(disenoId: string) {
    onCambiar({ disenoId, porEnviar: false })
    setEligiendo(false)
  }

  return (
    <div role="group" aria-label={`Diseño de la ubicación ${numero}`} className="space-y-3">
      <p className="text-sm font-medium">¿Qué diseño va aquí?</p>
      {u.disenoId ? (
        <div className="flex items-center gap-3">
          <Miniatura
            ruta={diseno ? imagenDe(diseno) : null}
            alt={diseno ? `Vista de ${diseno.nombre_diseno}` : ''}
            className="size-24 shrink-0"
          />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-medium break-words">{diseno?.nombre_diseno ?? 'Cargando diseño…'}</p>
            {diseno && diseno.cliente_id !== clienteId && <p>Diseño del taller</p>}
            {diseno && <p className="text-muted-foreground">{textoVigente(versionVigente([diseno], diseno.id))}</p>}
          </div>
        </div>
      ) : (
        usados.length > 0 && (
          <div role="group" aria-label="Ya usados en este pedido" className="space-y-2">
            <p className="text-sm text-muted-foreground">Ya usados en este pedido:</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {usados.map((d) => (
                <Button
                  key={d.id}
                  variant="outline"
                  className="h-auto min-h-14 justify-start gap-3 p-1.5 text-left whitespace-normal"
                  onClick={() => elegir(d.id)}
                >
                  <Miniatura ruta={imagenDe(d)} alt="" className="size-11 shrink-0" />
                  <span className="min-w-0 flex-1 break-words">{d.nombre_diseno}</span>
                </Button>
              ))}
            </div>
          </div>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" aria-expanded={eligiendo} onClick={() => setEligiendo(!eligiendo)}>
          <Images aria-hidden />
          {eligiendo ? 'Cerrar bóveda' : u.disenoId ? 'Cambiar diseño' : 'Elegir de la bóveda'}
        </Button>
        {(!u.disenoId || eligiendo) && (
          <Button variant="outline" className="h-11" onClick={() => setCreando(true)}>
            <ImagePlus aria-hidden />
            Nuevo diseño
          </Button>
        )}
        {u.disenoId ? (
          <Button variant="outline" className="h-11" onClick={() => onCambiar({ disenoId: '' })}>
            <X aria-hidden />
            Quitar
          </Button>
        ) : (
          <Button
            variant="outline"
            aria-pressed={u.porEnviar === true}
            className="h-11"
            onClick={() => {
              onCambiar({ porEnviar: !u.porEnviar })
              setEligiendo(false)
            }}
          >
            {u.porEnviar ? <Check aria-hidden /> : <Clock aria-hidden />}
            El cliente aún no lo envía
          </Button>
        )}
      </div>
      {eligiendo &&
        (disenos.length > 0 ? (
          <DisenosParaPedido disenos={disenos} clienteId={clienteId} elegido={u.disenoId} onElegir={elegir} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Este cliente no tiene diseños de {ETIQUETA_SERVICIO[partida.servicio].toLowerCase()} en la bóveda.
          </p>
        ))}
      {creando && clienteId && (
        <FormularioDiseno
          diseno={null}
          clienteInicial={clienteId}
          servicioInicial={partida.servicio}
          onCreado={elegir}
          onCerrar={() => setCreando(false)}
        />
      )}
    </div>
  )
}

/** El lugar se toca en el dibujo. Ya elegido, solo se ve esa parte. Sin dibujo, se elige de una lista. */
function LugarUbicacion({
  ubicacion: u,
  numero,
  partida: p,
  onCambiar,
}: Pick<Parameters<typeof EditorUbicacion>[0], 'ubicacion' | 'numero' | 'partida' | 'onCambiar'>) {
  const [cambiando, setCambiando] = useState(false)
  const [escribiendo, setEscribiendo] = useState(false)
  const lugar = u.ubicacion.trim()
  const enDibujo = tieneVista(p.tipo, lugar)
  // También la escrita antes, o la de otro tipo de producto.
  const otra = escribiendo || (lugar !== '' && !enDibujo && !cambiando)

  function ubicar(ubicacion: string) {
    onCambiar({ ubicacion })
    setCambiando(false)
    setEscribiendo(false)
  }

  if (!tieneDiagrama(p.tipo)) {
    return (
      <ZonaError campo={CAMPO.lugar(u.id)}>
        <Campo etiqueta="¿Dónde va?">
          {(a) => (
            <ListaUbicaciones
              {...a}
              valor={u.ubicacion}
              sugeridas={ubicacionesSugeridas(p.tipo, p.servicio)}
              etiquetaOtra={`¿Cuál ubicación? (${numero})`}
              vacia={!u.ubicacion && <OpcionTitulo>Elige la ubicación</OpcionTitulo>}
              onCambiar={(ubicacion) => onCambiar({ ubicacion })}
            />
          )}
        </Campo>
      </ZonaError>
    )
  }

  return (
    <ZonaError campo={CAMPO.lugar(u.id)}>
      {otra ? (
        <div className="space-y-2">
          <Campo etiqueta="¿Dónde va?">
            {(a) => (
              <Input
                {...a}
                autoFocus={escribiendo}
                placeholder="Ej. Bolsillo trasero"
                autoComplete="off"
                className="h-11"
                value={u.ubicacion}
                onChange={(e) => {
                  // Al escribir una del dibujo, el campo no debe desaparecer.
                  setEscribiendo(true)
                  onCambiar({ ubicacion: e.target.value })
                }}
              />
            )}
          </Campo>
          <Button
            variant="ghost"
            className="h-11 px-3 text-primary"
            onClick={() => {
              setEscribiendo(false)
              setCambiando(true)
            }}
          >
            <Pencil aria-hidden />
            Elegir en el dibujo
          </Button>
        </div>
      ) : !lugar || cambiando ? (
        <div role="group" aria-label={`Dibujo para la ubicación ${numero}`} className="space-y-2">
          <p className="text-sm font-medium">¿Dónde va? Toca el dibujo</p>
          <div className="rounded-lg bg-white p-3">
            <DibujoTocable tipo={p.tipo} ubicaciones={p.ubicaciones} activa={u.id} mostrarVacias onTocar={ubicar} />
          </div>
          <Button
            variant="ghost"
            className="h-11 px-3 text-primary"
            onClick={() => {
              setCambiando(false)
              setEscribiendo(true)
              if (enDibujo) onCambiar({ ubicacion: '' })
            }}
          >
            Otra ubicación…
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-medium">¿Dónde va?</p>
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-3">
            <VistaUbicacion tipo={p.tipo} ubicacion={lugar} numero={numero} clase={u.tipo} className="w-36" />
            <Button variant="outline" className="h-11" onClick={() => setCambiando(true)}>
              <Pencil aria-hidden />
              Cambiar
            </Button>
          </div>
        </div>
      )}
    </ZonaError>
  )
}
