import { ChevronDown, CircleCheck, Trash2, Upload } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { BotonDescargar } from '@/components/boton-descargar'
import { ConfirmarEliminar } from '@/components/confirmar-eliminar'
import { ListaCargando, ListaError } from '@/components/lista-admin'
import { enPruebaDe, faseDe } from '@/components/galeria-disenos'
import { Miniatura } from '@/components/miniatura'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePerfil } from '@/contexts/auth-context'
import { clienteEnLinea } from '@/lib/clientes'
import { useEliminarVersion, useMarcarVigente, useVersiones, type DisenoConDetalle, type VersionConAutor } from '@/hooks/use-disenos'
import { extensionDe } from '@/lib/archivos'
import { ETIQUETA_PONCHADOR, ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { PRUEBA } from '@/lib/ponchado'
import { textoMedidas } from '@/lib/medidas'
import { fechaHora } from '@/lib/texto'
import { AccionesPrueba } from '@/pages/boveda/acciones-prueba'
import { FormularioVersion } from '@/pages/boveda/formulario-version'
import { leerParametros } from '@/pages/boveda/parametros'
import type { Servicio } from '@/types/database'

export function DetalleDiseno({
  diseno,
  acciones,
  subirAlAbrir = false,
  onCerrar,
}: {
  diseno: DisenoConDetalle
  /** Entra directo a subir otra versión. */
  subirAlAbrir?: boolean
  /** Botones para el diseño completo (editar, eliminar). */
  acciones?: ReactNode
  onCerrar: () => void
}) {
  const { rol } = usePerfil()
  const esOperario = rol === 'operario'
  const puedeVersionar = rol !== 'tienda'
  const puedeEliminar = rol === 'admin' || rol === 'encargado_taller'
  const versiones = useVersiones(diseno.id)
  const marcar = useMarcarVigente()
  const eliminar = useEliminarVersion()
  const [porEliminar, setPorEliminar] = useState<VersionConAutor | null>(null)
  const [subiendo, setSubiendo] = useState(subirAlAbrir)
  const [ocupado, setOcupado] = useState(false)
  const referencia = diseno.imagen_referencia_path
  const fase = faseDe(diseno)

  let historial
  if (versiones.data === undefined) {
    historial = versiones.isError ? (
      <ListaError error={versiones.error} reintentar={() => void versiones.refetch()} />
    ) : (
      <ListaCargando />
    )
  } else if (versiones.data.length === 0) {
    historial = (
      <p className="rounded-md border border-dashed p-6 text-center text-muted-foreground">
        Este diseño todavía no tiene versiones de producción.
      </p>
    )
  } else {
    historial = (
      <ul className="space-y-3">
        {versiones.data.map((v) => (
          <li key={v.id}>
            <FilaVersion
              version={v}
              servicio={diseno.tipo_servicio}
              onMarcar={puedeVersionar && !v.es_vigente ? () => marcar.mutate(v) : undefined}
              onEliminar={puedeEliminar && !v.es_vigente ? () => setPorEliminar(v) : undefined}
              ocupada={marcar.isPending || eliminar.isPending}
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !ocupado && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="pr-6 leading-tight break-words">{diseno.nombre_diseno}</DialogTitle>
          <DialogDescription className="break-words">
            {clienteEnLinea(diseno.clientes)} · {ETIQUETA_SERVICIO[diseno.tipo_servicio]}
          </DialogDescription>
          {diseno.tags.length > 0 && (
            <ul aria-label="Tags" className="flex flex-wrap gap-2">
              {diseno.tags.map((t) => (
                <li key={t} className="max-w-full">
                  <Badge variant="secondary" className="max-w-full whitespace-normal">
                    {t}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </DialogHeader>

        {subiendo ? (
          <FormularioVersion diseno={diseno} onOcupado={setOcupado} onCerrar={() => setSubiendo(false)} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-4 rounded-md border p-3">
              <Miniatura ruta={referencia} alt={`Referencia de ${diseno.nombre_diseno}`} className="size-24 shrink-0" />
              <div className="min-w-0 flex-1 basis-48 space-y-2">
                <p className="text-sm font-medium">Referencia del cliente</p>
                <div className="flex flex-wrap items-center gap-2">
                {referencia ? (
                  <BotonDescargar
                    ruta={referencia}
                    nombre={`${diseno.nombre_diseno} - referencia.${extensionDe(referencia)}`}
                  >
                    Referencia
                  </BotonDescargar>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {esOperario ? 'Sin referencia.' : 'Agrégala con “Editar”.'}
                  </p>
                )}
                {acciones}
                </div>
              </div>
            </div>

            {(fase === 'por_probar' || fase === 'esperando_cliente') && (
              <section aria-label="Prueba" className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3">
                <h3 className="font-semibold text-amber-950">
                  {fase === 'por_probar' ? PRUEBA[diseno.tipo_servicio].falta : 'Falta que el cliente apruebe la prueba'}
                </h3>
                <div className="flex flex-wrap gap-2">
                  <AccionesPrueba {...enPruebaDe(diseno)} />
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">Historial de versiones</h3>
              {puedeVersionar && (
                <Button className="h-11" onClick={() => setSubiendo(true)}>
                  <Upload aria-hidden />
                  Subir versión
                </Button>
              )}
            </div>
            {rol === 'tienda' && (
              <p className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
                Aquí puedes consultar y descargar. Las versiones de producción (.EMB y vectores) las sube Taller o un
                administrador.
              </p>
            )}
            {historial}
            <ConfirmarEliminar
              nombre={porEliminar && `la versión ${porEliminar.numero_version}`}
              descripcion="Dejará de aparecer en el historial. Los pedidos que se hicieron con ella no cambian."
              onCerrar={() => setPorEliminar(null)}
              onConfirmar={() => porEliminar && eliminar.mutate(porEliminar)}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function FilaVersion({
  version: v,
  servicio,
  onMarcar,
  onEliminar,
  ocupada,
}: {
  version: VersionConAutor
  servicio: Servicio
  /** Sin definir: ya es la vigente o el rol no puede cambiarla. */
  onMarcar?: () => void
  /** Sin definir: es la vigente o el rol no puede eliminarla. */
  onEliminar?: () => void
  ocupada: boolean
}) {
  const { rol } = usePerfil()
  const medidas = textoMedidas(v.ancho_valor, v.alto_valor, v.unidad_medida)
  const datos: { etiqueta: string; valor: string }[] =
    servicio === 'bordado'
      ? [
          ...(v.conteo_puntadas ? [{ etiqueta: 'Puntadas', valor: v.conteo_puntadas.toLocaleString('es-MX') }] : []),
          ...(medidas ? [{ etiqueta: 'Medidas', valor: medidas }] : []),
        ]
      : [
          { etiqueta: 'Vector', valor: v.vector_validado ? 'Validado' : 'Sin validar' },
          ...leerParametros(servicio, v.perfil_material_parametros),
        ]
  // Con archivo habla de su prueba; sin él, de en qué va el ponchador.
  if (v.estado_ponchador !== 'no_aplica') {
    datos.push({ etiqueta: v.archivo_produccion_path ? 'Prueba' : 'Ponchador', valor: ETIQUETA_PONCHADOR[v.estado_ponchador] })
  }

  return (
    <article className="flex flex-wrap gap-4 rounded-md border p-3">
      <Miniatura ruta={v.vista_previa_path} alt={`Vista previa de la versión ${v.numero_version}`} className="size-24 shrink-0" />
      <div className="min-w-0 flex-1 basis-56 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-semibold">Versión {v.numero_version}</h4>
          {v.es_vigente && <Badge>Vigente</Badge>}
        </div>
        <p className="text-sm break-all">
          {v.archivo_produccion_nombre ?? <span className="text-muted-foreground">Sin archivo de producción</span>}
        </p>
        <p className="text-sm text-muted-foreground">
          {/* El operario no puede leer a otros usuarios: solo ve la fecha. */}
          {rol !== 'operario' && `${v.perfiles_usuarios?.nombre_completo ?? 'Usuario desconocido'} · `}
          {fechaHora(v.creado_en)}
        </p>
        {datos.length > 0 && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {datos.map((d) => (
              <div key={d.etiqueta} className="flex min-w-0 gap-1">
                <dt className="text-muted-foreground">{d.etiqueta}:</dt>
                <dd className="min-w-0 break-words">{d.valor}</dd>
              </div>
            ))}
          </dl>
        )}
        {servicio === 'bordado' && v.secuencia_hilos && v.secuencia_hilos.length > 0 && (
          <details className="group text-sm">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-medium [&::-webkit-details-marker]:hidden">
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
              Secuencia de bordado ({v.secuencia_hilos.length})
            </summary>
            <ol className="space-y-1">
              {v.secuencia_hilos.map((h) => (
                <li key={h.orden}>
                  {h.orden}. {[h.marca, h.codigo_hilo, h.nombre_color].filter(Boolean).join(' · ')}
                </li>
              ))}
            </ol>
          </details>
        )}
        {v.notas_tecnicas && <p className="text-sm break-words whitespace-pre-line">Notas: {v.notas_tecnicas}</p>}
        <div className="flex flex-wrap gap-2">
          {v.archivo_produccion_path && (
            <BotonDescargar
              ruta={v.archivo_produccion_path}
              nombre={v.archivo_produccion_nombre ?? `version-${v.numero_version}.${extensionDe(v.archivo_produccion_path)}`}
            >
              Descargar
            </BotonDescargar>
          )}
          {v.vista_previa_path && (
            <BotonDescargar
              ruta={v.vista_previa_path}
              nombre={`vista-previa-v${v.numero_version}.${extensionDe(v.vista_previa_path)}`}
            >
              Vista previa
            </BotonDescargar>
          )}
          {onMarcar && (
            <Button variant="outline" className="h-11" disabled={ocupada} onClick={onMarcar}>
              <CircleCheck aria-hidden />
              Hacer vigente
            </Button>
          )}
          {onEliminar && (
            <Button
              variant="destructive"
              className="h-11"
              aria-label={`Eliminar la versión ${v.numero_version}`}
              disabled={ocupada}
              onClick={onEliminar}
            >
              <Trash2 aria-hidden />
              Eliminar
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
