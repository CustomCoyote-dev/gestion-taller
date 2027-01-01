import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Images, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Campo } from '@/components/campo'
import { FotoLocal } from '@/components/foto-local'
import { MensajeError } from '@/components/mensaje-error'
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
import { ACEPTA, subirFotoCatalogo, validarArchivo } from '@/lib/archivos'
import { mensajeError } from '@/lib/errores'
import { TIPOS_PRODUCTO } from '@/lib/pedidos'
import { supabase } from '@/lib/supabase'
import { enMayusculas, plural, sinAcentos } from '@/lib/texto'

/** El mismo tope que el color de un pedido. */
const MAX_COLOR = 40

/** `color: null`: el que diga el archivo. */
type FotoLote = { id: string; archivo: File; color: string | null; error?: string }

type Datos = { nombre: string; marca: string | null; modelo: string | null; color: string | null }

/**
 * "kamel_5003-negra.jpg" con la marca "KAMEL" → modelo "5003 negra", nombre "KAMEL 5003 negra".
 * Con el modelo ya escrito, lo que dice el archivo es el color: "01_BLACK.jpg" → "01 BLACK".
 */
function datosDeArchivo({ archivo, color }: FotoLote, marcaEscrita: string, modeloEscrito: string): Datos {
  const limpio = archivo.name
    .normalize('NFC')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const marca = marcaEscrita.trim()
  const modeloComun = modeloEscrito.trim()
  // Si el archivo ya empieza con la marca, no se repite.
  const yaLaTrae = marca !== '' && `${sinAcentos(limpio)} `.startsWith(`${sinAcentos(marca)} `)
  const propio = (yaLaTrae ? limpio.slice(marca.length) : limpio).trim()
  const modelo = modeloComun || propio.slice(0, 60).trim()
  const colorFinal = enMayusculas(color ?? (modeloComun ? propio : '')).slice(0, MAX_COLOR).trim()
  return {
    nombre: [marca, modelo, colorFinal].filter(Boolean).join(' ') || 'Foto sin nombre',
    marca: marca || null,
    modelo: modelo || null,
    color: colorFinal || null,
  }
}

/** Una carpeta completa de una vez. El nombre sale de cada archivo y se puede editar después. */
export function SubirVarias({ onCerrar }: { onCerrar: () => void }) {
  const yo = usePerfil()
  const queryClient = useQueryClient()
  const campo = useRef<HTMLInputElement>(null)
  const [tipo, setTipo] = useState<string>('Gorra')
  const [prefijo, setPrefijo] = useState('')
  const [modelo, setModelo] = useState('')
  const [fotos, setFotos] = useState<FotoLote[]>([])
  const [rechazadas, setRechazadas] = useState<string[]>([])
  const [van, setVan] = useState(0)

  function agregar(archivos: File[]) {
    const malas: string[] = []
    const buenas: FotoLote[] = []
    for (const archivo of archivos) {
      // Al elegir toda la carpeta pueden venir otros archivos: se dice cuáles se omiten.
      if (validarArchivo(archivo, yo.rol, 'foto')) malas.push(archivo.name)
      else if (![...fotos, ...buenas].some((f) => f.archivo.name === archivo.name && f.archivo.size === archivo.size)) {
        buenas.push({ id: crypto.randomUUID(), archivo, color: null })
      }
    }
    setRechazadas(malas)
    setFotos([...fotos, ...buenas])
  }

  const subir = useMutation({
    // Una por una: comprimir varias a la vez agota la memoria de un celular.
    mutationFn: async () => {
      const pendientes: FotoLote[] = []
      for (const [i, foto] of fotos.entries()) {
        setVan(i + 1)
        try {
          const ruta = await subirFotoCatalogo(foto.id, foto.archivo)
          const { error } = await supabase
            .from('catalogo_fotos')
            .insert({
              id: foto.id,
              ...datosDeArchivo(foto, prefijo, modelo),
              tipo_producto: tipo,
              foto_path: ruta,
              subido_por: yo.id,
            })
            .select('id')
            .single()
          if (error) throw error
        } catch (error) {
          pendientes.push({ ...foto, error: mensajeError(error) })
        }
      }
      return pendientes
    },
    onSuccess: async (pendientes) => {
      const listas = fotos.length - pendientes.length
      if (listas > 0) toast.success(`${listas === 1 ? 'Se agregó' : 'Se agregaron'} ${plural(listas, 'foto')}`)
      await queryClient.invalidateQueries({ queryKey: ['catalogo-fotos'] })
      // Quedan solo las que fallaron, para reintentar sin repetir las demás.
      if (pendientes.length === 0) onCerrar()
      else setFotos(pendientes)
    },
  })
  const subiendo = subir.isPending
  const fallaron = fotos.filter((f) => f.error).length

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !subiendo && onCerrar()}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Subir varias fotos</DialogTitle>
          <DialogDescription>{modelo.trim()
              ? 'El nombre de cada archivo se usa como color, por ejemplo “01_BLACK.jpg”. Puedes corregirlo en la lista.'
              : 'El nombre de cada archivo se usa como modelo, por ejemplo “5003.jpg”. Si todas son de un mismo modelo, escríbelo abajo.'}</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            subir.mutate()
          }}
        >
          <fieldset disabled={subiendo} className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Tipo de producto">
                {(a) => (
                  <NativeSelect {...a} className="h-11" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                    {TIPOS_PRODUCTO.map((t) => (
                      <NativeSelectOption key={t} value={t}>
                        {t}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </Campo>
              <Campo etiqueta="Marca (opcional)">
                {(a) => (
                  <Input
                    {...a}
                    autoComplete="off"
                    maxLength={40}
                    placeholder="Ej. Kamel o Yupoong"
                    className="h-11"
                    value={prefijo}
                    onChange={(e) => setPrefijo(e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Modelo (opcional)" ayuda="Solo si todas son del mismo.">
                {(a) => (
                  <Input
                    {...a}
                    autoComplete="off"
                    maxLength={60}
                    placeholder="Ej. 5003"
                    className="h-11"
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                  />
                )}
              </Campo>
            </div>
            <Button type="button" variant="outline" className="h-14 w-full" onClick={() => campo.current?.click()}>
              <Images aria-hidden />
              {fotos.length === 0 ? 'Elegir fotos' : 'Agregar más fotos'}
            </Button>
            <input
              ref={campo}
              type="file"
              multiple
              hidden
              aria-label="Elegir fotos"
              accept={ACEPTA.foto}
              onChange={(e) => {
                const archivos = [...(e.target.files ?? [])]
                e.target.value = ''
                agregar(archivos)
              }}
            />
          </fieldset>

          {rechazadas.length > 0 && (
            <p className="text-sm break-words text-muted-foreground">
              Se {rechazadas.length === 1 ? 'omitió 1 archivo que no es' : `omitieron ${rechazadas.length} archivos que no son`} foto
              (PNG, JPG o WebP): {rechazadas.slice(0, 3).join(', ')}
              {rechazadas.length > 3 && '…'}
            </p>
          )}

          {subiendo ? (
            <div className="space-y-2" role="status">
              <p className="font-medium">
                Subiendo {van} de {fotos.length}…
              </p>
              <progress aria-label="Avance" className="h-3 w-full overflow-hidden rounded-full bg-muted accent-primary [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary" value={van - 1} max={fotos.length} />
            </div>
          ) : (
            fotos.length > 0 && (
              <ul aria-label="Fotos elegidas" className="max-h-72 divide-y overflow-y-auto rounded-md border">
                {fotos.map((f) => {
                  const datos = datosDeArchivo(f, prefijo, modelo)
                  return (
                    <li key={f.id} className="flex items-center gap-3 p-2">
                      <FotoLocal foto={f.archivo} className="size-12 shrink-0" />
                      <div className="min-w-0 flex-1 space-y-1 text-sm break-words sm:flex sm:items-center sm:gap-3 sm:space-y-0">
                        <span className="block min-w-0 sm:flex-1">
                          {datos.nombre}
                          {f.error && <span className="block text-red-700">{f.error}</span>}
                        </span>
                        <Input
                          aria-label={`Color de ${f.archivo.name} (opcional)`}
                          placeholder="Color (opcional)"
                          autoComplete="off"
                          maxLength={MAX_COLOR}
                          className="h-11 uppercase placeholder:normal-case sm:w-48"
                          value={f.color ?? datos.color ?? ''}
                          onChange={(e) => setFotos(fotos.map((x) => (x.id === f.id ? { ...x, color: e.target.value } : x)))}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="size-11"
                        aria-label={`Quitar ${f.archivo.name}`}
                        onClick={() => setFotos(fotos.filter((x) => x.id !== f.id))}
                      >
                        <X aria-hidden />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )
          )}

          <MensajeError mensaje={!subiendo && fallaron > 0 ? `No se pudieron subir ${plural(fallaron, 'foto')}. Inténtalo de nuevo` : null} />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12" disabled={subiendo} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="h-12" disabled={subiendo || fotos.length === 0}>
              {subiendo ? 'Subiendo…' : fotos.length > 0 ? `Subir ${plural(fotos.length, 'foto')}` : 'Subir fotos'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
