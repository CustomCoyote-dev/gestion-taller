import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Campo } from '@/components/campo'
import { CampoArchivo } from '@/components/campo-archivo'
import { CamposMedidas } from '@/components/campos-medidas'
import { Casilla } from '@/components/casilla'
import { Riel } from '@/components/riel'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { usePerfil } from '@/contexts/auth-context'
import { marcarVersionVigente } from '@/hooks/use-disenos'
import { useProporcionArchivo } from '@/hooks/use-proporcion'
import { extensionDe, subirProduccion, subirVistaPrevia } from '@/lib/archivos'
import { ErrorUsuario } from '@/lib/errores'
import { ETIQUETA_PONCHADOR } from '@/lib/etiquetas'
import { leerBordado, type DatosBordado } from '@/lib/leer-bordado'
import { PRUEBA } from '@/lib/ponchado'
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

export type VersionGuardada = { numero: number; vigente: boolean; /** Se guardó, pero no se pudo marcar. */ faltoMarcar: boolean }

/** Lo que usa el formulario que la contiene, al guardar. */
export type CapturaVersion = {
  /** Lanza el problema que impida guardar, antes de crear nada. */
  revisar: () => void
  guardar: (diseno: { id: string; cliente_id: string }) => Promise<VersionGuardada>
}

/** Archivo de producción y sus datos. El servicio es fijo: si cambia, se vuelve a montar con otra `key`. */
export function CamposVersion({
  ref,
  servicio,
  proporcionDiseno = null,
  primera = false,
}: {
  ref: Ref<CapturaVersion>
  servicio: Servicio
  /** Alto ÷ ancho de lo que ya tenía el diseño. */
  proporcionDiseno?: number | null
  /** La de un diseño que se está creando: siempre lleva archivo y queda vigente. */
  primera?: boolean
}) {
  const yo = usePerfil()
  const esBordado = servicio === 'bordado'
  const [produccion, setProduccion] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<File | null>(null)
  const [puntadas, setPuntadas] = useState('')
  const [ancho, setAncho] = useState('')
  const [alto, setAlto] = useState('')
  const [unidad, setUnidad] = useState<UnidadMedida>('mm')
  const [hilos, setHilos] = useState<FilaHilo[]>([])
  /** Solo mientras no hay archivo: lo está haciendo el ponchador. */
  const [ponchador, setPonchador] = useState<EstadoPonchador>('no_aplica')
  const [faltaProbar, setFaltaProbar] = useState(false)
  const [vectorValidado, setVectorValidado] = useState(false)
  const [parametros, setParametros] = useState<Record<string, string>>({})
  const [notas, setNotas] = useState('')
  const [vigente, setVigente] = useState(true)
  const [lectura, setLectura] = useState<Lectura | null>(null)
  const archivoActual = useRef<File | null>(null)
  /** La que salió del archivo de producción, para no confundirla con una elegida a mano. */
  const vistaLeida = useRef<File | null>(null)
  // La imagen que se está subiendo manda sobre la versión anterior.
  const proporcion = useProporcionArchivo(vistaPrevia) ?? proporcionDiseno

  // Mientras el ponchador trabaja todavía no existe el archivo de producción.
  const esperaPonchador = esBordado && !produccion && (ponchador === 'por_enviar' || ponchador === 'enviado')

  useImperativeHandle(ref, () => ({ revisar, guardar }))

  function revisar() {
    const problema = esBordado ? problemaHilos(hilos) : null
    if (problema) throw new ErrorUsuario(problema)
  }

  async function guardar(diseno: { id: string; cliente_id: string }): Promise<VersionGuardada> {
    revisar()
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
          fecha_envio_ponchador: esperaPonchador && ponchador === 'enviado' ? new Date().toISOString() : null,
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
        estado_ponchador: produccion ? (faltaProbar ? 'recibido_por_revisar' : 'aprobado') : ponchador,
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
        return { numero, vigente, faltoMarcar: true }
      }
    }
    return { numero, vigente, faltoMarcar: false }
  }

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

  return (
    <div className="min-w-0 space-y-4">
      <CampoArchivo
        uso="produccion"
        requerido={!esperaPonchador}
        etiqueta="Archivo de producción"
        ayuda={`${servicio === 'vinil' && yo.rol === 'operario' ? EXTENSIONES.laser : EXTENSIONES[servicio]}. Se guarda tal cual, sin modificarlo.`}
        archivo={produccion}
        onElegir={(archivo) => void elegirProduccion(archivo)}
      />
      {lectura && <AvisoLectura lectura={lectura} />}
      {produccion && (
        <div className="space-y-2">
          <Riel
            etiqueta="¿Ya se puede usar?"
            opciones={[
              { valor: 'listo', texto: PRUEBA[servicio].listo },
              { valor: 'probar', texto: PRUEBA[servicio].falta },
            ]}
            elegida={faltaProbar ? 'probar' : 'listo'}
            onElegir={(valor) => setFaltaProbar(valor === 'probar')}
          />
          {faltaProbar && (
            <p className="text-sm text-muted-foreground">
              {vigente
                ? 'Queda en “Por probar”. Los pedidos que lo usen esperan hasta que se apruebe la prueba.'
                : 'Solo aparece en “Por probar” si es la versión vigente.'}
            </p>
          )}
        </div>
      )}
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
          {yo.rol !== 'operario' && !primera && !produccion && (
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
                  {(['no_aplica', 'por_enviar', 'enviado'] as const).map((valor) => (
                    <NativeSelectOption key={valor} value={valor}>
                      {ETIQUETA_PONCHADOR[valor]}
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

      {!primera && (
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
      )}
    </div>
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
