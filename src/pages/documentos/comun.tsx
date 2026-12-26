import { Font, Image, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import { tonoDe } from '@/lib/colores'
import { NOTA_FALTA, tablaNombres } from '@/lib/nombres'
import type { DiagramaPdf } from '@/pages/documentos/diagrama'
import type { Desglose } from '@/pages/documentos/datos'
import type { ImagenPdf } from '@/pages/documentos/imagenes'
import type { NombreLista } from '@/types/database'

// La librería separa sílabas en inglés: aquí las palabras quedan enteras y solo
// se parten las que no cabrían en un renglón.
Font.registerHyphenationCallback((palabra) => (palabra.length > 40 ? (palabra.match(/.{1,20}/gsu) ?? []) : [palabra]))

export const COLOR = { marca: '#1e3a5f', linea: '#94a3b8', suave: '#f1f5f9', gris: '#475569', rojo: '#b91c1c' }

export const e = StyleSheet.create({
  pagina: { paddingTop: 30, paddingHorizontal: 34, paddingBottom: 44, fontFamily: 'Helvetica', fontSize: 10 },
  fila: { flexDirection: 'row' },
  crece: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  negrita: { fontFamily: 'Helvetica-Bold' },
  gris: { color: COLOR.gris },
  chico: { fontSize: 8 },
  partida: { borderWidth: 1, borderColor: COLOR.linea, borderRadius: 4, marginTop: 10, padding: 8, gap: 7 },
  pie: {
    position: 'absolute',
    left: 34,
    right: 34,
    bottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: COLOR.gris,
  },
  celda: { paddingVertical: 3, paddingHorizontal: 5 },
})

/** Hasta aquí una tabla cabe en una hoja y no se parte entre dos. */
const MAX_SIN_PARTIR = 20

export function Imagen({ imagen, ancho, alto }: { imagen: ImagenPdf; ancho: number; alto: number }) {
  return (
    <View
      style={{
        width: ancho,
        height: alto,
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
export function Diagrama({ diagrama: d, fuera, ancho }: { diagrama: DiagramaPdf | null; fuera: string | null; ancho: number }) {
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
}: {
  columnas: string[]
  filas: string[][]
  anchos: number[]
  /** Desde esta columna, los números van alineados a la derecha. */
  derechaDesde?: number
  tamano?: number
  /** Tono que se dibuja antes de la primera columna de cada renglón. */
  muestras?: (string | null)[]
}) {
  const celda = (i: number) => [
    e.celda,
    { flexGrow: anchos[i], flexShrink: 1, flexBasis: 0, textAlign: i >= derechaDesde ? ('right' as const) : ('left' as const) },
  ]
  return (
    <View style={{ borderWidth: 0.5, borderColor: COLOR.linea, fontSize: tamano }} wrap={filas.length > MAX_SIN_PARTIR}>
      <View style={[e.fila, e.negrita, { backgroundColor: COLOR.suave }]} wrap={false} minPresenceAhead={20}>
        {columnas.map((c, i) => (
          <Text key={i} style={celda(i)}>
            {c}
          </Text>
        ))}
      </View>
      {filas.map((fila, f) => (
        <View key={f} style={[e.fila, { borderTopWidth: 0.5, borderColor: COLOR.linea }]} wrap={false}>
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
      ))}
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

export function TablaNombres({
  nombres,
  ubicacion,
  tamano,
}: {
  nombres: NombreLista[]
  /** Dónde van los que no dicen otra cosa. */
  ubicacion?: string
  tamano?: number
}) {
  if (nombres.length === 0) return null
  const { columnas, filas } = tablaNombres(nombres, ubicacion)
  const ANCHOS: Record<string, number> = { '#': 0.6, 'Nombre o texto': 5, Talla: 1.5, Color: 2.5, Dónde: 2.5 }
  return (
    <View style={{ gap: 3 }}>
      <Text style={e.negrita} minPresenceAhead={40}>
        Lista de nombres ({nombres.length})
      </Text>
      <Tabla tamano={tamano} columnas={columnas} anchos={columnas.map((c) => ANCHOS[c])} filas={filas} />
      {nombres.some((n) => n.falta) && <Text style={e.negrita}>{NOTA_FALTA}</Text>}
    </View>
  )
}
