import type { KeyboardEvent, ReactNode } from 'react'
import { FORMA_ETIQUETA, tonoUbicacion } from '@/lib/colores-ubicacion'
import { ETIQUETA_UBICACION } from '@/lib/etiquetas'
import { cn } from '@/lib/utils'
import type { TipoUbicacion } from '@/types/database'

/**
 * Dibujos de cada producto con sus ubicaciones numeradas. El mismo SVG se usa en
 * pantalla y, convertido a PNG, en los PDF: por eso los colores van en atributos
 * y no en clases, que fuera de la página no existen.
 *
 * IZQUIERDA Y DERECHA son siempre las de quien trae puesta la prenda. Vista de
 * frente, su izquierda queda a la derecha del dibujo; de espaldas, a la izquierda.
 */

export type UbicacionDibujada = { id: string; tipo: TipoUbicacion; ubicacion: string }

const ANCHO = 360
const TINTA = '#1f2937'
const TENUE = '#6b7280'

const TIPOS: TipoUbicacion[] = ['diseno', 'nombres', 'etiqueta']

/** `d`: área que se toca. `x`, `y`: dónde va el número. Medidas dentro de su vista. */
type Zona = { nombre: string; d: string; x: number; y: number }
type Vista = {
  titulo: string
  x: number
  y: number
  ancho: number
  dibujo: ReactNode
  zonas: Zona[]
  /** Textos al pie: [posición horizontal, texto]. */
  pies?: [number, string][]
  pieY?: number
}
type Dibujo = { alto: number; vistas: Vista[]; conLados: boolean }

const caja = (x: number, y: number, ancho: number, alto: number) => `M${x} ${y}h${ancho}v${alto}h${-ancho}z`

const DE_FRENTE: [number, string][] = [
  [42, 'DERECHA'],
  [138, 'IZQUIERDA'],
]
const DE_ESPALDAS: [number, string][] = [
  [42, 'IZQUIERDA'],
  [138, 'DERECHA'],
]

// --- Gorra ------------------------------------------------------------------------
const COPA = 'M34 92Q32 20 90 18Q148 20 146 92'

/** Con la visera a la derecha, como se ve el lado derecho. El otro es su reflejo. */
const LADO_GORRA = (
  <>
    <path d="M30 94Q26 22 84 20Q134 22 140 86L138 95Q84 88 30 94z" />
    <path d="M139 84Q168 84 176 101Q156 97 137 96z" />
    <path d="M84 20Q58 50 56 91M84 20Q118 46 120 92" strokeWidth={1} stroke={TENUE} />
    <path d="M78 19h12" strokeWidth={4} />
  </>
)

const GORRA: Dibujo = {
  alto: 288,
  conLados: true,
  vistas: [
    {
      titulo: 'FRENTE',
      x: 0,
      y: 0,
      ancho: 180,
      dibujo: (
        <>
          <path d={`${COPA}z`} />
          <path d="M90 18V76M90 18Q54 40 50 82M90 18Q126 40 130 82" strokeWidth={1} stroke={TENUE} />
          <path d="M84 17h12" strokeWidth={4} />
          <path d="M28 84Q90 66 152 84Q168 104 148 114Q90 98 32 114Q12 104 28 84z" />
        </>
      ),
      zonas: [
        { nombre: 'Frente', d: caja(56, 32, 68, 38), x: 90, y: 51 },
        { nombre: 'Visera', d: 'M28 84Q90 66 152 84Q168 104 148 114Q90 98 32 114Q12 104 28 84z', x: 90, y: 90 },
      ],
      pies: DE_FRENTE,
      pieY: 128,
    },
    {
      titulo: 'TRASERA',
      x: 180,
      y: 0,
      ancho: 180,
      dibujo: (
        <>
          <path d={`${COPA}Q90 104 34 92z`} />
          <path d="M90 18V64M90 18Q54 40 48 95M90 18Q126 40 132 95" strokeWidth={1} stroke={TENUE} />
          <path d="M84 17h12" strokeWidth={4} />
          <path d="M66 97Q64 66 90 66Q116 66 114 97" />
          <path d="M62 86Q90 92 118 86V97Q90 101 62 97z" />
        </>
      ),
      zonas: [{ nombre: 'Trasera', d: caja(54, 28, 72, 35), x: 90, y: 45 }],
      pies: DE_ESPALDAS,
      pieY: 128,
    },
    // En el mismo orden que en la vista de frente: el derecho queda a la izquierda.
    {
      titulo: 'LATERAL DERECHO',
      x: 0,
      y: 154,
      ancho: 180,
      dibujo: LADO_GORRA,
      zonas: [{ nombre: 'Lateral derecho', d: caja(52, 40, 66, 44), x: 85, y: 62 }],
      pies: [[144, 'FRENTE →']],
      pieY: 116,
    },
    {
      titulo: 'LATERAL IZQUIERDO',
      x: 180,
      y: 154,
      ancho: 180,
      dibujo: <g transform="translate(180 0) scale(-1 1)">{LADO_GORRA}</g>,
      zonas: [{ nombre: 'Lateral izquierdo', d: caja(62, 40, 66, 44), x: 95, y: 62 }],
      pies: [[36, '← FRENTE']],
      pieY: 116,
    },
  ],
}

// --- Prendas superiores --------------------------------------------------------------
type Corte = {
  manga: 'larga' | 'corta' | null
  /** Con solapas. */
  cuello?: boolean
  /** Hasta dónde baja la abertura del frente. */
  abertura?: number
  detalles?: ReactNode
}

/** Contorno sin el escote, de la izquierda del dibujo a la derecha. */
const CONTORNO = {
  larga: 'M72 16L44 26Q32 32 29 46L8 142L30 148L46 80V160H134V80L150 148L172 142L151 46Q148 32 136 26L108 16',
  corta: 'M72 16L44 26L10 66L32 84L46 70V160H134V70L148 84L170 66L136 26L108 16',
  sin: 'M72 16L52 23Q60 54 44 70V160H136V70Q120 54 128 23L108 16',
}
const MANGA = {
  larga: { d: 'M44 26Q32 32 29 46L8 142L30 148L46 80V26z', reflejo: 'M136 26Q148 32 151 46L172 142L150 148L134 80V26z', x: 28, y: 94 },
  corta: { d: 'M44 26L10 66L32 84L46 70V26z', reflejo: 'M136 26L170 66L148 84L134 70V26z', x: 31, y: 58 },
}

function prenda({ manga, cuello, abertura, detalles }: Corte, nombres: string[]): Dibujo {
  const contorno = CONTORNO[manga ?? 'sin']
  const m = manga && MANGA[manga]
  const costuras = manga && <path d="M46 26V80M134 26V80" strokeWidth={1} stroke={TENUE} />
  // Sin mangas, la sisa deja menos lugar.
  const orilla = manga ? 0 : 9
  const zonas: Zona[] = [
    { nombre: 'Pecho derecho', d: caja(49 + orilla, 50, 38 - orilla, 36), x: 68 + orilla / 2, y: 68 },
    { nombre: 'Pecho izquierdo', d: caja(93, 50, 38 - orilla, 36), x: 112 - orilla / 2, y: 68 },
    { nombre: 'Pecho centro', d: caja(58, 91, 64, 38), x: 90, y: 110 },
    ...(m
      ? [
          { nombre: 'Manga derecha', d: m.d, x: m.x, y: m.y },
          { nombre: 'Manga izquierda', d: m.reflejo, x: 180 - m.x, y: m.y },
        ]
      : []),
  ]
  return {
    alto: 204,
    conLados: true,
    vistas: [
      {
        titulo: 'FRENTE',
        x: 0,
        y: 0,
        ancho: 180,
        dibujo: (
          <>
            <path d={`${contorno}Q90 ${cuello ? 24 : 40} 72 16z`} />
            {costuras}
            {!cuello && <path d="M67 18Q90 48 113 18" strokeWidth={1} fill="none" />}
            {abertura && <path d={`M90 ${cuello ? 34 : 30}V${abertura}`} />}
            {detalles}
            {cuello && (
              <>
                <path d="M72 16Q90 8 108 16L90 34z" />
                <path d="M72 16L62 24L78 44L90 34zM108 16L118 24L102 44L90 34z" />
              </>
            )}
          </>
        ),
        zonas: zonas.filter((z) => nombres.includes(z.nombre)),
        pies: DE_FRENTE,
        pieY: 176,
      },
      {
        titulo: 'ESPALDA',
        x: 180,
        y: 0,
        ancho: 180,
        dibujo: (
          <>
            <path d={`${contorno}Q90 24 72 16z`} />
            {costuras}
            {cuello ? <path d="M72 16Q90 6 108 16L112 24Q90 32 68 24z" /> : <path d="M68 18Q90 30 112 18" strokeWidth={1} fill="none" />}
          </>
        ),
        zonas: [{ nombre: 'Espalda', d: caja(54 + orilla, 44, 72 - 2 * orilla, 78), x: 90, y: 83 }],
        pies: DE_ESPALDAS,
        pieY: 176,
      },
    ],
  }
}

const PECHOS = ['Pecho derecho', 'Pecho izquierdo']
const MANGAS = ['Manga derecha', 'Manga izquierda']

const BOTONES = [58, 78, 98, 118, 138].map((y) => <circle key={y} cx={90} cy={y} r={1.8} fill={TINTA} />)

// --- Promocionales ---------------------------------------------------------------------
const TERMO = (
  <>
    <path d="M32 32H88L82 164Q60 170 38 164z" />
    <path d="M34 14H86Q91 14 91 20V32H29V20Q29 14 34 14z" />
    <path d="M36 142Q60 148 84 142" strokeWidth={1} stroke={TENUE} />
  </>
)
const LLAVERO = (
  <>
    <circle cx={90} cy={26} r={16} fill="none" />
    <rect x={50} y={48} width={80} height={104} rx={16} />
    <circle cx={90} cy={60} r={5} />
    <path d="M90 42V56" strokeWidth={3} />
  </>
)
const DESTAPADOR = (
  <>
    <rect x={58} y={12} width={64} height={146} rx={26} />
    <path d="M74 38Q90 24 106 38V52Q98 62 90 54Q82 62 74 52z" />
  </>
)

const dosCaras = (dibujo: ReactNode, d: string, y: number): Dibujo => ({
  alto: 184,
  conLados: false,
  vistas: ['Frente', 'Reverso'].map((nombre, i) => ({
    titulo: nombre.toUpperCase(),
    x: i * 180,
    y: 0,
    ancho: 180,
    dibujo,
    zonas: [{ nombre, d, x: 90, y }],
  })),
})

const DIBUJOS: Record<string, Dibujo> = {
  Gorra: GORRA,
  Camisa: prenda({ manga: 'larga', cuello: true, abertura: 160, detalles: BOTONES }, [...PECHOS, ...MANGAS]),
  Playera: prenda({ manga: 'corta' }, [...PECHOS, ...MANGAS, 'Pecho centro']),
  'Playera polo': prenda({ manga: 'corta', cuello: true, abertura: 72 }, [...PECHOS, ...MANGAS]),
  Chamarra: prenda(
    {
      manga: 'larga',
      abertura: 160,
      detalles: <path d="M46 150H134M11 132L33 138M169 132L147 138M56 116L68 134M124 116L112 134" strokeWidth={1} />,
    },
    [...PECHOS, ...MANGAS],
  ),
  Chaleco: prenda(
    { manga: null, abertura: 160, detalles: <path d="M54 124H78M102 124H126" strokeWidth={1.5} /> },
    PECHOS,
  ),
  Termo: {
    alto: 206,
    conLados: false,
    vistas: [
      {
        titulo: 'FRENTE',
        x: 0,
        y: 0,
        ancho: 120,
        dibujo: (
          <>
            {TERMO}
            <path d="M24 112Q60 126 96 112M96 112l-9 0M96 112l-5 7M24 112l9 0M24 112l5 7" strokeWidth={1.2} />
          </>
        ),
        zonas: [
          { nombre: 'Tapa', d: caja(27, 10, 66, 24), x: 60, y: 22 },
          { nombre: 'Frente', d: caja(35, 40, 50, 60), x: 60, y: 70 },
          { nombre: '360° (alrededor)', d: caja(22, 106, 76, 32), x: 60, y: 122 },
        ],
        pies: [[60, '360° ALREDEDOR']],
        pieY: 182,
      },
      ...['Lateral', 'Reverso'].map((nombre, i) => ({
        titulo: nombre.toUpperCase(),
        x: 120 * (i + 1),
        y: 0,
        ancho: 120,
        dibujo: TERMO,
        zonas: [{ nombre, d: caja(35, 40, 50, 60), x: 60, y: 70 }],
      })),
    ],
  },
  Llavero: dosCaras(LLAVERO, caja(58, 72, 64, 70), 107),
  Destapador: dosCaras(DESTAPADOR, caja(64, 72, 52, 68), 106),
}

/** “Otro” no tiene: no se sabe qué producto es. */
export const tieneDiagrama = (tipo: string) => tipo in DIBUJOS

const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Las que se escribieron con “Otra…” y no tienen lugar en el dibujo. */
export function fueraDelDibujo(tipo: string, ubicaciones: UbicacionDibujada[]): string | null {
  const zonas = DIBUJOS[tipo]?.vistas.flatMap((v) => v.zonas) ?? []
  const fuera = ubicaciones.flatMap((u, i) =>
    u.ubicacion.trim() && !zonas.some((z) => igual(z.nombre, u.ubicacion)) ? [`${i + 1}. ${u.ubicacion.trim()}`] : [],
  )
  return fuera.length > 0 ? `Fuera del dibujo: ${fuera.join(' · ')}` : null
}

/** El color dice qué número es, y la forma, lo que lleva. Sin número (la leyenda), solo la forma. */
function Numero({ tipo, children }: { tipo: TipoUbicacion; children?: number }) {
  const estilo = { fill: children ? tonoUbicacion(children).fuerte : TINTA, stroke: '#ffffff', strokeWidth: 1.5 }
  return (
    <>
      {tipo === 'diseno' && <circle r={11.5} {...estilo} />}
      {tipo === 'nombres' && <rect x={-11} y={-11} width={22} height={22} rx={3} {...estilo} />}
      {tipo === 'etiqueta' && <path d={FORMA_ETIQUETA} {...estilo} />}
      <text y={4.8} textAnchor="middle" fontSize={14} fontWeight={700} fill="#ffffff">
        {children}
      </text>
    </>
  )
}

/** El mismo número del dibujo, para ponerlo junto al título de su ubicación. */
export function NumeroUbicacion({ numero, tipo, className }: { numero: number; tipo: TipoUbicacion; className?: string }) {
  return (
    <svg
      viewBox="-15 -13 32 26"
      className={cn('inline-block h-6 w-7 shrink-0', className)}
      fontFamily="Arial, Helvetica, sans-serif"
      role="img"
      aria-label={`Ubicación ${numero}`}
    >
      <Numero tipo={tipo}>{numero}</Numero>
    </svg>
  )
}

/** Solo el SVG. Con `onTocar`, cada zona es un botón. */
export function DibujoProducto({
  tipo,
  ubicaciones,
  activa,
  onTocar,
  className,
}: {
  tipo: string
  ubicaciones: UbicacionDibujada[]
  /** Id de la ubicación que se está colocando. */
  activa?: string
  onTocar?: (zona: string) => void
  className?: string
}) {
  const dibujo = DIBUJOS[tipo]
  if (!dibujo) return null
  const numeradas = ubicaciones.map((u, i) => ({ ...u, numero: i + 1 }))
  const tipos = TIPOS.filter((t) => ubicaciones.some((u) => u.tipo === t))
  const alto = dibujo.alto + (dibujo.conLados ? 46 : 26)

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${ANCHO} ${alto}`}
      fontFamily="Arial, Helvetica, sans-serif"
      role={onTocar ? 'group' : 'img'}
      aria-label={`Diagrama de ${tipo}. ${numeradas
        .filter((u) => u.ubicacion.trim())
        .map((u) => `${u.numero}: ${u.ubicacion.trim()} (${ETIQUETA_UBICACION[u.tipo]})`)
        .join(', ')}`}
      className={className}
    >
      <rect width={ANCHO} height={alto} fill="#ffffff" />
      {dibujo.vistas.map((v) => (
        <g key={v.titulo} transform={`translate(${v.x} ${v.y})`}>
          <text x={v.ancho / 2} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill={TINTA}>
            {v.titulo}
          </text>
          <g transform="translate(0 18)">
            <g fill="#ffffff" stroke={TINTA} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
              {v.dibujo}
            </g>
            {v.pies?.map(([x, texto]) => (
              <text key={texto} x={x} y={v.pieY} textAnchor="middle" fontSize={10.5} fill={TINTA}>
                {texto}
              </text>
            ))}
            {/* Orilla invisible para atinarle con el dedo. Va debajo: nunca le gana a la zona vecina. */}
            {onTocar &&
              v.zonas.map((z) => (
                <path
                  key={z.nombre}
                  d={z.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                  className="cursor-pointer"
                  onClick={() => onTocar(z.nombre)}
                />
              ))}
            {v.zonas.map((z) => {
              const aqui = numeradas.filter((u) => igual(u.ubicacion, z.nombre))
              if (aqui.length === 0 && !onTocar) return null
              const deActiva = aqui.find((u) => u.id === activa)
              const tono = aqui.length > 0 ? tonoUbicacion((deActiva ?? aqui[0]).numero) : null
              return (
                <g
                  key={z.nombre}
                  {...(onTocar && {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': z.nombre,
                    'aria-pressed': !!deActiva,
                    className: 'group cursor-pointer outline-none',
                    onClick: () => onTocar(z.nombre),
                    onKeyDown: (e: KeyboardEvent) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      onTocar(z.nombre)
                    },
                  })}
                >
                  <path
                    d={z.d}
                    fill={tono?.suave ?? '#f8fafc'}
                    fillOpacity={tono ? 0.75 : 0.6}
                    stroke={tono?.fuerte ?? TENUE}
                    strokeWidth={deActiva ? 2.5 : 1.2}
                    strokeDasharray={tono ? undefined : '4 3'}
                    strokeLinejoin="round"
                    className={
                      onTocar && cn('group-focus-visible:stroke-blue-700 group-focus-visible:stroke-[4]', !tono && 'group-hover:fill-blue-100')
                    }
                  />
                  {aqui.map((u, i) => (
                    <g key={u.id} transform={`translate(${z.x + (i - (aqui.length - 1) / 2) * 26} ${z.y})`}>
                      <Numero tipo={u.tipo}>{u.numero}</Numero>
                    </g>
                  ))}
                </g>
              )
            })}
          </g>
        </g>
      ))}

      <g transform={`translate(${ANCHO / 2} ${dibujo.alto + 12})`}>
        {tipos.map((t, i) => (
          <g key={t} transform={`translate(${(i - (tipos.length - 1) / 2) * 100 - 26} 0)`}>
            <g transform="scale(0.6)">
              <Numero tipo={t} />
            </g>
            <text x={13} y={4.5} fontSize={12.5} fill={TINTA}>
              {ETIQUETA_UBICACION[t]}
            </text>
          </g>
        ))}
        {dibujo.conLados && (
          <text y={26} textAnchor="middle" fontSize={13.5} fontWeight={700} fill={TINTA}>
            Izquierda / derecha con la prenda puesta
          </text>
        )}
      </g>
    </svg>
  )
}

/** Solo lectura: para confirmar dónde va cada cosa antes de empezar. */
export function DiagramaProducto({
  tipo,
  ubicaciones,
  className,
}: {
  tipo: string
  ubicaciones: UbicacionDibujada[]
  className?: string
}) {
  if (!tieneDiagrama(tipo) || ubicaciones.length === 0) return null
  const fuera = fueraDelDibujo(tipo, ubicaciones)
  return (
    <figure className={cn('w-full max-w-sm space-y-2 rounded-md border bg-white p-2', className)}>
      <DibujoProducto tipo={tipo} ubicaciones={ubicaciones} className="block w-full" />
      {fuera && <figcaption className="text-sm font-medium break-words">{fuera}</figcaption>}
    </figure>
  )
}

/** Solo la vista donde va una ubicación, en grande. `null` si no está en el dibujo. */
export function VistaUbicacion({
  tipo,
  ubicacion,
  numero,
  clase,
  className,
}: {
  tipo: string
  ubicacion: string
  numero: number
  clase: TipoUbicacion
  className?: string
}) {
  const dibujo = DIBUJOS[tipo]
  const vista = dibujo?.vistas.find((v) => v.zonas.some((z) => igual(z.nombre, ubicacion)))
  const zona = vista?.zonas.find((z) => igual(z.nombre, ubicacion))
  if (!dibujo || !vista || !zona) return null
  const abajo = Math.min(dibujo.alto, ...dibujo.vistas.map((v) => v.y).filter((y) => y > vista.y))
  const tono = tonoUbicacion(numero)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${vista.ancho} ${abajo - vista.y}`}
      fontFamily="Arial, Helvetica, sans-serif"
      role="img"
      aria-label={`${tipo}, vista ${vista.titulo.toLowerCase()}: va en ${ubicacion}`}
      className={className}
    >
      <text x={vista.ancho / 2} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill={TINTA}>
        {vista.titulo}
      </text>
      <g transform="translate(0 18)">
        <g fill="#ffffff" stroke={TINTA} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
          {vista.dibujo}
        </g>
        {vista.pies?.map(([x, texto]) => (
          <text key={texto} x={x} y={vista.pieY} textAnchor="middle" fontSize={10.5} fill={TINTA}>
            {texto}
          </text>
        ))}
        <path d={zona.d} fill={tono.suave} fillOpacity={0.75} stroke={tono.fuerte} strokeWidth={2.5} strokeLinejoin="round" />
        <g transform={`translate(${zona.x} ${zona.y})`}>
          <Numero tipo={clase}>{numero}</Numero>
        </g>
      </g>
    </svg>
  )
}

/** Para elegir ubicaciones tocando el dibujo. Escribe el mismo valor que la lista desplegable. */
export function DiagramaInteractivo({
  tipo,
  ubicaciones,
  activa,
  onActivar,
  onUbicar,
}: {
  tipo: string
  ubicaciones: UbicacionDibujada[]
  activa: string | null
  onActivar: (id: string) => void
  onUbicar: (id: string, ubicacion: string) => void
}) {
  if (!tieneDiagrama(tipo) || ubicaciones.length === 0) return null
  // Sin elegir ninguna: la primera que falta por colocar.
  const actual = ubicaciones.find((u) => u.id === activa) ?? ubicaciones.find((u) => !u.ubicacion.trim()) ?? ubicaciones[0]
  const fuera = fueraDelDibujo(tipo, ubicaciones)
  return (
    <div role="group" aria-label="Elegir ubicación en el dibujo" className="space-y-3 rounded-md border bg-white p-2 sm:p-3">
      <p className="text-sm font-medium">Toca el dibujo para decir dónde va la ubicación {ubicaciones.indexOf(actual) + 1}</p>
      {ubicaciones.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {ubicaciones.map((u, i) => (
            <button
              key={u.id}
              type="button"
              aria-pressed={u === actual}
              className={cn(
                'flex min-h-11 max-w-full items-center gap-2 rounded-md border px-3 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                u === actual && 'border-primary font-semibold ring-1 ring-primary',
              )}
              onClick={() => onActivar(u.id)}
            >
              <NumeroUbicacion numero={i + 1} tipo={u.tipo} />
              <span className="min-w-0 break-words">{u.ubicacion.trim() || 'Sin elegir'}</span>
            </button>
          ))}
        </div>
      )}
      <DibujoProducto
        tipo={tipo}
        ubicaciones={ubicaciones}
        activa={actual.id}
        onTocar={(zona) => {
          onActivar(actual.id)
          onUbicar(actual.id, zona)
        }}
        className="mx-auto block w-full max-w-md touch-manipulation select-none"
      />
      {fuera && <p className="text-sm break-words">{fuera}</p>}
    </div>
  )
}
