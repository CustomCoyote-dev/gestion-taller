import { Document, Image, Page, Text, View } from '@react-pdf/renderer'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { textoFaltantes } from '@/lib/nombres'
import { TALLER } from '@/lib/taller-info'
import { plural } from '@/lib/texto'
import { TITULO_PARAMETROS } from '@/pages/boveda/parametros'
import { COLOR, Dato, Diagrama, DistintivoEtiqueta, e, Imagen, Tabla, TablaNombres, TablaTallas } from '@/pages/documentos/comun'
import type { DatosProduccion, PartidaProduccion, UbicacionProduccion } from '@/pages/documentos/datos'

const CASILLAS = [
  'Primera pieza verificada',
  'Producción completa',
  'Limpieza / Control de calidad',
  'Contado y empacado',
]

/** Documento B: hoja del taller. Sus tipos no admiten precios ni datos fiscales. */
export function HojaProduccion({ datos: d }: { datos: DatosProduccion }) {
  const vigencia = `Impreso: ${d.impresoEn} · Última modificación: ${d.modificadoEn} · v${d.version}`
  return (
    <Document title={`${d.folio} - Hoja de producción v${d.version}`} author={TALLER.nombre} language="es-MX">
      <Page size="LETTER" style={[e.pagina, { fontSize: 11 }]}>
        <View style={[e.fila, { gap: 12 }]}>
          <View style={[e.crece, { gap: 6 }]}>
            <View style={[e.fila, { gap: 6, alignItems: 'center' }]}>
              {d.logo && <Image src={d.logo} style={{ width: 18, height: 18 }} />}
              <Text style={e.gris}>Hoja de producción · {TALLER.nombre}</Text>
            </View>
            <Text style={[e.negrita, { fontSize: 58, lineHeight: 1 }]}>{d.folio}</Text>
            <Text style={[e.negrita, { fontSize: 14 }]}>{d.cliente}</Text>
            <View style={[e.fila, { gap: 8, alignItems: 'stretch' }]}>
              <View style={{ backgroundColor: '#000000', color: '#ffffff', paddingVertical: 6, paddingHorizontal: 10 }}>
                <Text style={{ fontSize: 9 }}>FECHA DE ENTREGA</Text>
                <Text style={[e.negrita, { fontSize: 18 }]}>{d.fechaCompromiso}</Text>
              </View>
              <View
                style={{
                  borderWidth: 2,
                  paddingVertical: 4,
                  paddingHorizontal: 10,
                  ...(d.urgente && { borderColor: COLOR.rojo, color: COLOR.rojo }),
                }}
              >
                <Text style={{ fontSize: 9 }}>PRIORIDAD</Text>
                <Text style={[e.negrita, { fontSize: 18 }]}>{d.prioridad.toUpperCase()}</Text>
              </View>
            </View>
          </View>
          <View style={{ width: 132, alignItems: 'center' }}>
            <Image src={d.qr} style={{ width: 132, height: 132 }} />
            <Text style={[e.chico, { textAlign: 'center' }]}>Escanea para abrir la orden viva</Text>
            {/* Para confirmar en papel que apunta al sitio correcto. */}
            <Text style={{ fontSize: 6.5, textAlign: 'center' }}>{new URL(d.urlQr).host}</Text>
          </View>
        </View>

        <View style={{ marginTop: 8, padding: 6, backgroundColor: COLOR.suave }}>
          <Text style={e.negrita}>{vigencia}</Text>
          <Text style={{ fontSize: 9 }}>
            Estado al imprimir: {d.estado}. La orden en la app es la que manda: escanea el QR antes de empezar.
          </Text>
        </View>
        {d.alto && <Alerta>{d.alto}</Alerta>}
        {d.cambiosPendientes && <Alerta>MODIFICADO: hay cambios por revisar en la app</Alerta>}
        {d.cambiosAceptados.length > 0 && (
          <View style={{ marginTop: 6, padding: 6, borderWidth: 2, gap: 2 }}>
            <Text style={e.negrita}>CAMBIOS ACEPTADOS — mandan sobre lo que dice abajo</Text>
            {d.cambiosAceptados.map((c) => (
              <Text key={c.id}>
                {c.fecha}: {c.texto}
              </Text>
            ))}
          </View>
        )}

        {d.partidas.map((p, i) => (
          <Partida key={p.id} partida={p} numero={i + 1} />
        ))}

        <View style={{ marginTop: 14, borderWidth: 1.5, padding: 10, gap: 8 }} wrap={false}>
          <Text style={e.negrita}>Control de {d.folio}</Text>
          <View style={[e.fila, { flexWrap: 'wrap', rowGap: 10 }]}>
            {CASILLAS.map((casilla) => (
              <View key={casilla} style={[e.fila, { width: '50%', gap: 8, alignItems: 'center' }]}>
                <View style={{ width: 18, height: 18, borderWidth: 1.5 }} />
                <Text style={{ fontSize: 12 }}>{casilla}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={e.pie} fixed>
          <Text>
            {d.folio} · {vigencia}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

function Alerta({ children }: { children: string }) {
  return (
    <Text
      style={[
        e.negrita,
        { marginTop: 6, padding: 6, borderWidth: 2, borderColor: COLOR.rojo, color: COLOR.rojo, fontSize: 13, textAlign: 'center' },
      ]}
    >
      {children}
    </Text>
  )
}

function Partida({ partida: p, numero }: { partida: PartidaProduccion; numero: number }) {
  return (
    <View style={e.partida}>
      <View style={[e.fila, { gap: 10 }]} wrap={false}>
        <Imagen imagen={p.foto} ancho={100} alto={100} />
        <View style={[e.crece, { gap: 4 }]}>
          <Text style={[e.negrita, { fontSize: 15 }]}>
            {numero}. {p.producto} · {ETIQUETA_SERVICIO[p.servicio].toUpperCase()}
          </Text>
          {p.marca && (
            <Text>
              Marca: <Text style={e.negrita}>{p.marca}</Text>
            </Text>
          )}
          {p.descripcion && <Text>{p.descripcion}</Text>}
          <Text style={[e.negrita, { fontSize: 14 }]}>Total a contar: {plural(p.piezas, 'pieza')}</Text>
          <Dato nombre="Operario">
            <Text style={e.negrita}>{p.operario ?? 'Sin asignar'}</Text>
          </Dato>
          <Dato nombre="Mercancía">
            {p.origen} · {p.recepcion}
          </Dato>
        </View>
        <Diagrama diagrama={p.diagrama} fuera={p.fueraDelDibujo} ancho={214} />
      </View>
      {p.desglose && <TablaTallas desglose={p.desglose} tamano={12} />}
      {p.nombres.length > 0 && !p.ubicaciones.some((u) => u.tipo === 'nombres') && (
        <>
          <TablaNombres nombres={p.nombres} tamano={12} />
          <Text style={[e.negrita, { color: COLOR.rojo }]}>Falta decir dónde van los nombres. Pregunta al encargado.</Text>
        </>
      )}
      {p.notasRecepcion && (
        <Text>
          <Text style={e.negrita}>Notas de recepción: </Text>
          {p.notasRecepcion}
        </Text>
      )}
      {p.ubicaciones.length === 0 && (
        <Text style={[e.negrita, { color: COLOR.rojo }]}>Sin ubicaciones capturadas. Pregunta al encargado.</Text>
      )}
      {p.ubicaciones.map((u, i) => {
        if (u.tipo === 'nombres') return <UbicacionNombres key={i} ubicacion={u} numero={i + 1} partida={p} />
        if (u.tipo === 'etiqueta') return <UbicacionEtiqueta key={i} ubicacion={u} numero={i + 1} />
        return <Ubicacion key={i} ubicacion={u} numero={i + 1} servicio={p.servicio} />
      })}
    </View>
  )
}

type PropsUbicacion = { ubicacion: UbicacionProduccion; numero: number }

function UbicacionEtiqueta({ ubicacion: u, numero }: PropsUbicacion) {
  return (
    <View style={[e.fila, { borderTopWidth: 1, borderColor: COLOR.linea, paddingTop: 7, gap: 10 }]} wrap={false}>
      {'src' in u.imagen && <Imagen imagen={u.imagen} ancho={150} alto={110} />}
      <View style={[e.crece, { gap: 3 }]}>
        <Text style={[e.negrita, { fontSize: 13 }]}>
          {numero}. {u.ubicacion}
        </Text>
        <DistintivoEtiqueta tamano={13} />
        <Text>
          <Text style={[e.negrita, { fontSize: 16 }]}>{u.medidas ?? 'Sin medidas'}</Text>
          {u.ordenMedidas}
        </Text>
        <Text>
          <Text style={e.negrita}>Cómo es y cómo se cose: </Text>
          {u.instrucciones ?? 'Sin capturar. Pregunta al encargado.'}
        </Text>
      </View>
    </View>
  )
}

function UbicacionNombres({ ubicacion: u, numero, partida: p }: PropsUbicacion & { partida: PartidaProduccion }) {
  return (
    <View style={{ borderTopWidth: 1, borderColor: COLOR.linea, paddingTop: 7, gap: 6 }}>
      <View style={{ gap: 3 }} wrap={false}>
        <Text style={[e.negrita, { fontSize: 13 }]}>
          {numero}. {u.ubicacion}: nombres
        </Text>
        <Text>
          <Text style={[e.negrita, { fontSize: 16 }]}>{u.medidas ?? 'Sin medidas'}</Text>
          {u.ordenMedidas}
        </Text>
        <Dato nombre="Letra e hilo">{u.instrucciones ?? 'Sin capturar'}</Dato>
        {p.nombresFaltantes > 0 && (
          <Text style={[e.negrita, { color: COLOR.rojo }]}>
            {textoFaltantes(p.nombresFaltantes).toUpperCase()} POR RECIBIR. No terminar sin la lista completa.
          </Text>
        )}
      </View>
      <TablaNombres nombres={p.nombres} ubicacion={u.ubicacion} tamano={12} />
    </View>
  )
}

function Ubicacion({ ubicacion: u, numero, servicio }: PropsUbicacion & { servicio: PartidaProduccion['servicio'] }) {
  const bordado = servicio === 'bordado'
  return (
    <View style={{ borderTopWidth: 1, borderColor: COLOR.linea, paddingTop: 7, gap: 6 }}>
      <View style={[e.fila, { gap: 10 }]} wrap={false}>
        <Imagen imagen={u.imagen} ancho={150} alto={110} />
        <View style={[e.crece, { gap: 3 }]}>
          <Text style={[e.negrita, { fontSize: 13 }]}>
            {numero}. {u.ubicacion}
          </Text>
          <Text>
            <Text style={[e.negrita, { fontSize: 16 }]}>{u.medidas ?? 'Sin medidas'}</Text>
            {u.ordenMedidas}
          </Text>
          <Dato nombre="Diseño">{u.diseno ?? 'Sin diseño'}</Dato>
          {u.archivo ? (
            <>
              <Text style={e.gris}>
                {bordado ? 'Archivo de bordado' : 'Vector'} vigente (v{u.archivo.version}):
              </Text>
              <NombreExacto nombre={u.archivo.nombre} />
            </>
          ) : (
            <Text style={[e.negrita, { color: COLOR.rojo }]}>SIN ARCHIVO VIGENTE. No empezar: avisa al encargado.</Text>
          )}
          {u.medidasArchivo && <Dato nombre="Medida del archivo">{u.medidasArchivo}</Dato>}
          {bordado && u.archivo && (
            <Dato nombre="Puntadas">{u.puntadas === null ? 'Sin capturar' : u.puntadas.toLocaleString('es-MX')}</Dato>
          )}
        </View>
      </View>

      {u.instrucciones && (
        <Text>
          <Text style={e.negrita}>Instrucciones / estabilizador: </Text>
          {u.instrucciones}
        </Text>
      )}
      {u.notasTecnicas && (
        <Text>
          <Text style={e.negrita}>Notas técnicas: </Text>
          {u.notasTecnicas}
        </Text>
      )}
      {bordado && u.hilos.length > 0 && (
        <View style={{ gap: 3 }} wrap={u.hilos.length > 20}>
          <Text style={e.negrita} minPresenceAhead={40}>
            Secuencia de hilos
          </Text>
          <Tabla
            tamano={11}
            columnas={['Orden', 'Marca', 'Código', 'Color']}
            anchos={[1, 3, 2, 4]}
            filas={u.hilos.map((h) => [String(h.orden), h.marca || '—', h.codigo || '—', h.color || '—'])}
          />
        </View>
      )}
      {bordado && u.archivo && u.hilos.length === 0 && <Text style={e.negrita}>Secuencia de hilos sin capturar</Text>}
      {servicio !== 'bordado' && u.parametros.length > 0 && (
        <View style={{ gap: 3 }} wrap={false}>
          <Text style={e.negrita}>{TITULO_PARAMETROS[servicio]}</Text>
          <Tabla
            tamano={11}
            columnas={u.parametros.map((p) => p.etiqueta)}
            anchos={u.parametros.map(() => 1)}
            filas={[u.parametros.map((p) => p.valor)]}
          />
        </View>
      )}
      {!bordado && u.archivo && u.parametros.length === 0 && (
        <Text style={e.negrita}>
          {servicio === 'vinil' ? 'Tipo y color de vinil sin capturar' : 'Parámetros de la máquina sin capturar'}
        </Text>
      )}
    </View>
  )
}

/**
 * En trozos que saltan de renglón: al partir un texto normal se imprimiría un
 * guion que el archivo no tiene. Con espacios duros, porque los normales se
 * pierden en la orilla de cada trozo.
 */
function NombreExacto({ nombre }: { nombre: string }) {
  return (
    <View style={[e.fila, e.negrita, { flexWrap: 'wrap' }]}>
      {(nombre.replaceAll(' ', '\u00a0').match(/.{1,12}/gsu) ?? []).map((trozo, i) => (
        <Text key={i}>{trozo}</Text>
      ))}
    </View>
  )
}
