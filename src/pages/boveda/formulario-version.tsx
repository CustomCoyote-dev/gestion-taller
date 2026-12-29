import { useMutation } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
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
import { extensionDe, subirProduccion, subirVistaPrevia } from '@/lib/archivos'
import { ErrorUsuario, mensajeError } from '@/lib/errores'
import { ETIQUETA_PONCHADOR } from '@/lib/etiquetas'
import { leerBordado, type DatosBordado } from '@/lib/leer-bordado'
import { supabase } from '@/lib/supabase'
import { enMayusculas, plural, textoONulo } from '@/lib/texto'
import { aSecuencia, EditorHilos, hilosDelArchivo, problemaHilos, sinHilosDelArchivo, type FilaHilo } from '@/pages/boveda/editor-hilos'
import { PARAMETROS } from '@/pages/boveda/parametros'
import type { EstadoPonchador, Servicio, UnidadMedida } from '@/types/database'

const EXTENSIONES: Record<Servicio, string> = {
  bordado: '.EMB o .DST',
  laser: '.SVG, .AI o .DXF',
  vinil: '.SVG, .AI, .DXF o .PDF',
}

async function siguienteNumero(disenoId: string): Promise<number> {
  const { data, error } = await supabase.rpc('siguiente_version_diseno', { p_diseno_id: disenoId })
  if (error) throw error
  return data
}

type Lectura = { datos: DatosBordado } | { sinDatos: string }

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

  const [produccion, setProduccion] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<File | null>(null)
  const [puntadas, setPuntadas] = useState('')
  const [ancho, setAncho] = useState('')
  const [alto, setAlto] = useState('')
  const [unidad, setUnidad] = useState<UnidadMedida>('mm')
  const [hilos, setHilos] = useState<FilaHilo[]>([])
  const [ponchador, setPonchador] = useState<EstadoPonchador>('no_aplica')
  const [vectorValidado, setVectorValidado] = useState(false)
  const [parametros, setParametros] = useState<Record<string, string>>({})
  const [notas, setNotas] = useState('')
  const [vigente, setVigente] = useState(true)
  const [lectura, setLectura] = useState<Lectura | null>(null)
  const archivoActual = useRef<File | null>(null)
  /** La que salió del archivo de producción, para no confundirla con una elegida a mano. */
  const vistaLeida = useRef<File | null>(null)
  const proporcionDiseno = useProporcionDiseno(diseno)
  // La imagen que se está subiendo manda sobre la versión anterior.
  const proporcion = useProporcionArchivo(vistaPrevia) ?? proporcionDiseno

  // Mientras el ponchador trabaja todavía no existe el archivo de producción.
  const esperaPonchador = esBordado && (ponchador === 'por_enviar' || ponchador === 'enviado')

  const guardar = useMutation({
    onMutate: () => onOcupado(true),
    onSettled: () => onOcupado(false),
    mutationFn: async () => {
      const problema = esBordado ? problemaHilos(hilos) : null
      if (problema) throw new ErrorUsuario(problema)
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
        toast.warning(`La versión ${numero} se guardó, pero no quedó vigente. Usa “Hacer vigente” en el historial`)
      } else {
        toast.success(vigente ? `La versión ${numero} se guardó y quedó vigente` : `Se guardó la versión ${numero}`)
      }
      onCerrar()
      return refrescar()
    },
  })

  async function elegirProduccion(archivo: File | null) {
    archivoActual.current = archivo
    setProduccion(archivo)
    setLectura(null)
    ponerVistaLeida(null)
    if (!archivo || !esBordado) return
    const datos = await leerBordado(archivo)
    // Mientras se leía pudo elegirse otro.
    if (archivoActual.current !== archivo) return
    setLectura(datos ? { datos } : { sinDatos: extensionDe(archivo.name) })
    if (!datos) {
      setHilos(sinHilosDelArchivo)
      return
    }
    if (datos.puntadas) setPuntadas(String(datos.puntadas))
    if (datos.ancho && datos.alto) {
      setAncho(String(datos.ancho))
      setAlto(String(datos.alto))
      setUnidad('mm')
    }
    const { colores, hilos: leidos, vistaPrevia: imagen } = datos
    if (colores) setHilos((filas) => hilosDelArchivo(filas, colores, leidos))
    ponerVistaLeida(imagen)
  }

  /** Cambia la vista previa que trajo el archivo. Una elegida a mano manda y no se toca. */
  function ponerVistaLeida(imagen: File | null) {
    const anterior = vistaLeida.current
    vistaLeida.current = imagen
    setVistaPrevia((actual) => (actual === null || actual === anterior ? imagen : actual))
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  return (
    <form onSubmit={enviar} className="min-w-0 space-y-4">
      <h3 className="font-semibold">Subir versión nueva</h3>

      <CampoArchivo
        uso="produccion"
        requerido={!esperaPonchador}
        etiqueta="Archivo de producción"
        ayuda={`${servicio === 'vinil' && yo.rol === 'operario' ? EXTENSIONES.laser : EXTENSIONES[servicio]}. Se guarda tal cual, sin modificarlo.`}
        archivo={produccion}
        onElegir={(archivo) => void elegirProduccion(archivo)}
      />
      {lectura && <AvisoLectura lectura={lectura} />}
      <CampoArchivo
        uso="vista_previa"
        etiqueta="Vista previa (opcional)"
        ayuda="Imagen de cómo queda. Se reduce automáticamente antes de subir."
        archivo={vistaPrevia}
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
          {/* Taller sube el archivo ya hecho; el trato con el ponchador es de administración. */}
          {yo.rol !== 'operario' && (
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
          )}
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

/** Qué se precargó, para revisarlo; o por qué hay que capturarlo. */
function AvisoLectura({ lectura }: { lectura: Lectura }) {
  let texto
  if ('sinDatos' in lectura) {
    texto =
      lectura.sinDatos === 'emb'
        ? 'El .EMB es un formato propietario de Wilcom y este no dejó leer sus datos. Puedes subirlo igual y capturarlos a mano.'
        : 'No se pudieron leer los datos de este archivo. Puedes subirlo igual y capturarlos a mano.'
  } else {
    const { puntadas, ancho, alto, colores, hilos, vistaPrevia } = lectura.datos
    const leido = [
      puntadas && plural(puntadas, 'puntada'),
      ancho && alto && `${ancho} × ${alto} mm`,
      colores && plural(colores, 'color', 'colores'),
      vistaPrevia && 'vista previa',
    ].filter(Boolean)
    texto = `Leído del archivo: ${leido.join(' · ')}. Revísalo antes de guardar.`
    if (vistaPrevia && hilos.length === 0) texto += ' Los colores de la imagen son de muestra: este archivo no guarda los del hilo.'
  }
  return (
    <p role="status" className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
      {texto}
    </p>
  )
}
