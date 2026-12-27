import { extensionDe } from '@/lib/archivos'

/**
 * Lee en el navegador lo que un archivo de bordado dice de sí mismo, para no
 * capturarlo a mano. Nunca impide subirlo: si algo no se entiende, queda `null`.
 */
export type DatosBordado = {
  puntadas: number | null
  /** En milímetros. */
  ancho: number | null
  alto: number | null
  /** Paradas de color: cambios + 1. */
  colores: number | null
  /** Códigos Madeira por parada, cuando el archivo los trae. */
  codigosMadeira: (string | null)[]
  /** Solo .EMB: la imagen que guarda Wilcom. */
  vistaPrevia: File | null
}

/** Un encabezado dañado no debe llenar la pantalla de renglones. */
const MAX_COLORES = 99

export async function leerBordado(archivo: File): Promise<DatosBordado | null> {
  try {
    const extension = extensionDe(archivo.name)
    if (extension === 'dst') return leerDst(await archivo.slice(0, 512).arrayBuffer())
    if (extension === 'emb') return await leerEmb(await archivo.arrayBuffer(), archivo.name)
  } catch {
    // Archivo dañado o de una versión que no conocemos.
  }
  return null
}

const positivo = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : null)
const unDecimal = (n: number | null) => positivo(n === null ? undefined : Math.round(n * 10) / 10)
const paradas = (n: number | undefined) => (n !== undefined && n >= 1 && n <= MAX_COLORES ? n : null)

function conDatos(d: DatosBordado): DatosBordado | null {
  return d.puntadas || d.ancho || d.alto || d.vistaPrevia ? d : null
}

// --- .DST (Tajima) ---------------------------------------------------------------
/** Encabezado de texto: `LA:nombre`, `ST:puntadas`, `CO:cambios`, `±X:` y `±Y:` en décimas de milímetro. */
function leerDst(datos: ArrayBuffer): DatosBordado | null {
  // El nombre (16 letras) es libre: podría contener otra clave.
  const texto = new TextDecoder('latin1').decode(datos).replace(/LA:[\s\S]{16}/, '')
  const campo = (clave: string) => {
    const hallado = new RegExp(`${clave}:\\s*-?\\s*(\\d+)`).exec(texto)
    return hallado ? Number(hallado[1]) : undefined
  }
  const lado = (eje: 'X' | 'Y') => {
    const [mas, menos] = [campo(`\\+${eje}`), campo(`-${eje}`)]
    return mas === undefined || menos === undefined ? null : unDecimal((mas + menos) / 10)
  }
  const cambios = campo('CO')
  return conDatos({
    puntadas: positivo(campo('ST')),
    ancho: lado('X'),
    alto: lado('Y'),
    colores: paradas(cambios === undefined ? undefined : cambios + 1),
    codigosMadeira: [],
    vistaPrevia: null,
  })
}

// --- .EMB (Wilcom) ------------------------------------------------------------------
/*
 * Formato propietario, pero va dentro de un contenedor OLE de Microsoft con una
 * ficha de propiedades con nombre y una vista previa JPG. El bordado en sí no se lee.
 */
const FICHA = '\u0005WilcomDesignInformationDDD'
const VISTA = 'TRUEVIEW_ICON'

async function leerEmb(datos: ArrayBuffer, nombre: string): Promise<DatosBordado | null> {
  const flujos = abrirOle(new DataView(datos))
  const ficha = flujos(FICHA)
  const p = ficha ? propiedades(ficha) : { numeros: new Map<string, number>(), textos: new Map<string, string>(), mm: null }
  const medida = (clave: string) => {
    const valor = p.numeros.get(clave)
    return valor === undefined || p.mm === null ? null : unDecimal(valor * p.mm)
  }
  const hilos = (p.textos.get('threads') ?? '')
    .split('\n')
    .map((renglon) => renglon.split('\t'))
    .filter((c) => c.length >= 8)
  return conDatos({
    puntadas: positivo(p.numeros.get('number of stitches')),
    ancho: medida('design width'),
    alto: medida('design height'),
    colores: paradas(p.numeros.get('number of stops') ?? hilos.length),
    // [5]: código, [7]: carta de colores. Con la carta "Default" el código no es de un hilo real.
    codigosMadeira: hilos.map((c) => (/madeira/i.test(c[7]) && /^\d{4}$/.test(c[5].trim()) ? c[5].trim() : null)),
    vistaPrevia: await vistaDe(flujos(VISTA), nombre).catch(() => null),
  })
}

/** Cuatro bytes con el tamaño y, después, el JPG comprimido con zlib. */
async function vistaDe(flujo: DataView | null, nombre: string): Promise<File | null> {
  if (!flujo || typeof DecompressionStream === 'undefined') return null
  const comprimido = new Blob([flujo.buffer.slice(flujo.byteOffset + 4, flujo.byteOffset + flujo.byteLength) as ArrayBuffer])
  const jpg = await new Response(comprimido.stream().pipeThrough(new DecompressionStream('deflate'))).blob()
  const inicio = new Uint8Array(await jpg.slice(0, 3).arrayBuffer())
  if (inicio[0] !== 0xff || inicio[1] !== 0xd8 || inicio[2] !== 0xff) return null
  const imagen = new File([jpg], `${nombre.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' })
  // Si está dañada, falla aquí y no se ofrece.
  ;(await createImageBitmap(imagen)).close()
  return imagen
}

const FIN = 0xfffffffa

/** Contenedor OLE (MS-CFB). Devuelve una función que entrega cada flujo por su nombre. */
function abrirOle(v: DataView): (nombre: string) => DataView | null {
  if (v.getUint32(0) !== 0xd0cf11e0 || v.getUint32(4) !== 0xa1b11ae1) throw new Error('No es OLE')
  const sector = 1 << v.getUint16(30, true)
  const mini = 1 << v.getUint16(32, true)
  const corte = v.getUint32(56, true)
  const bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength)

  /** Junta los trozos de una cadena de sectores. El tope evita ciclos en archivos dañados. */
  function seguir(primero: number, tabla: number[], tamano: number, trozo: (n: number) => Uint8Array): DataView {
    const partes: Uint8Array[] = []
    for (let n = primero; n < FIN; n = tabla[n]) {
      if (n >= tabla.length || partes.length > tabla.length) throw new Error('Cadena rota')
      partes.push(trozo(n))
    }
    const salida = new Uint8Array(partes.length * tamano)
    partes.forEach((parte, i) => salida.set(parte, i * tamano))
    return new DataView(salida.buffer)
  }
  const numeros = (d: DataView) => Array.from({ length: d.byteLength >> 2 }, (_, i) => d.getUint32(i * 4, true))
  const deSector = (n: number) => bytes.subarray((n + 1) * sector, (n + 2) * sector)

  // Los primeros 109 sectores de la tabla van en el encabezado; los demás, encadenados.
  const indices = Array.from({ length: 109 }, (_, i) => v.getUint32(76 + i * 4, true))
  for (let n = v.getUint32(68, true), vueltas = 0; n < FIN && vueltas < 1000; vueltas++) {
    const trozo = deSector(n)
    const lista = numeros(new DataView(trozo.buffer, trozo.byteOffset, trozo.byteLength))
    n = lista.pop() ?? FIN
    indices.push(...lista)
  }
  const fat = indices
    .filter((n) => n < FIN)
    .flatMap((n) => {
      const trozo = deSector(n)
      return numeros(new DataView(trozo.buffer, trozo.byteOffset, trozo.byteLength))
    })

  const directorio = seguir(v.getUint32(48, true), fat, sector, deSector)
  const entradas = new Map<string, { inicio: number; tamano: number }>()
  let raiz = FIN
  for (let i = 0; i + 128 <= directorio.byteLength; i += 128) {
    const largo = Math.min(directorio.getUint16(i + 64, true), 64)
    if (largo < 2) continue
    const nombre = new TextDecoder('utf-16le').decode(new Uint8Array(directorio.buffer, i, largo - 2))
    const inicio = directorio.getUint32(i + 116, true)
    if (directorio.getUint8(i + 66) === 5) raiz = inicio
    else entradas.set(nombre, { inicio, tamano: directorio.getUint32(i + 120, true) })
  }
  const primeraMini = v.getUint32(60, true)
  const tablaMini = primeraMini < FIN ? numeros(seguir(primeraMini, fat, sector, deSector)) : []
  const bolsa = raiz < FIN ? new Uint8Array(seguir(raiz, fat, sector, deSector).buffer) : new Uint8Array()

  return (nombre) => {
    const e = entradas.get(nombre)
    if (!e || e.tamano === 0) return null
    const todo =
      e.tamano < corte
        ? seguir(e.inicio, tablaMini, mini, (n) => bolsa.subarray(n * mini, (n + 1) * mini))
        : seguir(e.inicio, fat, sector, deSector)
    return new DataView(todo.buffer, 0, Math.min(e.tamano, todo.byteLength))
  }
}

/** Conjunto de propiedades de Windows (MS-OLEPS) con su diccionario de nombres. */
function propiedades(d: DataView) {
  const base = d.getUint32(44, true)
  const total = Math.min(d.getUint32(base + 4, true), 500)
  const latin = new TextDecoder('windows-1252')
  const texto = (desde: number, largo: number) =>
    latin.decode(new Uint8Array(d.buffer, d.byteOffset + desde, largo)).replace(/\0[\s\S]*$/, '')

  const lugares = new Map<number, number>()
  for (let i = 0; i < total; i++) lugares.set(d.getUint32(base + 8 + i * 8, true), base + d.getUint32(base + 12 + i * 8, true))

  const nombres = new Map<number, string>()
  let q = lugares.get(0)
  if (q !== undefined) {
    const cuantos = Math.min(d.getUint32(q, true), 500)
    q += 4
    for (let i = 0; i < cuantos; i++) {
      const largo = d.getUint32(q + 4, true)
      nombres.set(d.getUint32(q, true), texto(q + 8, largo))
      q += 8 + largo
    }
  }

  const numeros = new Map<string, number>()
  const textos = new Map<string, string>()
  let mm: number | null = null
  for (const [id, lugar] of lugares) {
    const nombre = nombres.get(id)
    if (id === 0 || !nombre) continue
    const tipo = d.getUint32(lugar, true)
    if (tipo === 3) numeros.set(nombre, d.getInt32(lugar + 4, true))
    else if (tipo === 5) numeros.set(nombre, d.getFloat64(lugar + 4, true))
    else if (tipo === 30) textos.set(nombre, texto(lugar + 8, d.getUint32(lugar + 4, true)))
    // Bloque: [tamaño][milímetros por unidad][pulgadas por unidad]. Sin él no se adivinan medidas.
    else if (tipo === 65 && nombre === 'unit conversion info') {
      const [porMm, porPulgada] = [d.getFloat64(lugar + 8, true), d.getFloat64(lugar + 16, true)]
      if (porMm > 0 && Math.abs(porMm / porPulgada - 25.4) < 0.01) mm = porMm
    }
  }
  return { numeros, textos, mm }
}
