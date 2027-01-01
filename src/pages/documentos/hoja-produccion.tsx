import { Document, Image, Page, Text, View } from '@react-pdf/renderer'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { textoFaltantes } from '@/lib/nombres'
import { TALLER } from '@/lib/taller-info'
import { TITULO_PARAMETROS } from '@/pages/boveda/parametros'
import { COLOR, Contenido, Dato, Diagrama, DistintivoEtiqueta, e, Imagen, Tabla, TablaNombres, TablaTallas, TituloUbicacion, type PropsHoja } from '@/pages/documentos/comun'
import type { DatosProduccion, PartidaProduccion, UbicacionProduccion } from '@/pages/documentos/datos'

const CASILLAS = [
  'Producción completa',
  'Limpieza / Control de calidad',
  'Contado y empacado',
]

/** Documento B: hoja del taller. Sus tipos no admiten precios ni datos fiscales. */
export function HojaProduccion({ datos: d, apretada, onPaginas }: { datos: DatosProduccion } & PropsHoja) {
  const vigencia = `Impreso: ${d.impresoEn} · Última modificación: ${d.modificadoEn} · v${d.version}`
  return (
    <Document title={`${d.folio} - Hoja de producción v${d.version}`} author={TALLER.nombre} language="es-MX">
      <Page size="LETTER" style={[e.pagina, { fontSize: 11 }]}>
        <Contenido apretada={apretada}>
        <View style={[e.fila, { gap: 12 }]}>
          <View style={[e.crece, { gap: 5 }]}>
            <View style={[e.fila, { gap: 6, alignItems: 'center' }]}>
              {d.logo && <Image src={d.logo} style={{ width: 18, height: 18 }} />}
              <Text style={e.gris}>Hoja de producción · {TALLER.nombre}</Text>
            </View>
            <Text style={[e.negrita, { fontSize: 44, lineHeight: 1 }]}>{d.folio}</Text>
            <View>
              <Text style={[e.negrita, { fontSize: 14 }]}>{d.cliente}</Text>
              {d.contacto && <Text>{d.contacto}</Text>}
            </View>
            <View style={[e.fila, { gap: 8, alignItems: 'stretch' }]}>
              <View style={{ backgroundColor: '#000000', color: '#ffffff', paddingVertical: 6, paddingHorizontal: 10 }}>
                <Text style={{ fontSize: 9 }}>FECHA DE ENTREGA</Text>
                <Text style={[e.negrita, { fontSize: 18 }]}>{d.fechaCompromiso}</Text>
              </View>
              {d.urgente && (
                <View
                  style={{
                    borderWidth: 2,
                    borderColor: COLOR.rojo,
                    color: COLOR.rojo,
                    paddingHorizontal: 10,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={[e.negrita, { fontSize: 18 }]}>URGENTE</Text>
                </View>
              )}
            </View>
          </View>
          <View style={{ width: 112, alignItems: 'center' }}>
            <Image src={d.qr} style={{ width: 112, height: 112 }} />
            <Text style={[e.chico, { textAlign: 'center' }]}>Escanea para abrir la orden viva</Text>
            {/* Para confirmar en papel que apunta al sitio correcto. */}
            <Text style={{ fontSize: 6.5, textAlign: 'center' }}>{new URL(d.urlQr).host}</Text>
          </View>
        </View>

        <View style={{ marginTop: 6, padding: 5, backgroundColor: COLOR.suave }}>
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

        {/* En un renglón: así casi siempre cabe en la última hoja del trabajo. */}
        <View style={{ marginTop: 8, borderWidth: 1.5, paddingVertical: 6, paddingHorizontal: 8, gap: 5 }} wrap={false}>
          <Text style={e.negrita}>Control de {d.folio}</Text>
          <View style={[e.fila, { gap: 8 }]}>
            {[
              d.partidas.some((p) => p.revision === 'primera_pieza') && 'Primera pieza verificada',
              d.partidas.some((p) => p.revision === 'muestra') && 'Muestra aprobada',
              ...CASILLAS,
            ].filter((c) => c !== false).map((casilla) => (
              <View key={casilla} style={[e.fila, e.crece, { gap: 5, alignItems: 'center' }]}>
                <View style={{ width: 18, height: 18, flexShrink: 0, borderWidth: 1.5 }} />
                <Text style={[e.crece, { fontSize: 10 }]}>{casilla}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={e.pie} fixed>
          <Text>
            {d.folio} · {vigencia}
          </Text>
          <Text render={({ pageNumber, totalPages }) => {
              // La librería lo llama antes de repartir las hojas, sin el total.
              if (totalPages) onPaginas(totalPages)
              return `Página ${pageNumber} de ${totalPages}`
            }} />
        </View>
        </Contenido>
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

/** Lo más grande que quepa en su recuadro. */
const tamanoCantidad = (piezas: number) => [54, 54, 54, 48, 38, 30, 25][String(piezas).length] ?? 22

function Partida({ partida: p, numero }: { partida: PartidaProduccion; numero: number }) {
  // Con muchos colores, la tabla va aparte para que pueda seguir en otra hoja.
  const desgloseLargo = (p.desglose?.filas.length ?? 0) > 8
  return (
    <View style={e.partida}>
      <View style={[e.fila, { gap: 10 }]} wrap={false}>
        <View style={[e.crece, { gap: 7 }]}>
          {/* Lo primero que se busca: cuántas, de qué marca y de qué colores o tallas. */}
          <View style={[e.fila, { gap: 10 }]}>
            <View style={{ width: 100, flexShrink: 0, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingVertical: 5 }}>
              <Text style={[e.negrita, { fontSize: tamanoCantidad(p.piezas), lineHeight: 1 }]}>{p.piezas}</Text>
              <Text style={[e.negrita, { fontSize: 12, marginTop: 2 }]}>{p.piezas === 1 ? 'PIEZA' : 'PIEZAS'}</Text>
            </View>
            <View style={[e.crece, { gap: 4, justifyContent: 'center' }]}>
              <Text style={[e.negrita, { fontSize: 13 }]}>
                {numero}. {p.producto} · {ETIQUETA_SERVICIO[p.servicio].toUpperCase()}
              </Text>
              {p.marca && <Text style={[e.negrita, { fontSize: 22, lineHeight: 1.1 }]}>{p.marca}</Text>}
            </View>
          </View>
          {p.revision && (
            <Text style={[e.negrita, { fontSize: 12, color: COLOR.rojo }]}>
              {p.revision === 'muestra'
                ? 'HAZ PRIMERO UNA MUESTRA. No sigas hasta que el cliente la apruebe.'
                : 'HAZ PRIMERO UNA PIEZA. No sigas hasta revisarla.'}
            </Text>
          )}
          {p.desglose && !desgloseLargo && <TablaTallas desglose={p.desglose} tamano={12} />}
          <View style={[e.fila, { gap: 8 }]}>
            {'src' in p.foto && <Imagen imagen={p.foto} ancho={76} alto={76} />}
            <View style={[e.crece, { gap: 3 }]}>
              {p.descripcion && <Text>{p.descripcion}</Text>}
              <Dato nombre="Trabajan en el pedido">
                <Text style={e.negrita}>{p.participantes ?? '____________________'}</Text>
              </Dato>
              <Dato nombre="Mercancía">
                {p.origen} · {p.recepcion}
              </Dato>
              {p.notasRecepcion && (
                <Text>
                  <Text style={e.negrita}>Notas de recepción: </Text>
                  {p.notasRecepcion}
                </Text>
              )}
            </View>
          </View>
        </View>
        <Diagrama diagrama={p.diagrama} fuera={p.fueraDelDibujo} ancho={196} />
      </View>
      {p.desglose && desgloseLargo && <TablaTallas desglose={p.desglose} tamano={12} />}
      {p.nombres.length > 0 && !p.ubicaciones.some((u) => u.tipo === 'nombres') && (
        <>
          <TablaNombres nombres={p.nombres} tamano={12} />
          <Text style={[e.negrita, { color: COLOR.rojo }]}>Falta decir dónde van los nombres. Pregunta a un administrador.</Text>
        </>
      )}
      {p.ubicaciones.length === 0 && (
        <Text style={[e.negrita, { color: COLOR.rojo }]}>Sin ubicaciones capturadas. Pregunta a un administrador.</Text>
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
        <TituloUbicacion numero={numero} tipo={u.tipo} tamano={13}>
          {u.ubicacion}
        </TituloUbicacion>
        <DistintivoEtiqueta tamano={13} />
        {u.soloEn && <Text style={[e.negrita, { fontSize: 13 }]}>{u.soloEn}</Text>}
        <Text>
          <Text style={[e.negrita, { fontSize: 16 }]}>{u.medidas ?? 'Sin medidas'}</Text>
          {u.ordenMedidas}
        </Text>
        <Text>
          <Text style={e.negrita}>Cómo es y cómo se cose: </Text>
          {u.instrucciones ?? 'Sin capturar. Pregunta a un administrador.'}
        </Text>
      </View>
    </View>
  )
}

function UbicacionNombres({ ubicacion: u, numero, partida: p }: PropsUbicacion & { partida: PartidaProduccion }) {
  return (
    <TablaNombres
      nombres={p.nombres}
      ubicacion={u.ubicacion}
      tamano={12}
      encabezado={
        <View style={{ borderTopWidth: 1, borderColor: COLOR.linea, paddingTop: 7, gap: 3 }}>
          <TituloUbicacion numero={numero} tipo={u.tipo} tamano={13}>
            {u.ubicacion}: nombres
          </TituloUbicacion>
          <Text>
            <Text style={[e.negrita, { fontSize: 16 }]}>{u.medidas ?? 'Sin medidas'}</Text>
            {u.ordenMedidas}
          </Text>
          <Dato nombre="Letra e hilo">{u.instrucciones ?? 'Sin capturar'}</Dato>
          {p.nombresFaltantes > 0 && (
            <Text style={[e.negrita, { color: COLOR.rojo }]}>
              {textoFaltantes(p.nombresFaltantes, p.nombres.length).toUpperCase()} POR RECIBIR. No terminar sin la lista completa.
            </Text>
          )}
        </View>
      }
    />
  )
}

function Ubicacion({ ubicacion: u, numero, servicio }: PropsUbicacion & { servicio: PartidaProduccion['servicio'] }) {
  const bordado = servicio === 'bordado'
  return (
    <View style={{ borderTopWidth: 1, borderColor: COLOR.linea, paddingTop: 7, gap: 6 }}>
      <View style={[e.fila, { gap: 10 }]} wrap={false}>
        <Imagen imagen={u.imagen} ancho={150} alto={110} />
        <View style={[e.crece, { gap: 3 }]}>
          <TituloUbicacion numero={numero} tipo={u.tipo} tamano={13}>
            {u.ubicacion}
          </TituloUbicacion>
          <Text>
            <Text style={[e.negrita, { fontSize: 16 }]}>{u.medidas ?? 'Sin medidas'}</Text>
            {u.ordenMedidas}
          </Text>
          {u.soloEn && <Text style={[e.negrita, { fontSize: 13 }]}>{u.soloEn}</Text>}
          <Dato nombre="Diseño">{u.diseno ?? 'Sin diseño'}</Dato>
          {u.archivo ? (
            <>
              <Text style={e.gris}>
                {bordado ? 'Archivo de bordado' : 'Vector'} vigente (v{u.archivo.version}):
              </Text>
              <NombreExacto nombre={u.archivo.nombre} />
            </>
          ) : (
            <Text style={[e.negrita, { color: COLOR.rojo }]}>SIN ARCHIVO VIGENTE. No empezar: avisa a un administrador.</Text>
          )}
          {u.medidasArchivo && <Dato nombre="Medida del archivo">{u.medidasArchivo}</Dato>}
          {bordado && u.archivo && (
            <Dato nombre="Puntadas">{u.puntadas === null ? 'Sin capturar' : u.puntadas.toLocaleString('es-MX')}</Dato>
          )}
        </View>
      </View>

      {u.instrucciones && (
        <Text>
          <Text style={e.negrita}>Instrucciones: </Text>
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
        <Tabla
          tamano={11}
          encabezado={<Text style={e.negrita}>Secuencia de bordado: {u.ubicacion}</Text>}
          columnas={['Orden', 'Marca', 'Código', 'Color']}
          anchos={[1, 3, 2, 4]}
          filas={u.hilos.map((h) => [String(h.orden), h.marca || '—', h.codigo || '—', h.color || '—'])}
        />
      )}
      {bordado && u.archivo && u.hilos.length === 0 && <Text style={e.negrita}>Secuencia de bordado sin capturar</Text>}
      {servicio !== 'bordado' && u.parametros.length > 0 && (
        <Tabla
          tamano={11}
          encabezado={<Text style={e.negrita}>{TITULO_PARAMETROS[servicio]}</Text>}
          columnas={u.parametros.map((p) => p.etiqueta)}
          anchos={u.parametros.map(() => 1)}
          filas={[u.parametros.map((p) => p.valor)]}
        />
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
