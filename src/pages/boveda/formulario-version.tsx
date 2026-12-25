import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoArchivo } from '@/components/campo-archivo'
import { CamposMedidas } from '@/components/campos-medidas'
import { Casilla } from '@/components/casilla'
import { MensajeError } from '@/components/mensaje-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { marcarVersionVigente, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { useProporcionArchivo, useProporcionDiseno } from '@/hooks/use-proporcion'
import { subirProduccion, subirVistaPrevia } from '@/lib/archivos'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_PONCHADOR } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { enMayusculas, textoONulo } from '@/lib/texto'
import { aSecuencia, EditorHilos, type FilaHilo } from '@/pages/boveda/editor-hilos'
import { PARAMETROS } from '@/pages/boveda/parametros'
import type { EstadoPonchador, Servicio, UnidadMedida } from '@/types/database'

const EXTENSIONES: Record<Servicio, string> = {
  bordado: '.EMB o .DST',
  laser: '.SVG, .AI o .DXF',
  vinil: '.SVG, .AI, .DXF o .PDF',
}

async function siguienteNumero(disenoId: string): Promise<number> {
  const { data, error } = await supabase
    .from('versiones_diseno')
    .select('numero_version')
    .eq('diseno_id', disenoId)
    .order('numero_version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data?.numero_version ?? 0) + 1
}

const numeroONulo = (texto: string) => (texto === '' ? null : Number(texto))

export function FormularioVersion({
  diseno,
  onOcupado,
  onCerrar,
}: {
  diseno: DisenoConDetalle
  /** Avisa mientras se sube, para que no se cierre la ventana a la mitad. */
  onOcupado: (ocupado: boolean) => void
  onCerrar: () => void
}) {
  const yo = usePerfil()
  const refrescar = useRefrescarBoveda()
  const servicio = diseno.tipo_servicio
  const esBordado = servicio === 'bordado'
  const numeroPrevisto = Math.max(0, ...diseno.versiones_diseno.map((v) => v.numero_version)) + 1

  const [produccion, setProduccion] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<File | null>(null)
  const [puntadas, setPuntadas] = useState('')
  const [ancho, setAncho] = useState('')
  const [alto, setAlto] = useState('')
  const [unidad, setUnidad] = useState<UnidadMedida>('cm')
  const [hilos, setHilos] = useState<FilaHilo[]>([])
  const [ponchador, setPonchador] = useState<EstadoPonchador>('no_aplica')
  const [vectorValidado, setVectorValidado] = useState(false)
  const [parametros, setParametros] = useState<Record<string, string>>({})
  const [notas, setNotas] = useState('')
  const [vigente, setVigente] = useState(true)
  const proporcionDiseno = useProporcionDiseno(diseno)
  // La imagen que se está subiendo manda sobre la versión anterior.
  const proporcion = useProporcionArchivo(vistaPrevia) ?? proporcionDiseno

  // Mientras el ponchador trabaja todavía no existe el archivo de producción.
  const esperaPonchador = esBordado && (ponchador === 'por_enviar' || ponchador === 'enviado')

  const guardar = useMutation({
    onMutate: () => onOcupado(true),
    onSettled: () => onOcupado(false),
    mutationFn: async () => {
      const numero = await siguienteNumero(diseno.id)
      const [rutaProduccion, rutaVista] = await Promise.all([
        produccion && subirProduccion(diseno.cliente_id, diseno.id, numero, produccion),
        vistaPrevia && subirVistaPrevia(diseno.cliente_id, diseno.id, numero, vistaPrevia),
      ])

      const llenos = (servicio === 'bordado' ? [] : PARAMETROS[servicio]).flatMap(({ clave, mayusculas }) => {
        const valor = parametros[clave] ?? ''
        return valor.trim() ? [[clave, mayusculas ? enMayusculas(valor) : valor.trim()]] : []
      })
      const especificos = esBordado
        ? {
            conteo_puntadas: numeroONulo(puntadas),
            ancho_valor: numeroONulo(ancho),
            alto_valor: numeroONulo(alto),
            unidad_medida: ancho || alto ? unidad : null,
            secuencia_hilos: aSecuencia(hilos),
            estado_ponchador: ponchador,
            fecha_envio_ponchador: ponchador === 'enviado' ? new Date().toISOString() : null,
          }
        : {
            vector_validado: vectorValidado,
            perfil_material_parametros: llenos.length > 0 ? Object.fromEntries(llenos) : null,
          }

      const { data, error } = await supabase
        .from('versiones_diseno')
        .insert({
          diseno_id: diseno.id,
          numero_version: numero,
          // Nace no vigente; la RPC hace el cambio sin violar el índice único.
          es_vigente: false,
          archivo_produccion_path: rutaProduccion,
          archivo_produccion_nombre: produccion?.name ?? null,
          vista_previa_path: rutaVista,
          notas_tecnicas: textoONulo(notas),
          subido_por: yo.id,
          ...especificos,
        })
        .select('id')
        .single()
      if (error?.code === '23505') {
        throw new ErrorUsuario(`Alguien más acaba de subir la versión ${numero}. Presiona Guardar de nuevo`)
      }
      if (error) throw error

      if (vigente) {
        try {
          await marcarVersionVigente(data.id)
        } catch {
          // La versión ya existe: repetir el formulario crearía otra igual.
          return { numero, faltoMarcar: true }
        }
      }
      return { numero, faltoMarcar: false }
    },
    onSuccess: ({ numero, faltoMarcar }) => {
      if (faltoMarcar) {
        toast.warning(`La versión ${numero} se guardó, pero no quedó vigente. Usa “Marcar como vigente” en el historial`)
      } else {
        toast.success(vigente ? `La versión ${numero} se guardó y quedó vigente` : `Se guardó la versión ${numero}`)
      }
      onCerrar()
      return refrescar()
    },
  })

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  return (
    <form onSubmit={enviar} className="min-w-0 space-y-4">
      <h3 className="font-semibold">Subir versión {numeroPrevisto}</h3>

      <CampoArchivo
        uso="produccion"
        requerido={!esperaPonchador}
        etiqueta="Archivo de producción"
        ayuda={`${EXTENSIONES[servicio]}. Se guarda tal cual, sin modificarlo.`}
        onElegir={setProduccion}
      />
      <CampoArchivo
        uso="vista_previa"
        etiqueta="Vista previa (opcional)"
        ayuda="Imagen de cómo queda. Se reduce automáticamente antes de subir."
        onElegir={setVistaPrevia}
      />

      {servicio === 'bordado' ? (
        <>
          <div className="sm:max-w-48">
            <Campo etiqueta="Puntadas">
              {(a) => (
                <Input
                  {...a}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={2147483647}
                  step={1}
                  className="h-11"
                  value={puntadas}
                  onChange={(e) => setPuntadas(e.target.value)}
                />
              )}
            </Campo>
          </div>
          <CamposMedidas
            ancho={ancho}
            alto={alto}
            unidad={unidad}
            proporcion={proporcion}
            onCambiar={(m) => {
              if (m.ancho !== undefined) setAncho(m.ancho)
              if (m.alto !== undefined) setAlto(m.alto)
              if (m.unidad !== undefined) setUnidad(m.unidad)
            }}
          />
          <EditorHilos filas={hilos} onCambiar={setHilos} />
          <Campo
            etiqueta="Estado con el ponchador"
            ayuda={esperaPonchador ? 'Puedes guardar sin archivo de producción mientras el ponchador lo entrega.' : undefined}
          >
            {(a) => (
              <NativeSelect
                {...a}
                className="h-11"
                value={ponchador}
                onChange={(e) => setPonchador(e.target.value as EstadoPonchador)}
              >
                {Object.entries(ETIQUETA_PONCHADOR).map(([valor, texto]) => (
                  <NativeSelectOption key={valor} value={valor}>
                    {texto}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Campo>
        </>
      ) : (
        <>
          <Casilla
            etiqueta="Vector validado"
            ayuda={`El archivo se revisó y está listo para ${servicio === 'vinil' ? 'cortar' : 'grabar'}.`}
            marcada={vectorValidado}
            onCambiar={setVectorValidado}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {PARAMETROS[servicio].map(({ clave, etiqueta, ejemplo, sugerencias, mayusculas }) => (
              <Campo key={clave} etiqueta={etiqueta}>
                {(a) => (
                  <>
                    <Input
                      {...a}
                      autoComplete="off"
                      placeholder={ejemplo}
                      list={sugerencias && `${a.id}-lista`}
                      className={mayusculas ? 'h-11 uppercase placeholder:normal-case' : 'h-11'}
                      value={parametros[clave] ?? ''}
                      onChange={(e) => setParametros({ ...parametros, [clave]: e.target.value })}
                    />
                    {sugerencias && (
                      <datalist id={`${a.id}-lista`}>
                        {sugerencias.map((opcion) => (
                          <option key={opcion} value={opcion} />
                        ))}
                      </datalist>
                    )}
                  </>
                )}
              </Campo>
            ))}
          </div>
        </>
      )}

      <Campo etiqueta="Notas técnicas">
        {(a) => <Textarea {...a} value={notas} onChange={(e) => setNotas(e.target.value)} />}
      </Campo>

      <Casilla
        etiqueta="Marcar como versión vigente"
        ayuda={
          vigente && !produccion && esperaPonchador
            ? 'Atención: esta versión no tiene archivo de producción. Si la marcas como vigente, no habrá nada que descargar.'
            : 'Será la que descargue el taller. La anterior se conserva en el historial.'
        }
        marcada={vigente}
        onCambiar={setVigente}
      />

      <MensajeError mensaje={guardar.error && mensajeError(guardar.error)} />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={onCerrar}>
          Cancelar
        </Button>
        <Button type="submit" className="h-11" disabled={guardar.isPending}>
          {guardar.isPending ? 'Subiendo…' : 'Guardar versión'}
        </Button>
      </div>
    </form>
  )
}
