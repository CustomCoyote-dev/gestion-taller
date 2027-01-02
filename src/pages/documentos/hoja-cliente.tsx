import { Document, Image, Page, Text, View } from '@react-pdf/renderer'
import { ETIQUETA_SERVICIO } from '@/lib/etiquetas'
import { textoFaltantes } from '@/lib/nombres'
import { AVISO_CLIENTE } from '@/lib/taller-info'
import { pesos, plural } from '@/lib/texto'
import { COLOR, Contenido, Dato, Diagrama, DistintivoEtiqueta, e, Imagen, TablaNombres, TablaTallas, TituloUbicacion, type PropsHoja } from '@/pages/documentos/comun'
import type { DatosCliente, Desglose, Ubicacion } from '@/pages/documentos/datos'

/** Con muchos colores, la tabla va aparte para que pueda seguir en otra hoja. */
const largo = (d: Desglose) => d.filas.length > 8

/** Pocas y sin lista de nombres: caben junto al dibujo y el documento ocupa menos hojas. */
const juntoAlDibujo = (p: DatosCliente['partidas'][number]) =>
  p.diagrama !== null && p.ubicaciones.length <= 2 && p.ubicaciones.every((u) => u.tipo !== 'nombres') && !(p.desglose && largo(p.desglose))

/** Documento A: cotización o confirmación para el cliente. El folio y el QR van hasta el final: son para el taller. */
export function HojaCliente({ datos: d, apretada, onPaginas }: { datos: DatosCliente } & PropsHoja) {
  const { cliente: c, montos: m } = d
  return (
    <Document title={`${d.folio} - ${d.titulo}`} author={d.negocio} language="es-MX">
      <Page size="LETTER" style={e.pagina}>
        <Contenido apretada={apretada}>
        <View style={[e.fila, { gap: 12, alignItems: 'center', borderBottomWidth: 2, borderColor: COLOR.marca, paddingBottom: 8 }]}>
          {d.logo && <Image src={d.logo} style={{ width: 52, height: 52, objectFit: 'contain' }} />}
          <View style={[e.crece, { gap: 2 }]}>
            <Text style={[e.negrita, { fontSize: d.negocio.length > 40 ? 17 : 24, lineHeight: 1.1, color: COLOR.marca }]}>{d.negocio}</Text>
            {(d.sucursal.direccion || d.sucursal.telefono) && (
              <Text style={e.gris}>
                {[d.sucursal.direccion, d.sucursal.telefono && `Tel. ${d.sucursal.telefono}`].filter(Boolean).join(' · ')}
              </Text>
            )}
          </View>
        </View>

        <View style={[e.fila, { marginTop: 8, justifyContent: 'space-between', alignItems: 'flex-end' }]}>
          <Text style={[e.negrita, { fontSize: 15 }]}>{d.titulo}</Text>
          <Text style={e.gris}>Emitido: {d.emitidoEn}</Text>
        </View>
        {d.cancelado && <Text style={[e.negrita, { color: COLOR.rojo, fontSize: 13 }]}>PEDIDO CANCELADO</Text>}

        <View style={[e.fila, { gap: 16, marginTop: 6 }]}>
          <View style={e.crece}>
            <Dato nombre="Cliente">
              <Text style={e.negrita}>{c.nombre}</Text>
            </Dato>
            {c.contacto && <Dato nombre="Contacto">{c.contacto}</Dato>}
            {c.telefono && <Dato nombre="Teléfono">{c.telefono}</Dato>}
            {c.correo && <Dato nombre="Correo">{c.correo}</Dato>}
          </View>
          <View style={e.crece}>
            <Dato nombre="Fecha de entrega">
              <Text style={e.negrita}>{d.fechaCompromiso}</Text>
            </Dato>
            <Dato nombre={d.entrega.titulo}>{d.entrega.texto}</Dato>
          </View>
        </View>

        {d.partidas.map((p, i) => (
          <View key={p.id} style={e.partida}>
            <View style={[e.fila, { gap: 10 }]} wrap={false}>
              <View style={[e.crece, { gap: 6 }]}>
                <View style={[e.fila, { gap: 10 }]}>
                  {'src' in p.foto && <Imagen imagen={p.foto} ancho={84} alto={84} />}
                  <View style={[e.crece, { gap: 4 }]}>
                    <Text style={[e.negrita, { fontSize: 12 }]}>
                      {i + 1}. {p.producto} · {ETIQUETA_SERVICIO[p.servicio]} · {plural(p.piezas, 'pieza')}
                    </Text>
                    {p.marca && (
                      <Text>
                        Marca: <Text style={e.negrita}>{p.marca}</Text>
                      </Text>
                    )}
                    {p.descripcion && <Text>{p.descripcion}</Text>}
                  </View>
                </View>
                {p.desglose && !largo(p.desglose) && <TablaTallas desglose={p.desglose} />}
                {juntoAlDibujo(p) && <Ubicaciones partida={p} />}
              </View>
              <Diagrama diagrama={p.diagrama} fuera={p.fueraDelDibujo} ancho={190} />
            </View>
            {p.desglose && largo(p.desglose) && <TablaTallas desglose={p.desglose} />}
            {!p.ubicaciones.some((u) => u.tipo === 'nombres') && <TablaNombres nombres={p.nombres} />}

            {!juntoAlDibujo(p) && <Ubicaciones partida={p} />}

            <View style={{ alignItems: 'flex-end', gap: 2 }} wrap={false}>
              {p.precio ? (
                <>
                  <Dato nombre="Precio por pieza">
                    {pesos(p.precio.unitario)} × {p.piezas}
                  </Dato>
                  {p.precio.parciales.map((x, i) => (
                    <Dato key={i} nombre={x.etiqueta}>
                      {pesos(x.precio)} × {x.piezas}
                    </Dato>
                  ))}
                  {p.precio.nombre && (
                    <Dato nombre="Nombres">
                      {pesos(p.precio.nombre.precio)} × {p.precio.nombre.cantidad}
                    </Dato>
                  )}
                  {p.precio.ponchado !== null && (
                    <Dato nombre="Ponchado">{p.precio.ponchado > 0 ? pesos(p.precio.ponchado) : 'Cortesía'}</Dato>
                  )}
                  <Dato nombre="Importe">
                    <Text style={e.negrita}>{pesos(p.precio.importe)}</Text>
                  </Dato>
                </>
              ) : (
                <Dato nombre="Precio por pieza">Por cotizar</Dato>
              )}
            </View>
          </View>
        ))}

        {/* Juntos: así la firma nunca queda sola en la última hoja. */}
        <View wrap={false}>
          <View style={[e.fila, { marginTop: 10, gap: 14, alignItems: 'flex-start' }]}>
            <View style={[e.crece, { gap: 6, fontSize: 9 }]}>
              <View style={{ padding: 7, backgroundColor: COLOR.suave, gap: 2 }}>
                <Text style={e.negrita}>Aviso importante</Text>
                {[...new Set(d.partidas.map((p) => p.servicio))].map((servicio) => (
                  <Text key={servicio}>{AVISO_CLIENTE[servicio]}</Text>
                ))}
              </View>
              {d.nota && <Text style={{ paddingHorizontal: 7 }}>{d.nota}</Text>}
            </View>
            <View style={{ width: 220 }}>
              {m ? (
                <>
                  {m.iva > 0 && <Monto nombre="Subtotal" valor={m.subtotal} />}
                  {m.iva > 0 && <Monto nombre={`IVA (${m.tasaIva}%)`} valor={m.iva} />}
                  <Monto nombre="Total" valor={m.total} fuerte />
                  {m.anticipoRequerido > 0 && <Monto nombre="Anticipo requerido" valor={m.anticipoRequerido} />}
                  {m.pagado > 0 && <Monto nombre="Pagado" valor={m.pagado} />}
                  {/* Sin pagos sería repetir el total. */}
                  {m.pagado > 0 && <Monto nombre="Saldo pendiente" valor={m.saldo} fuerte />}
                </>
              ) : (
                <Text style={e.negrita}>Presupuesto por definir</Text>
              )}
            </View>
          </View>

          {d.aprobacion ? (
            <Text style={{ marginTop: 12 }}>
              <Text style={e.negrita}>Aprobado</Text>
              {d.aprobacion.nombre && ` por ${d.aprobacion.nombre}`}
              {d.aprobacion.fecha && ` · ${d.aprobacion.fecha}`}
            </Text>
          ) : (
            <>
              <Text style={{ marginTop: 12 }}>Acepto las especificaciones, cantidades, medidas y presupuesto de este documento.</Text>
              <View style={{ width: 280, marginTop: 34, alignSelf: 'center', borderTopWidth: 1, paddingTop: 3 }}>
                <Text style={{ textAlign: 'center' }}>Firma y nombre</Text>
              </View>
            </>
          )}

          <View style={[e.fila, { marginTop: 14, gap: 6, alignItems: 'center', justifyContent: 'flex-end' }]}>
            <Text style={[e.gris, { fontSize: 9 }]}>{d.folio}</Text>
            <Image src={d.qr} style={{ width: 46, height: 46 }} />
          </View>
        </View>

        <View style={e.pie} fixed>
          {/* En una sola hoja sobra: el folio ya está al final. */}
          <Text render={({ totalPages }) => (totalPages > 1 ? d.folio : '')} />
          <Text render={({ pageNumber, totalPages }) => {
              // La librería lo llama antes de repartir las hojas, sin el total.
              if (totalPages) onPaginas(totalPages)
              return totalPages > 1 ? `Página ${pageNumber} de ${totalPages}` : ''
            }} />
        </View>
        </Contenido>
      </Page>
    </Document>
  )
}

function Ubicaciones({ partida }: { partida: DatosCliente['partidas'][number] }) {
  return partida.ubicaciones.map((u, i) => <UbicacionCliente key={i} ubicacion={u} numero={i + 1} partida={partida} />)
}

function UbicacionCliente({ ubicacion: u, numero, partida: p }: { ubicacion: Ubicacion; numero: number; partida: DatosCliente['partidas'][number] }) {
  const datos = (
    <View style={[e.fila, { gap: 10 }]} wrap={false}>
      {'src' in u.imagen && <Imagen imagen={u.imagen} ancho={96} alto={66} />}
      <View style={[e.crece, { gap: 2 }]}>
        <TituloUbicacion numero={numero} tipo={u.tipo} tamano={10}>
          {u.ubicacion}
          {u.tipo === 'nombres' && ': nombres'}
        </TituloUbicacion>
        {u.tipo === 'etiqueta' && <DistintivoEtiqueta />}
        {u.soloEn && <Text style={e.negrita}>{u.soloEn}</Text>}
        {u.medidas && (
          <Dato nombre="Medidas">
            {u.medidas}
            {u.ordenMedidas}
          </Dato>
        )}
        {/* Con la imagen a la vista, el nombre con que lo guarda el taller sobra. */}
        {u.tipo === 'diseno' && !('src' in u.imagen) && (u.diseno ? <Dato nombre="Diseño">{u.diseno}</Dato> : <Text>Diseño por definir</Text>)}
        {u.instrucciones && <Dato nombre={u.tipo === 'nombres' ? 'Letra e hilo' : 'Indicaciones'}>{u.instrucciones}</Dato>}
        {u.tipo === 'nombres' && p.nombresFaltantes > 0 && (
          <Text style={e.negrita}>{textoFaltantes(p.nombresFaltantes, p.nombres.length)} por recibir.</Text>
        )}
      </View>
    </View>
  )
  return u.tipo === 'nombres' ? <TablaNombres nombres={p.nombres} ubicacion={u.ubicacion} encabezado={datos} /> : datos
}

function Monto({ nombre, valor, fuerte = false }: { nombre: string; valor: number; fuerte?: boolean }) {
  return (
    <View
      style={[
        e.fila,
        { justifyContent: 'space-between', paddingVertical: 2 },
        ...(fuerte ? [e.negrita, { fontSize: 12, borderTopWidth: 1, borderColor: COLOR.linea }] : []),
      ]}
    >
      <Text>{nombre}</Text>
      <Text>{pesos(valor)}</Text>
    </View>
  )
}
