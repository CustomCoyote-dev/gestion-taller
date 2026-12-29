import { extensionDe } from '@/lib/archivos'
import { colorMasCercano } from '@/lib/colores'

/**
 * Lee en el navegador lo que un archivo de bordado dice de sí mismo, para no
 * capturarlo a mano. Nunca impide subirlo: si algo no se entiende, queda `null`.
 */
export type HiloLeido = {
  /** Solo si la carta de colores es Madeira. */
  codigoMadeira: string | null
  /** El más parecido de la paleta. */
  color: string | null
}

export type DatosBordado = {
  puntadas: number | null
  /** En milímetros. */
  ancho: number | null
  alto: number | null
  /** Paradas de color: cambios + 1. */
  colores: number | null
  /** Uno por parada. Vacío en los .DST, que no guardan hilos. */
  hilos: HiloLeido[]
  /** La imagen que guarda Wilcom en el .EMB, o las puntadas del .DST dibujadas. */
  vistaPrevia: File | null
}

/** Un encabezado dañado no debe llenar la pantalla de renglones. */
const MAX_COLORES = 99

export async function leerBordado(archivo: File): Promise<DatosBordado | null> {
  try {
    const extension = extensionDe(archivo.name)
    if (extension === 'dst') return await leerDst(await archivo.arrayBuffer(), archivo.name)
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
const ENCABEZADO = 512

/**
 * Encabezado de texto: `LA:nombre`, `ST:puntadas`, `CO:cambios`, `±X:` y `±Y:` en décimas de milímetro.
 * Lo que venga en cero o dañado se toma de las puntadas.
 */
async function leerDst(datos: ArrayBuffer, nombre: string): Promise<DatosBordado | null> {
  // El nombre (16 letras) es libre: podría contener otra clave.
  const texto = new TextDecoder('latin1').decode(datos.slice(0, ENCABEZADO)).replace(/LA:[\s\S]{16}/, '')
  const campo = (clave: string) => {
    const hallado = new RegExp(`${clave}:\\s*-?\\s*(\\d+)(?=[\\s\\0\\x1a]|$)`).exec(texto)
    return hallado ? Number(hallado[1]) : undefined
  }
  const real = puntadasDst(new Uint8Array(datos, Math.min(ENCABEZADO, datos.byteLength)))
  const lado = (eje: 'X' | 'Y', medido: number | undefined) => {
    const [mas, menos] = [campo(`\\+${eje}`), campo(`-${eje}`)]
    // Un solo lado en cero también es sospechoso, pero sirve si no hay nada mejor.
    const total = mas && menos ? mas + menos : medido || (mas ?? 0) + (menos ?? 0)
    return unDecimal(total / 10)
  }
  const cambios = campo('CO') || (real?.cambios ?? campo('CO'))
  return conDatos({
    puntadas: positivo(campo('ST')) ?? positivo(real?.total),
    ancho: lado('X', real?.ancho),
    alto: lado('Y', real?.alto),
    colores: paradas(cambios === undefined ? undefined : cambios + 1),
    // El formato no guarda qué hilo lleva cada parada.
    hilos: [],
    vistaPrevia: real && (await dibujar(real, nombre).catch(() => null)),
  })
}

type PuntadasDst = {
  /** Como lo cuenta el encabezado: incluye saltos, cambios de color y el final. */
  total: number
  cambios: number
  /** Líneas cosidas sin interrupción: x, y, x, y… en décimas de milímetro, con Y hacia arriba. */
  tramos: { parada: number; puntos: number[] }[]
  izquierda: number
  arriba: number
  ancho: number
  alto: number
}

/** Tres bytes por movimiento, relativo al anterior. `null` si no llega al final (`00 00 F3`): está cortado o no es un .DST. */
function puntadasDst(b: Uint8Array): PuntadasDst | null {
  const tramos: PuntadasDst['tramos'] = []
  let [x, y, cambios, cosiendo] = [0, 0, 0, false]
  let [izquierda, derecha, abajo, arriba] = [Infinity, -Infinity, Infinity, -Infinity]
  const punto = (puntos: number[]) => {
    puntos.push(x, y)
    izquierda = Math.min(izquierda, x)
    derecha = Math.max(derecha, x)
    abajo = Math.min(abajo, y)
    arriba = Math.max(arriba, y)
  }
  for (let i = 0; i + 2 < b.length; i += 3) {
    const [b0, b1, b2] = [b[i], b[i + 1], b[i + 2]]
    if (b0 === 0 && b1 === 0 && b2 === 0xf3) {
      const hay = tramos.length > 0
      return {
        total: i / 3 + 1,
        cambios,
        tramos,
        izquierda,
        arriba,
        ancho: hay ? derecha - izquierda : 0,
        alto: hay ? arriba - abajo : 0,
      }
    }
    const cose = (b2 & 0xc0) === 0
    if (cose && !cosiendo) {
      tramos.push({ parada: cambios, puntos: [] })
      punto(tramos[tramos.length - 1].puntos)
    }
    cosiendo = cose
    // Cada bit suma o resta 1, 3, 9, 27 u 81.
    const bit = (byte: number, n: number) => (byte >> n) & 1
    x += bit(b0, 0) - bit(b0, 1) + 9 * (bit(b0, 2) - bit(b0, 3))
    x += 3 * (bit(b1, 0) - bit(b1, 1)) + 27 * (bit(b1, 2) - bit(b1, 3)) + 81 * (bit(b2, 2) - bit(b2, 3))
    y += bit(b0, 7) - bit(b0, 6) + 9 * (bit(b0, 5) - bit(b0, 4))
    y += 3 * (bit(b1, 7) - bit(b1, 6)) + 27 * (bit(b1, 5) - bit(b1, 4)) + 81 * (bit(b2, 5) - bit(b2, 4))
    if (cose) punto(tramos[tramos.length - 1].puntos)
    else if ((b2 & 0xc0) === 0xc0) cambios++
  }
  return null
}

const LADO_VISTA = 600
/** Parte de cada lado. Proporcional, para que la imagen conserve la proporción del bordado. */
const MARGEN = 0.04
/** Grosor de un hilo común, en décimas de milímetro. */
const GROSOR_HILO = 4

/** Colores inventados, solo para distinguir las paradas: separados en tono y oscuros sobre blanco. */
const colorDeParada = (n: number) => `hsl(${(220 + n * 137.508) % 360} 75% ${n % 2 ? 40 : 30}%)`

async function dibujar(p: PuntadasDst, nombre: string): Promise<File | null> {
  if (p.tramos.length === 0) return null
  const [ancho, alto] = [Math.max(p.ancho, GROSOR_HILO), Math.max(p.alto, GROSOR_HILO)]
  const escala = (LADO_VISTA * (1 - 2 * MARGEN)) / Math.max(ancho, alto)
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.max(1, Math.round((ancho * escala) / (1 - 2 * MARGEN)))
  lienzo.height = Math.max(1, Math.round((alto * escala) / (1 - 2 * MARGEN)))
  const c = lienzo.getContext('2d')
  if (!c) return null
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, lienzo.width, lienzo.height)
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = Math.max(1, GROSOR_HILO * escala)
  const [margenX, margenY] = [(lienzo.width - p.ancho * escala) / 2, (lienzo.height - p.alto * escala) / 2]
  for (const { parada, puntos } of p.tramos) {
    c.strokeStyle = colorDeParada(parada)
    c.beginPath()
    for (let i = 0; i < puntos.length; i += 2) {
      c.lineTo(margenX + (puntos[i] - p.izquierda) * escala, margenY + (p.arriba - puntos[i + 1]) * escala)
    }
    c.stroke()
  }
  const png = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/png'))
  return png && new File([png], `${nombre.replace(/\.[^.]+$/, '')}.png`, { type: 'image/png' })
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
  const p = ficha ? propiedades(ficha) : { numeros: new Map<string, number>(), textos: new Map<string, string>(), secuencia: null, mm: null }
  const medida = (clave: string) => {
    const valor = p.numeros.get(clave)
    return valor === undefined || p.mm === null ? null : unDecimal(valor * p.mm)
  }
  const hilos = (p.textos.get('threads') ?? '')
    .split('\n')
    .map((renglon) => renglon.split('\t'))
    .filter((c) => c.length >= 8)
    // [5]: código, [7]: carta de colores, [9]: color.
    .map((c) => hiloLeido(c[5], c[7], /^\d+$/.test(c[9] ?? '') ? Number(c[9]) : null))
  if (hilos.length === 0 && p.secuencia) hilos.push(...hilosDeSecuencia(p.secuencia))
  return conDatos({
    puntadas: positivo(p.numeros.get('number of stitches')),
    ancho: medida('design width'),
    alto: medida('design height'),
    colores: paradas(p.numeros.get('number of stops') ?? hilos.length),
    hilos,
    vistaPrevia: await vistaDe(flujos(VISTA), nombre).catch(() => null),
  })
}

/** Con otra carta ("Default", "Wilcom") el código no es de un hilo real. El color es un COLORREF de Windows: 0x00BBGGRR. */
function hiloLeido(codigo: string, carta: string, v: number | null): HiloLeido {
  return {
    codigoMadeira: /madeira/i.test(carta) && /^\d{4}$/.test(codigo.trim()) ? codigo.trim() : null,
    color: v === null || v > 0xffffff ? null : colorMasCercano(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff),
  }
}

/**
 * Las versiones anteriores de Wilcom no escriben `threads`, sino `sequence list`: 796 bytes
 * por parada, con el nombre en el 20, la carta en el 276, el código en el 532 y el color en el 792.
 */
const PARADA = 796

function hilosDeSecuencia(d: DataView): HiloLeido[] {
  if (d.byteLength % PARADA !== 0) return []
  const texto = (desde: number) =>
    new TextDecoder('windows-1252').decode(new Uint8Array(d.buffer, d.byteOffset + desde, 256)).replace(/\0[\s\S]*$/, '')
  return Array.from({ length: d.byteLength / PARADA }, (_, i) => i * PARADA).map((en) =>
    hiloLeido(texto(en + 532), texto(en + 276), d.getUint32(en + 792, true)),
  )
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
      // Cada versión de Wilcom puede escribirlos con otras mayúsculas.
      nombres.set(d.getUint32(q, true), texto(q + 8, largo).toLowerCase())
      q += 8 + largo
    }
  }

  const numeros = new Map<string, number>()
  const textos = new Map<string, string>()
  let secuencia: DataView | null = null
  let mm: number | null = null
  for (const [id, lugar] of lugares) {
    const nombre = nombres.get(id)
    if (id === 0 || !nombre) continue
    const tipo = d.getUint32(lugar, true)
    if (tipo === 3) numeros.set(nombre, d.getInt32(lugar + 4, true))
    else if (tipo === 5) numeros.set(nombre, d.getFloat64(lugar + 4, true))
    else if (tipo === 30) textos.set(nombre, texto(lugar + 8, d.getUint32(lugar + 4, true)))
    // El mismo texto en UTF-16: el largo cuenta letras, no bytes.
    else if (tipo === 31) {
      const letras = new Uint8Array(d.buffer, d.byteOffset + lugar + 8, d.getUint32(lugar + 4, true) * 2)
      textos.set(nombre, new TextDecoder('utf-16le').decode(letras).replace(/\0[\s\S]*$/, ''))
    } else if (tipo === 65 && nombre === 'sequence list') {
      secuencia = new DataView(d.buffer, d.byteOffset + lugar + 8, d.getUint32(lugar + 4, true))
    }
    // Bloque: [tamaño][milímetros por unidad][pulgadas por unidad]. Sin él no se adivinan medidas.
    else if (tipo === 65 && nombre === 'unit conversion info') {
      const [porMm, porPulgada] = [d.getFloat64(lugar + 8, true), d.getFloat64(lugar + 16, true)]
      if (porMm > 0 && Math.abs(porMm / porPulgada - 25.4) < 0.01) mm = porMm
    }
  }
  return { numeros, textos, secuencia, mm }
}
