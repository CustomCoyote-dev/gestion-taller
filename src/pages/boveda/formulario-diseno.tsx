import { useMutation } from '@tanstack/react-query'
import { Clock, Upload } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { CampoArchivo } from '@/components/campo-archivo'
import { MensajeError } from '@/components/mensaje-error'
import { Miniatura } from '@/components/miniatura'
import { OpcionTitulo } from '@/components/opcion-titulo'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { usePerfil } from '@/contexts/auth-context'
import { useClientesDeBoveda } from '@/hooks/use-clientes'
import { clienteEnLinea } from '@/lib/clientes'
import { useDisenos, useRefrescarBoveda, type DisenoConDetalle } from '@/hooks/use-disenos'
import { AVISO_SOLO_TALLER, subirReferencia } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { supabase } from '@/lib/supabase'
import { conTag, tagsUsados } from '@/lib/tags'
import { CamposVersion, type CapturaVersion } from '@/pages/boveda/campos-version'
import { SelectorTags } from '@/pages/boveda/selector-tags'
import type { Servicio } from '@/types/database'

/** Cómo se llama su archivo de producción. Sin servicio elegido, el más común. */
const ARCHIVO: Record<Servicio | '', string> = {
  '': 'ponchado',
  bordado: 'ponchado',
  laser: 'archivo de láser',
  vinil: 'archivo de corte',
}

export function FormularioDiseno({
  diseno,
  clienteInicial = '',
  servicioInicial = '',
  onCreado,
  onCerrar,
}: {
  diseno: DisenoConDetalle | null
  clienteInicial?: string
  servicioInicial?: Servicio | ''
  /** Alta desde un pedido: cliente y servicio quedan fijos en los iniciales. */
  onCreado?: (id: string) => void
  onCerrar: () => void
}) {
  const { rol } = usePerfil()
  const refrescar = useRefrescarBoveda()
  // Por RPC: Taller también crea diseños y no lee la tabla `clientes`.
  const clientes = useClientesDeBoveda()

  const [clienteId, setClienteId] = useState(diseno?.cliente_id ?? clienteInicial)
  const [nombre, setNombre] = useState(diseno?.nombre_diseno ?? '')
  const [servicio, setServicio] = useState<Servicio | ''>(diseno?.tipo_servicio ?? servicioInicial)
  const [referencia, setReferencia] = useState<File | null>(null)
  const [tags, setTags] = useState(diseno?.tags ?? [])
  const [tagNuevo, setTagNuevo] = useState('')
  const [conArchivo, setConArchivo] = useState(false)
  const captura = useRef<CapturaVersion>(null)
  /** Ya se guardó, pero falló su archivo: al reintentar solo falta subirlo. */
  const [creadoId, setCreadoId] = useState<string | null>(null)
  const existentes = tagsUsados(useDisenos().data ?? [])

  const tieneVersiones = (diseno?.versiones_diseno.length ?? 0) > 0
  // Los archivos viven en la carpeta del cliente y los datos técnicos de cada
  // versión dependen del servicio: con ellos guardados ya no se pueden cambiar.
  const desdePedido = onCreado !== undefined
  const clienteFijo = tieneVersiones || Boolean(diseno?.imagen_referencia_path)

  // Tienda sube la referencia y el ponchado queda pendiente.
  const puedeCargar = !diseno && rol !== 'tienda'
  const cargar = puedeCargar && conArchivo

  async function crear(tipo_servicio: Servicio) {
    // El id se genera aquí para subir la referencia antes de crear el diseño:
    // si la subida falla, no queda un diseño a medias.
    const id = diseno?.id ?? crypto.randomUUID()
    const datos = {
      cliente_id: clienteId,
      nombre_diseno: nombre.trim(),
      tipo_servicio,
      tags: conTag(tags, tagNuevo, existentes),
      ...(referencia && { imagen_referencia_path: await subirReferencia(clienteId, id, referencia) }),
    }
    const { error } = await (diseno
      ? supabase.from('disenos_boveda').update(datos).eq('id', id).select('id').single()
      : // Sin pedirlo de regreso: el RLS de Taller todavía no lo ve en esa misma consulta.
        supabase.from('disenos_boveda').insert({ id, ...datos }))
    if (error) throw error
    return id
  }

  const guardar = useMutation({
    mutationFn: async () => {
      if (servicio === '') return null
      if (cargar) captura.current!.revisar()
      const id = creadoId ?? (await crear(servicio))
      if (!cargar) return { id, version: null }
      setCreadoId(id)
      return { id, version: await captura.current!.guardar({ id, cliente_id: clienteId }) }
    },
    onSuccess: (guardado) => {
      if (guardado?.version?.faltoMarcar) {
        toast.warning('El diseño se creó, pero su archivo no quedó vigente. Ábrelo y usa “Hacer vigente”')
      } else if (diseno) {
        toast.success('Cambios guardados')
      } else {
        toast.success(`Se creó el diseño ${nombre.trim()}${guardado?.version ? ` con su ${ARCHIVO[servicio]}` : ''}`)
      }
      if (!diseno && guardado) onCreado?.(guardado.id)
      onCerrar()
      return refrescar()
    },
  })

  function cerrar() {
    // El diseño ya existe, aunque se deje su archivo para después.
    if (creadoId) {
      toast.info(`El diseño ${nombre.trim()} quedó guardado, pendiente de su archivo`)
      onCreado?.(creadoId)
      void refrescar()
    }
    onCerrar()
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    guardar.mutate()
  }

  const error = clientes.isError
    ? 'No se pudieron cargar los clientes. Cierra e inténtalo de nuevo'
    : guardar.error && mensajeError(guardar.error)

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardar.isPending && cerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{diseno ? 'Editar diseño' : 'Nuevo diseño'}</DialogTitle>
          <DialogDescription>
            {diseno
              ? 'Los archivos de producción se manejan al abrir el diseño.'
              : puedeCargar
                ? 'Con su archivo de producción, o pendiente para subirlo después.'
                : 'Taller o un administrador suben después su archivo de producción.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={enviar} className="min-w-0 space-y-4">
          <fieldset disabled={creadoId !== null} className="min-w-0 space-y-4">
            <Campo
              etiqueta="Cliente"
              ayuda={clienteFijo ? 'Ya no se puede cambiar porque el diseño tiene archivos guardados.' : undefined}
            >
              {(a) => (
                <NativeSelect
                  {...a}
                  required
                  disabled={clienteFijo || desdePedido || !clientes.data}
                  className="h-11"
                  value={clienteId}
                  onChange={(e) => setClienteId(e.target.value)}
                >
                  {!clienteId && <OpcionTitulo>{clientes.data ? 'Elige un cliente' : 'Cargando clientes…'}</OpcionTitulo>}
                  {clientes.data?.map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {clienteEnLinea(c)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>

            <Campo etiqueta="Nombre del diseño" ayuda="Ejemplo: Logo principal pecho 90 mm - Camisa">
              {(a) => (
                <Input
                  {...a}
                  required
                  pattern=".*\S.*"
                  title="Escribe el nombre del diseño"
                  autoComplete="off"
                  className="h-11"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                />
              )}
            </Campo>

            <Campo
              etiqueta="Servicio"
              ayuda={tieneVersiones ? 'Ya no se puede cambiar porque el diseño tiene versiones.' : undefined}
            >
              {(a) => (
                <NativeSelect
                  {...a}
                  required
                  disabled={tieneVersiones || desdePedido}
                  className="h-11"
                  value={servicio}
                  onChange={(e) => setServicio(e.target.value as Servicio)}
                >
                  {!servicio && <OpcionTitulo>Elige un servicio</OpcionTitulo>}
                  {Object.entries(ETIQUETA_SERVICIO).map(([valor, texto]) => (
                    <NativeSelectOption key={valor} value={valor}>
                      {texto}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Campo>

            <SelectorTags valor={tags} texto={tagNuevo} existentes={existentes} onCambiar={setTags} onTexto={setTagNuevo} />

            {diseno?.imagen_referencia_path && (
              <Miniatura ruta={diseno.imagen_referencia_path} alt="Referencia actual" className="h-32 w-full" />
            )}
            <CampoArchivo
              uso="referencia"
              etiqueta={diseno?.imagen_referencia_path ? 'Reemplazar referencia' : 'Imagen o PDF de referencia'}
              ayuda={
                rol === 'tienda'
                  ? `Sube la imagen o el PDF que te dio el cliente. ${AVISO_SOLO_TALLER}`
                  : 'Las imágenes se reducen automáticamente antes de subir.'
              }
              archivo={referencia}
              onElegir={setReferencia}
            />
          </fieldset>

          {puedeCargar && (
            <fieldset className="min-w-0 space-y-4">
              <legend className="mb-2 text-sm font-medium first-letter:uppercase">{ARCHIVO[servicio]}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {[false, true].map((ahora) => (
                  <Button
                    key={String(ahora)}
                    type="button"
                    variant="outline"
                    aria-pressed={conArchivo === ahora}
                    className="h-auto min-h-12 whitespace-normal"
                    // Ya creado, lo pendiente es justo su archivo.
                    disabled={guardar.isPending || creadoId !== null}
                    onClick={() => setConArchivo(ahora)}
                  >
                    {ahora ? <Upload aria-hidden /> : <Clock aria-hidden />}
                    {ahora ? `Cargar ${ARCHIVO[servicio]} ahora` : 'Dejar pendiente'}
                  </Button>
                ))}
              </div>
              {conArchivo &&
                (servicio ? (
                  <CamposVersion key={servicio} ref={captura} primera servicio={servicio} />
                ) : (
                  <p className="text-sm text-muted-foreground">Elige arriba el servicio para seleccionar el archivo.</p>
                ))}
            </fieldset>
          )}

          {creadoId && guardar.isError && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              El diseño ya se guardó; solo falta su archivo. Inténtalo de nuevo o cierra para dejarlo pendiente.
            </p>
          )}
          <MensajeError mensaje={error} />

          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={guardar.isPending} onClick={cerrar}>
              {creadoId ? 'Cerrar' : 'Cancelar'}
            </Button>
            <Button type="submit" className="h-11" disabled={guardar.isPending || !clientes.data}>
              {guardar.isPending
                ? referencia || cargar
                  ? 'Subiendo…'
                  : 'Guardando…'
                : diseno
                  ? 'Guardar cambios'
                  : creadoId
                    ? 'Subir archivo'
                    : 'Crear diseño'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
