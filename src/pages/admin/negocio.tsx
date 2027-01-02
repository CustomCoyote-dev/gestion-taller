import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { EncabezadoPagina, ListaCargando, ListaError } from '@/components/lista-admin'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { consultaConfiguracion, useConfiguracion } from '@/hooks/use-configuracion'
import { mensajeError } from '@/lib/errores'
import {
  armarMensaje,
  MAX_PLANTILLA,
  PLANTILLA_CLIENTE,
  PLANTILLA_LISTO,
  VARIABLES_CLIENTE,
  VARIABLES_LISTO,
  variablesDesconocidas,
  type Valores,
  type Variable,
} from '@/lib/plantillas'
import { supabase } from '@/lib/supabase'
import { textoONulo } from '@/lib/texto'
import type { ConfiguracionNegocio } from '@/types/database'

/** Pedido inventado para la vista previa: lleva todos los datos. */
const EJEMPLO: Omit<Valores, 'negocio'> = {
  cliente: 'Ana López',
  folio: 'PED-0123',
  productos: '- 24 × Gorra (bordado)\n- 10 × Termo (grabado láser)',
  total: '$4,800.00',
  anticipo: '$2,400.00',
  saldo: '$2,400.00',
  fecha: 'vie, 15 ene 2027',
  entrega: 'Recoger en Matriz',
}

export default function PaginaNegocio() {
  const configuracion = useConfiguracion()
  return (
    <div className="space-y-4 lg:space-y-6">
      <EncabezadoPagina titulo="Negocio y mensajes" />
      {configuracion.data ? (
        <Formulario guardada={configuracion.data} />
      ) : configuracion.isError ? (
        <ListaError error={configuracion.error} reintentar={() => void configuracion.refetch()} />
      ) : (
        <ListaCargando />
      )}
    </div>
  )
}

function Formulario({ guardada }: { guardada: ConfiguracionNegocio }) {
  const queryClient = useQueryClient()
  const [nombre, setNombre] = useState(guardada.nombre_negocio)
  const [nota, setNota] = useState(guardada.nota_pdf_cliente ?? '')
  const [cliente, setCliente] = useState(guardada.plantilla_whatsapp_cliente)
  const [listo, setListo] = useState(guardada.plantilla_whatsapp_listo)

  const datos = {
    nombre_negocio: nombre.trim(),
    nota_pdf_cliente: textoONulo(nota),
    plantilla_whatsapp_cliente: cliente.trim(),
    plantilla_whatsapp_listo: listo.trim(),
  }
  const claves = Object.keys(datos) as (keyof typeof datos)[]
  const conCambios = claves.some((c) => datos[c] !== guardada[c])
  const problema =
    !datos.nombre_negocio
      ? 'Escribe el nombre del negocio'
      : (problemaPlantilla(datos.plantilla_whatsapp_cliente, VARIABLES_CLIENTE) ??
        problemaPlantilla(datos.plantilla_whatsapp_listo, VARIABLES_LISTO))

  const guardar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from('configuracion_negocio').update(datos).eq('id', true).select('*').single()
      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      toast.success('Cambios guardados')
      queryClient.setQueryData(consultaConfiguracion.queryKey, data)
    },
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!problema) guardar.mutate()
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <Card className="gap-4 p-4">
        <Campo etiqueta="Nombre del negocio" ayuda="Sale en los PDF y en los mensajes.">
          {(a) => <Input {...a} required maxLength={80} className="h-12" value={nombre} onChange={(e) => setNombre(e.target.value)} />}
        </Campo>
        <Campo etiqueta="Nota del PDF Cliente (opcional)" ayuda={`Por ejemplo, vigencia o datos para transferir. ${nota.length} de 500.`}>
          {(a) => (
            <Textarea
              {...a}
              maxLength={500}
              placeholder="Cotización vigente por 15 días."
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          )}
        </Campo>
      </Card>
      <EditorPlantilla
        titulo="WhatsApp: cotización o pedido"
        valor={cliente}
        sugerida={PLANTILLA_CLIENTE}
        variables={VARIABLES_CLIENTE}
        negocio={datos.nombre_negocio}
        onCambiar={setCliente}
      />
      <EditorPlantilla
        titulo="WhatsApp: pedido listo"
        valor={listo}
        sugerida={PLANTILLA_LISTO}
        variables={VARIABLES_LISTO}
        negocio={datos.nombre_negocio}
        onCambiar={setListo}
      />
      <MensajeError mensaje={problema ?? (guardar.error && mensajeError(guardar.error))} />
      <Button type="submit" className="h-12 w-full sm:w-auto sm:px-8" disabled={!conCambios || !!problema || guardar.isPending}>
        {guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
      </Button>
    </form>
  )
}

function problemaPlantilla(plantilla: string, variables: readonly Variable[]): string | null {
  if (!plantilla) return 'Escribe los dos mensajes, o toca “Restaurar texto sugerido”'
  const malas = variablesDesconocidas(plantilla, variables)
  return malas.length > 0 ? `${malas.join(', ')} no se puede usar en ese mensaje. Quítalo o usa los botones` : null
}

function EditorPlantilla({
  titulo,
  valor,
  sugerida,
  variables,
  negocio,
  onCambiar,
}: {
  titulo: string
  valor: string
  sugerida: string
  variables: readonly Variable[]
  negocio: string
  onCambiar: (valor: string) => void
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  /** Dónde estaba el cursor. Sin haber tocado el texto, los datos se agregan al final. */
  const cursor = useRef<[number, number] | null>(null)

  function insertar(variable: Variable) {
    const [desde, hasta] = cursor.current ?? [valor.length, valor.length]
    const texto = `{${variable}}`
    const nuevo = valor.slice(0, desde) + texto + valor.slice(hasta)
    if (nuevo.length > MAX_PLANTILLA) return
    onCambiar(nuevo)
    const fin = desde + texto.length
    cursor.current = [fin, fin]
    requestAnimationFrame(() => {
      area.current?.focus()
      area.current?.setSelectionRange(fin, fin)
    })
  }

  return (
    <Card role="region" aria-label={titulo} className="gap-4 p-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Campo etiqueta={titulo} ayuda="Toca un dato para agregarlo. Si un pedido no lo tiene, esa frase se quita sola.">
            {(a) => (
              <Textarea
                {...a}
                ref={area}
                maxLength={MAX_PLANTILLA}
                className="min-h-40"
                value={valor}
                onChange={(e) => onCambiar(e.target.value)}
                onSelect={(e) => (cursor.current = [e.currentTarget.selectionStart, e.currentTarget.selectionEnd])}
              />
            )}
          </Campo>
          <div role="group" aria-label={`Datos para ${titulo}`} className="flex flex-wrap gap-2">
            {variables.map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                className="h-11 px-3"
                // Sin esto, en celular el teclado se cierra y se vuelve a abrir.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertar(v)}
              >
                {`{${v}}`}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            className="h-11 px-3"
            disabled={valor === sugerida}
            onClick={() => {
              cursor.current = null
              onCambiar(sugerida)
            }}
          >
            <RotateCcw aria-hidden />
            Restaurar texto sugerido
          </Button>
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium">Así se verá</p>
          <p data-vista-previa className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 break-words whitespace-pre-wrap text-emerald-950">
            {armarMensaje(valor, { ...EJEMPLO, negocio })}
          </p>
        </div>
      </div>
    </Card>
  )
}
