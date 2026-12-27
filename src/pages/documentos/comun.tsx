import { Circle, Font, Image, Path, pdf, Rect, StyleSheet, Svg, Text, View, type DocumentProps } from '@react-pdf/renderer'
import { createContext, use, type ReactElement, type ReactNode } from 'react'
import { tonoDe } from '@/lib/colores'
import { FORMA_ETIQUETA, tonoUbicacion } from '@/lib/colores-ubicacion'
import { NOTA_FALTA, tablaNombres } from '@/lib/nombres'
import type { DiagramaPdf } from '@/pages/documentos/diagrama'
import type { Desglose } from '@/pages/documentos/datos'
import type { ImagenPdf } from '@/pages/documentos/imagenes'
import type { NombreLista, TipoUbicacion } from '@/types/database'

// La librería separa sílabas en inglés: aquí las palabras quedan enteras y solo
// se parten las que no cabrían en un renglón.
Font.registerHyphenationCallback((palabra) => (palabra.length > 40 ? (palabra.match(/.{1,20}/gsu) ?? []) : [palabra]))

export const COLOR = { marca: '#1e3a5f', linea: '#94a3b8', suave: '#f1f5f9', gris: '#475569', rojo: '#b91c1c' }

export const e = StyleSheet.create({
  pagina: { paddingTop: 26, paddingHorizontal: 34, paddingBottom: 38, fontFamily: 'Helvetica', fontSize: 10 },
  fila: { flexDirection: 'row' },
  crece: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  negrita: { fontFamily: 'Helvetica-Bold' },
  gris: { color: COLOR.gris },
  chico: { fontSize: 8 },
  partida: { borderWidth: 1, borderColor: COLOR.linea, borderRadius: 4, marginTop: 8, padding: 7, gap: 6 },
  pie: {
    position: 'absolute',
    left: 34,
    right: 34,
    bottom: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: COLOR.gris,
  },
  celda: { paddingVertical: 3, paddingHorizontal: 5 },
})

/** Un poco menos de aire en tablas e imágenes, para no gastar una hoja más. */
const Apretada = createContext(false)

export type PropsHoja = { apretada: boolean; onPaginas: (total: number) => void }

/** Usa la versión apretada solo si ahorra una hoja: la última suele traer apenas la firma o el control. */
export async function crearPdf(hoja: (props: PropsHoja) => ReactElement<DocumentProps>): Promise<Blob> {
  const generar = async (apretada: boolean) => {
    let paginas = 0
    const archivo = await pdf(hoja({ apretada, onPaginas: (total) => (paginas = total) })).toBlob()
    return { archivo, paginas }
  }
  const normal = await generar(false)
  if (normal.paginas < 2) return normal.archivo
  const apretada = await generar(true)
  return apretada.paginas < normal.paginas ? apretada.archivo : normal.archivo
}

export function Contenido({ apretada, children }: { apretada: boolean; children: ReactNode }) {
  return <Apretada value={apretada}>{children}</Apretada>
}

/** Hasta aquí una tabla no se parte entre dos hojas. */
const MAX_SIN_PARTIR = 20
/** Renglones que siempre van junto al título, y los que nunca quedan solos al final. */
const PRIMERAS = 4
const ULTIMAS = 3

export function Imagen({ imagen, ancho, alto }: { imagen: ImagenPdf; ancho: number; alto: number }) {
  const escala = use(Apretada) ? 0.8 : 1
  return (
    <View
      style={{
        width: ancho * escala,
        height: alto * escala,
        flexShrink: 0,
        borderWidth: 0.5,
        borderColor: COLOR.linea,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 2,
      }}
    >
      {'src' in imagen ? (
        <Image src={imagen.src} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      ) : (
        <Text style={[e.chico, e.gris, { textAlign: 'center' }]}>{imagen.falta}</Text>
      )}
    </View>
  )
}

/** Dibujo del producto con sus ubicaciones numeradas. */
export function Diagrama({ diagrama: d, fuera, ancho: normal }: { diagrama: DiagramaPdf | null; fuera: string | null; ancho: number }) {
  const ancho = use(Apretada) ? normal * 0.85 : normal
  if (!d) return null
  return (
    <View style={{ width: ancho, flexShrink: 0, gap: 2 }}>
      <Image
        src={d.src}
        style={{ width: ancho, height: ancho * d.proporcion, borderWidth: 0.5, borderColor: COLOR.linea, objectFit: 'contain' }}
      />
      {fuera && <Text style={e.chico}>{fuera}</Text>}
    </View>
  )
}

/** Número y ubicación, con el mismo color y forma que en el dibujo. */
export function TituloUbicacion({ numero, tipo, tamano, children }: { numero: number; tipo: TipoUbicacion; tamano: number; children: ReactNode }) {
  const alto = tamano * 1.5
  const estilo = { fill: tonoUbicacion(numero).fuerte }
  return (
    <View style={[e.fila, { gap: 5, alignItems: 'center' }]}>
      <View style={{ width: (alto * 32) / 26, height: alto, alignItems: 'center', justifyContent: 'center' }}>
        <Svg viewBox="-15 -13 32 26" style={{ position: 'absolute', top: 0, left: 0, width: (alto * 32) / 26, height: alto }}>
          {tipo === 'diseno' && <Circle cx={0} cy={0} r={12} {...estilo} />}
          {tipo === 'nombres' && <Rect x={-11.5} y={-11.5} width={23} height={23} rx={3} {...estilo} />}
          {tipo === 'etiqueta' && <Path d={FORMA_ETIQUETA} {...estilo} />}
        </Svg>
        {/* El centro de la forma no es el del recuadro: la etiqueta termina en punta. */}
        <Text style={[e.negrita, { fontSize: tamano * 0.9, lineHeight: 1, color: '#ffffff', marginRight: alto * 0.08 }]}>{numero}</Text>
      </View>
      <Text style={[e.negrita, e.crece, { fontSize: tamano }]}>{children}</Text>
    </View>
  )
}

/** Fondo negro: resalta también en una impresión en blanco y negro. */
export function DistintivoEtiqueta({ tamano = 10 }: { tamano?: number }) {
  return (
    <Text
      style={[
        e.negrita,
        { alignSelf: 'flex-start', fontSize: tamano, backgroundColor: '#000000', color: '#ffffff', paddingVertical: 2, paddingHorizontal: 6 },
      ]}
    >
      ETIQUETA COSIDA
    </Text>
  )
}

export function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <Text>
      <Text style={e.gris}>{nombre}: </Text>
      {children}
    </Text>
  )
}

/** Tabla simple con encabezado. `anchos` son proporciones. */
export function Tabla({
  columnas,
  filas,
  anchos,
  derechaDesde = Infinity,
  tamano = 9,
  muestras,
  encabezado,
  nota,
  sinPartir = MAX_SIN_PARTIR,
}: {
  columnas: string[]
  filas: string[][]
  anchos: number[]
  /** Desde esta columna, los números van alineados a la derecha. */
  derechaDesde?: number
  tamano?: number
  /** Tono que se dibuja antes de la primera columna de cada renglón. */
  muestras?: (string | null)[]
  /** Título y lo que deba quedar en la misma hoja que los primeros renglones. */
  encabezado?: ReactNode
  /** Aclaración al pie. */
  nota?: ReactNode
  /** Con más renglones que estos, la tabla puede seguir en la hoja siguiente. */
  sinPartir?: number
}) {
  const apretada = use(Apretada)
  const celda = (i: number) => [
    e.celda,
    ...(apretada ? [{ paddingVertical: 1.5 }] : []),
    { flexGrow: anchos[i], flexShrink: 1, flexBasis: 0, textAlign: i >= derechaDesde ? ('right' as const) : ('left' as const) },
  ]
  const titulos = (
    <View style={[e.fila, e.negrita, { backgroundColor: COLOR.suave, borderWidth: 0.5, borderColor: COLOR.linea }]}>
      {columnas.map((c, i) => (
        <Text key={i} style={celda(i)}>
          {c}
        </Text>
      ))}
    </View>
  )
  const renglon = (fila: string[], f: number) => (
    <View key={f} style={[e.fila, { borderWidth: 0.5, borderTopWidth: 0, borderColor: COLOR.linea }]} wrap={false}>
      {fila.map((valor, i) => (
        <View key={i} style={[...celda(i), e.fila, { alignItems: 'center', gap: 4 }]}>
          {i === 0 && muestras?.[f] && (
            <View
              style={{ width: tamano, height: tamano, borderRadius: tamano / 2, borderWidth: 0.5, borderColor: COLOR.gris, backgroundColor: muestras[f] }}
            />
          )}
          <Text style={e.crece}>{valor}</Text>
        </View>
      ))}
    </View>
  )
  // Los renglones que no se separan van en un bloque: con `minPresenceAhead`, el título se quedaba en la hoja anterior.
  // La tabla debe ir directamente en su recuadro: con otro bloque en medio, la librería la encima en lugar de pasarla de hoja.
  const parte = filas.length > Math.max(sinPartir, PRIMERAS + ULTIMAS)
  const inicio = parte ? PRIMERAS : filas.length
  const fin = parte ? filas.length - ULTIMAS : filas.length
  return (
    <View style={{ fontSize: tamano }} wrap={parte}>
      <View wrap={false}>
        {encabezado && <View style={{ gap: 3, marginBottom: 3 }}>{encabezado}</View>}
        {titulos}
        {filas.slice(0, inicio).map(renglon)}
        {!parte && nota}
      </View>
      {filas.slice(inicio, fin).map((fila, i) => renglon(fila, inicio + i))}
      {parte && (
        <View wrap={false}>
          {filas.slice(fin).map((fila, i) => renglon(fila, fin + i))}
          {nota}
        </View>
      )}
    </View>
  )
}

export function TablaTallas({ desglose: { tallas, filas }, tamano }: { desglose: Desglose; tamano?: number }) {
  return (
    <Tabla
      tamano={tamano}
      columnas={['Color', ...tallas, 'Total']}
      anchos={[4, ...tallas.map(() => 1.2), 1.5]}
      derechaDesde={1}
      muestras={filas.map((f) => tonoDe(f.color))}
      filas={filas.map((f) => [f.color, ...f.cantidades.map((n) => (n ? String(n) : '—')), String(f.total)])}
    />
  )
}

/** Larga: puede seguir en la hoja siguiente, pero nunca separada de su título. */
export function TablaNombres({
  nombres,
  ubicacion,
  tamano,
  encabezado,
}: {
  nombres: NombreLista[]
  /** Dónde van los que no dicen otra cosa. */
  ubicacion?: string
  tamano?: number
  /** Lo que describe la lista y debe quedar en la misma hoja. */
  encabezado?: ReactNode
}) {
  if (nombres.length === 0) return encabezado
  const { columnas, filas } = tablaNombres(nombres, ubicacion)
  const ANCHOS: Record<string, number> = { '#': 0.6, 'Nombre o texto': 5, Talla: 1.5, Color: 2.5, Dónde: 2.5 }
  return (
    <Tabla
      tamano={tamano}
      columnas={columnas}
      anchos={columnas.map((c) => ANCHOS[c])}
      filas={filas}
      sinPartir={10}
      encabezado={
        <>
          {encabezado}
          <Text style={e.negrita}>Lista de nombres ({nombres.length})</Text>
        </>
      }
      nota={nombres.some((n) => n.falta) && <Text style={[e.negrita, { marginTop: 3 }]}>{NOTA_FALTA}</Text>}
    />
  )
}
