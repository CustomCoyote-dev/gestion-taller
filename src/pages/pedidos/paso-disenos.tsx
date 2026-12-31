import { Check, ImagePlus, ImageOff, Type, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { DisenosParaPedido, sirveParaPedido } from '@/components/disenos-para-pedido'
import { imagenDe } from '@/components/galeria-disenos'
import { InsigniaFaltaDiseno } from '@/components/insignias-pedido'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { Miniatura } from '@/components/miniatura'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useDisenos, type DisenoConDetalle } from '@/hooks/use-disenos'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { cambiarDisenos, versionVigente, type DisenoPedido, type SinDiseno } from '@/lib/pedidos'
import { FormularioDiseno } from '@/pages/boveda/formulario-diseno'
import type { PropsPaso } from '@/pages/pedidos/nuevo'

const SIN_DISENO: Record<SinDiseno, { texto: string; ayuda: string; icono: LucideIcon }> = {
  no_lleva: {
    texto: 'Sin diseño (solo nombres o etiqueta)',
    ayuda: 'En cada producto dirás dónde van los nombres o la etiqueta.',
    icono: Type,
  },
  por_enviar: {
    texto: 'El cliente aún no envía el logo',
    ayuda: 'Puedes seguir. Cuando lo mande, se agrega desde el pedido.',
    icono: ImageOff,
  },
}

/** Lo primero que trae el cliente. En qué producto va cada uno se dice en el paso siguiente. */
export function PasoDisenos({ b, cambiar }: PropsPaso) {
  const disenos = useDisenos()
  const [creando, setCreando] = useState(false)
  const clienteId = b.cliente?.id

  function alternar({ id, servicio }: DisenoPedido) {
    const esta = b.disenos.some((d) => d.id === id)
    cambiar(cambiarDisenos(b, { disenos: esta ? b.disenos.filter((d) => d.id !== id) : [...b.disenos, { id, servicio }] }))
  }

  const disponibles = disenos.data?.filter((d) => sirveParaPedido(d, clienteId))

  return (
    <>
      <Card className="gap-4 p-4">
        <div>
          <h2 className="font-semibold">Diseños del pedido</h2>
          <p className="text-sm text-muted-foreground">Elige uno o varios. También puedes ponerlos o cambiarlos en cada producto.</p>
        </div>

        {b.disenos.length > 0 ? (
          <ul aria-label="Diseños elegidos" className="grid gap-3 sm:grid-cols-2">
            {b.disenos.map((d) => (
              <Elegido
                key={d.id}
                elegido={d}
                diseno={disenos.data?.find((x) => x.id === d.id)}
                cargando={disenos.isFetching}
                onQuitar={() => alternar(d)}
              />
            ))}
          </ul>
        ) : (
          <div role="group" aria-label="Si no hay diseño" className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(SIN_DISENO) as SinDiseno[]).map((motivo) => {
              const { texto, icono: Icono } = SIN_DISENO[motivo]
              const elegido = b.sinDiseno === motivo
              return (
                <Button
                  key={motivo}
                  variant="outline"
                  aria-pressed={elegido}
                  className="h-auto min-h-12 justify-start text-left whitespace-normal"
                  onClick={() => cambiar(cambiarDisenos(b, { sinDiseno: elegido ? null : motivo }))}
                >
                  {elegido ? <Check aria-hidden /> : <Icono aria-hidden />}
                  {texto}
                </Button>
              )
            })}
          </div>
        )}
        <div role="status" className="space-y-2 empty:hidden">
          {b.sinDiseno === 'por_enviar' && <InsigniaFaltaDiseno falta="logo" servicio="bordado" />}
          {b.sinDiseno && <p className="text-sm text-muted-foreground">{SIN_DISENO[b.sinDiseno].ayuda}</p>}
        </div>
      </Card>

      <Card className="gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Bóveda</h2>
          <Button variant="outline" className="h-11" onClick={() => setCreando(true)}>
            <ImagePlus aria-hidden />
            Nuevo diseño
          </Button>
        </div>
        {!disponibles ? (
          disenos.isError ? (
            <ListaError error={disenos.error} reintentar={() => void disenos.refetch()} />
          ) : (
            <ListaCargando />
          )
        ) : disponibles.length > 0 ? (
          <DisenosParaPedido
            disenos={disponibles}
            clienteId={clienteId}
            elegido={b.disenos.map((d) => d.id)}
            detalle={(d) => ETIQUETA_SERVICIO[d.tipo_servicio]}
            onElegir={(id) => {
              const d = disponibles.find((x) => x.id === id)
              if (d) alternar({ id, servicio: d.tipo_servicio })
            }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Este cliente todavía no tiene diseños en la bóveda.</p>
        )}
      </Card>

      {creando && clienteId && (
        <FormularioDiseno
          diseno={null}
          clienteInicial={clienteId}
          onCreado={(id, servicio) => alternar({ id, servicio })}
          onCerrar={() => setCreando(false)}
        />
      )}
    </>
  )
}

function Elegido({
  elegido,
  diseno,
  cargando,
  onQuitar,
}: {
  elegido: DisenoPedido
  diseno: DisenoConDetalle | undefined
  cargando: boolean
  onQuitar: () => void
}) {
  const nombre = diseno?.nombre_diseno ?? (cargando ? 'Cargando diseño…' : 'Ya no está en la bóveda')
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-md border p-2">
      <Miniatura ruta={diseno ? imagenDe(diseno) : null} alt="" className="size-16 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <p className="font-medium break-words">{nombre}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{ETIQUETA_SERVICIO[elegido.servicio]}</Badge>
          {diseno && (
            <InsigniaFaltaDiseno
              falta={versionVigente([diseno], diseno.id)?.archivo_produccion_path ? 'nada' : 'archivo'}
              servicio={elegido.servicio}
            />
          )}
        </div>
      </div>
      <Button variant="ghost" className="size-11 shrink-0" aria-label={`Quitar ${nombre} del pedido`} onClick={onQuitar}>
        <X aria-hidden />
      </Button>
    </li>
  )
}
