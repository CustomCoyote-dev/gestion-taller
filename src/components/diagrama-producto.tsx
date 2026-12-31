import { Pencil } from 'lucide-react'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { FORMA_ETIQUETA, tonoUbicacion } from '@/lib/colores-ubicacion'
import { ETIQUETA_UBICACION } from '@/lib/etiquetas'
import { cn } from '@/lib/utils'
import type { TipoUbicacion } from '@/types/database'

/**
 * Dibujos técnicos estilo tech-pack para cada producto con sus ubicaciones
 * numeradas. El mismo SVG se usa en pantalla y, convertido a PNG, en los PDF:
 * todos los colores van en atributos SVG para conservarse fuera de la página.
 *
 * IZQUIERDA Y DERECHA son siempre las de quien trae puesta la prenda. Vista de
 * frente, su izquierda queda a la derecha del dibujo; de espaldas, a la izquierda.
 */

export type UbicacionDibujada = { id: string; tipo: TipoUbicacion; ubicacion: string }

const ANCHO = 360
const TINTA = '#0f172a'
const COSTURA = '#94a3b8'
const PAPEL = '#f8fafc'
const SOMBRA = '#e2e8f0'
const ETIQUETA_TXT = '#475569'

const TIPOS: TipoUbicacion[] = ['diseno', 'nombres', 'etiqueta']

/** `d`: área que se toca. `x`, `y`: dónde va el número. Medidas dentro de su vista. */
type Zona = { nombre: string; d: string; x: number; y: number }
type Vista = {
  titulo: string
  x: number
  y: number
  ancho: number
  altoVista: number
  dibujo: ReactNode
  zonas: Zona[]
  /** Textos al pie: [posición horizontal, texto]. */
  pies?: [number, string][]
  pieY?: number
}
type Dibujo = { alto: number; vistas: Vista[]; conLados: boolean }

const caja = (x: number, y: number, ancho: number, alto: number) => `M${x} ${y}h${ancho}v${alto}h${-ancho}z`

const DE_FRENTE: [number, string][] = [
  [44, 'DERECHA'],
  [136, 'IZQUIERDA'],
]
const DE_ESPALDAS: [number, string][] = [
  [44, 'IZQUIERDA'],
  [136, 'DERECHA'],
]

// --- Gorra (6 paneles estructurada, estilo tech-pack) ----------------------------
const COPA_FRENTE = 'M34 86C32 37 54 17 90 17C126 17 148 37 146 86'
const BOTON_GORRA = <ellipse cx={90} cy={15.5} rx={5.5} ry={2.4} fill={SOMBRA} />

/** Perfil derecho (visera a la derecha). El izquierdo es su reflejo exacto. */
const LADO_GORRA = (
  <>
    {/* Copa lateral con caída trasera natural y frente estructurado */}
    <path d="M26 91C24 44 46 18 85 18C117 18 134 36 138 82L134 93C96 86 58 87 26 91Z" fill={PAPEL} />
    {/* Muesca trasera del snapback */}
    <path d="M26 83C34 83 39 86 40 90L26 91Z" fill="#ffffff" stroke={TINTA} strokeWidth={1.3} />
    <path d="M26 88H40" fill="none" stroke={SOMBRA} strokeWidth={3} />
    <path d="M26 87H40M26 90H40" fill="none" stroke={TINTA} strokeWidth={1} />
    {/* Costuras de los paneles laterales */}
    <path
      d="M85 18C66 37 58 62 56 89M85 18C106 36 116 60 118 90"
      fill="none"
      stroke={COSTURA}
      strokeWidth={0.95}
    />
    {/* Ojillos de ventilación */}
    <circle cx={66} cy={38} r={2.1} fill="#ffffff" stroke={COSTURA} strokeWidth={1} />
    <circle cx={102} cy={36} r={2.1} fill="#ffffff" stroke={COSTURA} strokeWidth={1} />
    {/* Botón superior */}
    <ellipse cx={85} cy={16.5} rx={5} ry={2.2} fill={SOMBRA} />
    {/* Visera curva perfilada (capa superior + bajo visera + pespuntes) */}
    <path d="M136 80C156 82 170 89 175 98C160 96 146 94 133 93Z" fill={SOMBRA} />
    <path d="M134 92C148 93 161 95 174 98" fill="none" stroke={TINTA} strokeWidth={1.1} />
    <path d="M138 85C153 86 164 90 171 95M137 89C151 90 162 93 169 96" fill="none" stroke={COSTURA} strokeWidth={0.65} />
    {/* Banda inferior de pespunte */}
    <path d="M40 87C72 84 104 84 134 89" fill="none" stroke={COSTURA} strokeWidth={0.7} />
  </>
)

const GORRA: Dibujo = {
  alto: 296,
  conLados: true,
  vistas: [
    {
      titulo: 'FRENTE',
      x: 0,
      y: 0,
      ancho: 180,
      altoVista: 146,
      dibujo: (
        <>
          {/* Copa */}
          <path d={`${COPA_FRENTE}Z`} fill={PAPEL} />
          {/* Costuras de 6 paneles + pespunte central fino */}
          <path
            d="M90 17V73M90 17C64 31 53 55 48 80M90 17C116 31 127 55 132 80"
            fill="none"
            stroke={COSTURA}
            strokeWidth={0.95}
          />
          <path d="M88.2 19V73M91.8 19V73" fill="none" stroke={COSTURA} strokeWidth={0.45} strokeDasharray="2 1.5" />
          {/* Ojillos */}
          <circle cx={69} cy={35} r={2.1} fill="#ffffff" stroke={COSTURA} strokeWidth={1} />
          <circle cx={111} cy={35} r={2.1} fill="#ffffff" stroke={COSTURA} strokeWidth={1} />
          {/* Botón superior */}
          {BOTON_GORRA}
          {/* Visera curva estilo tech-pack */}
          <path
            d="M28 82C62 68 118 68 152 82C162 96 156 112 141 115C110 102 70 102 39 115C24 112 18 96 28 82Z"
            fill={SOMBRA}
          />
          {/* Líneas paralelas de pespunte en la visera */}
          <path
            d="M31 87C64 74 116 74 149 87M33 93C66 80 114 80 147 93M35 99C67 86 113 86 145 99M37 105C69 93 111 93 143 105"
            fill="none"
            stroke={COSTURA}
            strokeWidth={0.6}
          />
        </>
      ),
      zonas: [
        { nombre: 'Frente', d: caja(54, 30, 72, 40), x: 90, y: 50 },
        { nombre: 'Visera', d: 'M28 82C62 68 118 68 152 82C162 96 156 112 141 115C110 102 70 102 39 115C24 112 18 96 28 82Z', x: 90, y: 92 },
      ],
      pies: DE_FRENTE,
      pieY: 130,
    },
    {
      titulo: 'TRASERA',
      x: 180,
      y: 0,
      ancho: 180,
      altoVista: 146,
      dibujo: (
        <>
          <path d={`${COPA_FRENTE}C145 96 136 101 120 102H60C44 101 35 96 34 86Z`} fill={PAPEL} />
          <path
            d="M90 17V65M90 17C64 31 52 58 48 97M90 17C116 31 128 58 132 97"
            fill="none"
            stroke={COSTURA}
            strokeWidth={0.95}
          />
          <circle cx={69} cy={36} r={2.1} fill="#ffffff" stroke={COSTURA} strokeWidth={1} />
          <circle cx={111} cy={36} r={2.1} fill="#ffffff" stroke={COSTURA} strokeWidth={1} />
          {BOTON_GORRA}
          {/* Arco de ajuste trasero */}
          <path d="M62 100C62 67 118 67 118 100" fill="#ffffff" />
          <path d="M65 98C65 71 115 71 115 98" fill="none" stroke={COSTURA} strokeWidth={0.65} strokeDasharray="2 1.5" />
          {/* Correa snapback + broche + etiqueta lateral sutil */}
          <path d="M60 91C78 94 102 94 120 91V101C102 103 78 103 60 101Z" fill={SOMBRA} />
          <rect x={58} y={91} width={6} height={10} rx={1} fill={PAPEL} stroke={TINTA} strokeWidth={1} />
          {[72, 78, 84, 90, 96, 102, 108].map((cx) => (
            <circle key={cx} cx={cx} cy={96.5} r={1.2} fill={TINTA} />
          ))}
        </>
      ),
      zonas: [{ nombre: 'Trasera', d: caja(54, 26, 72, 36), x: 90, y: 44 }],
      pies: DE_ESPALDAS,
      pieY: 130,
    },
    {
      titulo: 'LATERAL DERECHO',
      x: 0,
      y: 152,
      ancho: 180,
      altoVista: 136,
      dibujo: LADO_GORRA,
      zonas: [{ nombre: 'Lateral derecho', d: caja(50, 38, 68, 44), x: 84, y: 60 }],
      pies: [[142, 'FRENTE →']],
      pieY: 118,
    },
    {
      titulo: 'LATERAL IZQUIERDO',
      x: 180,
      y: 152,
      ancho: 180,
      altoVista: 136,
      dibujo: <g transform="translate(180 0) scale(-1 1)">{LADO_GORRA}</g>,
      zonas: [{ nombre: 'Lateral izquierdo', d: caja(62, 38, 68, 44), x: 96, y: 60 }],
      pies: [[38, '← FRENTE']],
      pieY: 118,
    },
  ],
}

// --- Prendas superiores (silueta tech-pack) --------------------------------------
type Corte = {
  manga: 'larga' | 'corta' | null
  cuello?: boolean
  abertura?: number
  detalles?: ReactNode
}

const CONTORNO = {
  larga:
    'M70 15L42 25C32 29 28 36 25 48L7 142L29 148L46 78V160H134V78L151 148L173 142L155 48C152 36 148 29 138 25L110 15',
  corta: 'M70 15L42 25L10 64L31 82L46 68V160H134V68L149 82L170 64L138 25L110 15',
  sin: 'M70 15L50 23C58 50 45 68 44 74V160H136V74C135 68 122 50 130 23L110 15',
}
const MANGA = {
  larga: {
    d: 'M42 25C32 29 28 36 25 48L7 142L29 148L46 78V25Z',
    reflejo: 'M138 25C148 29 152 36 155 48L173 142L151 148L134 78V25Z',
    x: 27,
    y: 92,
  },
  corta: {
    d: 'M42 25L10 64L31 82L46 68V25Z',
    reflejo: 'M138 25L170 64L149 82L134 68V25Z',
    x: 31,
    y: 57,
  },
}

function prenda({ manga, cuello, abertura, detalles }: Corte, nombres: string[]): Dibujo {
  const contorno = CONTORNO[manga ?? 'sin']
  const m = manga && MANGA[manga]
  const costuras = manga && (
    <>
      <path d="M46 25C44 48 45 64 46 78M134 25C136 48 135 64 134 78" fill="none" stroke={COSTURA} strokeWidth={1} />
      {/* Dobladillo inferior */}
      <path d="M46 154H134" fill="none" stroke={COSTURA} strokeWidth={0.9} strokeDasharray="2.5 2" />
    </>
  )
  const orilla = manga ? 0 : 9
  const zonas: Zona[] = [
    { nombre: 'Pecho derecho', d: caja(49 + orilla, 48, 38 - orilla, 36), x: 68 + orilla / 2, y: 66 },
    { nombre: 'Pecho izquierdo', d: caja(93, 48, 38 - orilla, 36), x: 112 - orilla / 2, y: 66 },
    { nombre: 'Pecho centro', d: caja(56, 89, 68, 40), x: 90, y: 109 },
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
        altoVista: 196,
        dibujo: (
          <>
            <path d={`${contorno}Q90 ${cuello ? 24 : 38} 70 15Z`} fill={PAPEL} />
            {/* Interior de escote */}
            {!cuello && (
              <>
                <path d="M70 15Q90 25 110 15Q90 36 70 15Z" fill={SOMBRA} stroke={COSTURA} strokeWidth={0.9} />
                <path d="M66 17Q90 46 114 17" fill="none" stroke={COSTURA} strokeWidth={1} />
              </>
            )}
            {costuras}
            {abertura && <path d={`M90 ${cuello ? 34 : 28}V${abertura}`} stroke={TINTA} strokeWidth={1.3} />}
            {detalles}
            {cuello && (
              <>
                <path d="M70 15Q90 7 110 15L90 34Z" fill={SOMBRA} />
                <path d="M70 15L60 25L77 43L90 34ZM110 15L120 25L103 43L90 34Z" fill={PAPEL} />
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
        altoVista: 196,
        dibujo: (
          <>
            <path d={`${contorno}Q90 24 70 15Z`} fill={PAPEL} />
            {costuras}
            {/* Canesú trasero sutil */}
            <path d={manga ? 'M46 36H134' : 'M54 36H126'} fill="none" stroke={COSTURA} strokeWidth={0.8} strokeDasharray="2.5 2" />
            {cuello ? (
              <path d="M70 15Q90 6 110 15L114 24Q90 31 66 24Z" fill={SOMBRA} />
            ) : (
              <path d="M67 17Q90 29 113 17" fill="none" stroke={COSTURA} strokeWidth={1} />
            )}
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
const BOTONES = [56, 76, 96, 116, 136].map((y) => <circle key={y} cx={90} cy={y} r={1.8} fill={TINTA} />)

// --- Promocionales (Termo, Llavero, Destapador) ----------------------------------
const TERMO = (
  <>
    <path d="M31 32H89L82 162C70 168 50 168 38 162Z" fill={PAPEL} />
    <path d="M33 14H87C91 14 92 17 92 22V32H28V22C28 17 29 14 33 14Z" fill={SOMBRA} />
    <path d="M32 36H88" fill="none" stroke={COSTURA} strokeWidth={1} />
    <path d="M37 142C52 147 68 147 83 142" fill="none" stroke={COSTURA} strokeWidth={1} />
  </>
)

const LLAVERO = (
  <>
    <circle cx={90} cy={26} r={15} fill="none" stroke={COSTURA} strokeWidth={2.5} />
    <rect x={52} y={48} width={76} height={104} rx={16} fill={PAPEL} />
    <circle cx={90} cy={60} r={5} fill="#ffffff" />
    <path d="M90 41V55" stroke={TINTA} strokeWidth={3} />
  </>
)

const DESTAPADOR = (
  <>
    <rect x={58} y={12} width={64} height={146} rx={24} fill={PAPEL} />
    <path d="M74 38C82 26 98 26 106 38V52C98 61 92 55 90 52C88 55 82 61 74 52Z" fill="#ffffff" />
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
    altoVista: 176,
    dibujo,
    zonas: [{ nombre, d, x: 90, y }],
  })),
})

const DIBUJOS: Record<string, Dibujo> = {
  Gorra: GORRA,
  Camisa: prenda({ manga: 'larga', cuello: true, abertura: 160, detalles: BOTONES }, [...PECHOS, ...MANGAS]),
  Playera: prenda({ manga: 'corta' }, [...PECHOS, ...MANGAS, 'Pecho centro']),
  'Playera polo': prenda(
    {
      manga: 'corta',
      cuello: true,
      abertura: 70,
      detalles: [50, 62].map((y) => <circle key={y} cx={90} cy={y} r={1.6} fill={TINTA} />),
    },
    [...PECHOS, ...MANGAS],
  ),
  Chamarra: prenda(
    {
      manga: 'larga',
      abertura: 160,
      detalles: (
        <>
          <path d="M46 148H134M10 132L31 138M170 132L149 138" fill="none" stroke={COSTURA} strokeWidth={1.1} />
          <path d="M56 116L68 134M124 116L112 134" fill="none" stroke={TINTA} strokeWidth={1.3} />
        </>
      ),
    },
    [...PECHOS, ...MANGAS],
  ),
  Chaleco: prenda(
    {
      manga: null,
      abertura: 160,
      detalles: <path d="M54 122H78M102 122H126" fill="none" stroke={TINTA} strokeWidth={1.4} />,
    },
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
        altoVista: 196,
        dibujo: (
          <>
            {TERMO}
            <path d="M24 112Q60 126 96 112M96 112l-9 0M96 112l-5 7M24 112l9 0M24 112l5 7" fill="none" stroke={COSTURA} strokeWidth={1.2} />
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
        altoVista: 196,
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
  const estilo = { fill: children ? tonoUbicacion(children).fuerte : TINTA, stroke: '#ffffff', strokeWidth: 1.6 }
  return (
    <>
      {tipo === 'diseno' && <circle r={11.5} {...estilo} />}
      {tipo === 'nombres' && <rect x={-11} y={-11} width={22} height={22} rx={3.5} {...estilo} />}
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

/**
 * Solo el SVG.
 * - `disposicion="fila"` coloca todas las vistas en una sola franja horizontal (ideal en PC).
 * - `mostrarVacias={false}` oculta las zonas punteadas sin asignar para reducir ruido visual.
 */
export function DibujoProducto({
  tipo,
  ubicaciones,
  activa,
  onTocar,
  mostrarVacias,
  disposicion = 'cuadricula',
  className,
}: {
  tipo: string
  ubicaciones: UbicacionDibujada[]
  /** Id de la ubicación que se está colocando. */
  activa?: string
  onTocar?: (zona: string) => void
  mostrarVacias?: boolean
  disposicion?: 'cuadricula' | 'fila'
  className?: string
}) {
  const dibujo = DIBUJOS[tipo]
  if (!dibujo) return null
  const numeradas = ubicaciones.map((u, i) => ({ ...u, numero: i + 1 }))
  const tipos = TIPOS.filter((t) => ubicaciones.some((u) => u.tipo === t))
  const verVacias = mostrarVacias ?? Boolean(onTocar)

  // En fila horizontal, cada vista va seguida de la anterior (útil en PC para Gorra de 4 vistas).
  const enFila = disposicion === 'fila' && dibujo.vistas.some((v) => v.y > 0)
  const vistasPos = enFila
    ? dibujo.vistas.map((v, i) => ({
        ...v,
        px: dibujo.vistas.slice(0, i).reduce((s, a) => s + a.ancho, 0),
        py: 0,
      }))
    : dibujo.vistas.map((v) => ({ ...v, px: v.x, py: v.y }))

  const anchoSvg = enFila ? vistasPos.reduce((s, v) => s + v.ancho, 0) : ANCHO
  const altoBase = enFila ? Math.max(...vistasPos.map((v) => v.altoVista)) + 6 : dibujo.alto
  const altoSvg = altoBase + (dibujo.conLados ? 44 : 26)

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${anchoSvg} ${altoSvg}`}
      fontFamily="Arial, Helvetica, sans-serif"
      role={onTocar ? 'group' : 'img'}
      aria-label={`Diagrama de ${tipo}. ${numeradas
        .filter((u) => u.ubicacion.trim())
        .map((u) => `${u.numero}: ${u.ubicacion.trim()} (${ETIQUETA_UBICACION[u.tipo]})`)
        .join(', ')}`}
      className={className}
    >
      <rect width={anchoSvg} height={altoSvg} fill="#ffffff" />

      {/* Separadores discretos entre vistas en fila horizontal */}
      {enFila &&
        vistasPos.slice(1).map((v) => (
          <line key={`sep-${v.titulo}`} x1={v.px} y1={8} x2={v.px} y2={altoBase - 8} stroke="#e2e8f0" strokeWidth={1} />
        ))}

      {vistasPos.map((v) => (
        <g key={v.titulo} transform={`translate(${v.px} ${v.py})`}>
          <text
            x={v.ancho / 2}
            y={14}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            letterSpacing="0.06em"
            fill={ETIQUETA_TXT}
          >
            {v.titulo}
          </text>
          <g transform="translate(0 18)">
            <g fill={PAPEL} stroke={TINTA} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
              {v.dibujo}
            </g>
            {v.pies?.map(([x, texto]) => (
              <text key={texto} x={x} y={v.pieY} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={ETIQUETA_TXT}>
                {texto}
              </text>
            ))}
            {/* Orilla invisible para atinarle con el dedo cuando se está eligiendo zona. */}
            {onTocar &&
              verVacias &&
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
              if (aqui.length === 0 && !verVacias) return null
              const deActiva = aqui.find((u) => u.id === activa)
              const tono = aqui.length > 0 ? tonoUbicacion((deActiva ?? aqui[0]).numero) : null
              const interactiva = Boolean(onTocar && verVacias)
              return (
                <g
                  key={z.nombre}
                  {...(interactiva && {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': z.nombre,
                    'aria-pressed': !!deActiva,
                    className: 'group cursor-pointer outline-none',
                    onClick: () => onTocar!(z.nombre),
                    onKeyDown: (e: KeyboardEvent) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      onTocar!(z.nombre)
                    },
                  })}
                >
                  <path
                    d={z.d}
                    fill={tono?.suave ?? '#ffffff'}
                    fillOpacity={tono ? 0.78 : 0.65}
                    stroke={tono?.fuerte ?? COSTURA}
                    strokeWidth={deActiva ? 2.5 : tono ? 1.8 : 1.2}
                    strokeDasharray={tono ? undefined : '4 3'}
                    strokeLinejoin="round"
                    className={
                      interactiva
                        ? cn('group-focus-visible:stroke-blue-700 group-focus-visible:stroke-[3.5]', !tono && 'group-hover:fill-blue-100')
                        : undefined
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

      <g transform={`translate(${anchoSvg / 2} ${altoBase + 11})`}>
        {tipos.map((t, i) => (
          <g key={t} transform={`translate(${(i - (tipos.length - 1) / 2) * 100 - 26} 0)`}>
            <g transform="scale(0.6)">
              <Numero tipo={t} />
            </g>
            <text x={13} y={4.5} fontSize={12} fill={TINTA}>
              {ETIQUETA_UBICACION[t]}
            </text>
          </g>
        ))}
        {dibujo.conLados && (
          <text y={25} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={TINTA}>
            Izquierda / derecha con la prenda puesta
          </text>
        )}
      </g>
    </svg>
  )
}

/** Solo lectura: compacto en celular y en fila horizontal en PC. */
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
  const variasFilas = DIBUJOS[tipo]?.vistas.some((v) => v.y > 0)
  return (
    <figure className={cn('w-full space-y-2 rounded-lg border bg-white p-2', variasFilas ? 'max-w-sm md:max-w-3xl' : 'max-w-sm md:max-w-md', className)}>
      <DibujoProducto tipo={tipo} ubicaciones={ubicaciones} disposicion="cuadricula" className={cn('block w-full', variasFilas && 'md:hidden')} />
      {variasFilas && <DibujoProducto tipo={tipo} ubicaciones={ubicaciones} disposicion="fila" className="hidden w-full md:block" />}
      {fuera && <figcaption className="text-sm font-medium break-words">{fuera}</figcaption>}
    </figure>
  )
}

/** ¿Hay dibujo para esa ubicación? Las escritas a mano no lo tienen. */
export const tieneVista = (tipo: string, ubicacion: string) =>
  DIBUJOS[tipo]?.vistas.some((v) => v.zonas.some((z) => igual(z.nombre, ubicacion))) ?? false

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
  const tono = tonoUbicacion(numero)
  // El título baja el dibujo 18 y con él sus letreros: sin esto, “DERECHA” e “IZQUIERDA” salen cortados.
  const alto = Math.max(vista.altoVista, vista.pies && vista.pieY ? vista.pieY + 18 + 4 : 0)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${vista.ancho} ${alto}`}
      fontFamily="Arial, Helvetica, sans-serif"
      role="img"
      aria-label={`${tipo}, vista ${vista.titulo.toLowerCase()}: va en ${ubicacion}`}
      className={className}
    >
      <text
        x={vista.ancho / 2}
        y={14}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        letterSpacing="0.06em"
        fill={ETIQUETA_TXT}
      >
        {vista.titulo}
      </text>
      <g transform="translate(0 18)">
        <g fill={PAPEL} stroke={TINTA} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
          {vista.dibujo}
        </g>
        {vista.pies?.map(([x, texto]) => (
          <text key={texto} x={x} y={vista.pieY} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={ETIQUETA_TXT}>
            {texto}
          </text>
        ))}
        <path d={zona.d} fill={tono.suave} fillOpacity={0.78} stroke={tono.fuerte} strokeWidth={2.5} strokeLinejoin="round" />
        <g transform={`translate(${zona.x} ${zona.y})`}>
          <Numero tipo={clase}>{numero}</Numero>
        </g>
      </g>
    </svg>
  )
}

/** En cuadrícula en celular y en fila donde cabe. */
export function DibujoTocable(props: Omit<Parameters<typeof DibujoProducto>[0], 'disposicion' | 'className'>) {
  const variasFilas = DIBUJOS[props.tipo]?.vistas.some((v) => v.y > 0)
  return (
    <>
      <DibujoProducto
        {...props}
        disposicion="cuadricula"
        className={cn('mx-auto block w-full max-w-md touch-manipulation select-none', variasFilas && 'md:hidden')}
      />
      {variasFilas && (
        <DibujoProducto {...props} disposicion="fila" className="mx-auto hidden w-full max-w-3xl touch-manipulation select-none md:block" />
      )}
    </>
  )
}

/**
 * Para elegir ubicaciones tocando el dibujo.
 * - Mientras la ubicación activa no tiene zona elegida (o se toca "Cambiar zona"),
 *   se muestran todas las zonas punteadas.
 * - Al elegir una zona, las demás zonas vacías se ocultan para evitar ruido visual.
 */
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
  const [editandoId, setEditandoId] = useState<string | null>(null)
  if (!tieneDiagrama(tipo) || ubicaciones.length === 0) return null
  // Sin elegir ninguna: la primera que falta por colocar.
  const actual = ubicaciones.find((u) => u.id === activa) ?? ubicaciones.find((u) => !u.ubicacion.trim()) ?? ubicaciones[0]
  const numeroActual = ubicaciones.indexOf(actual) + 1
  const yaElegida = actual.ubicacion.trim().length > 0
  const eligiendo = !yaElegida || editandoId === actual.id
  const fuera = fueraDelDibujo(tipo, ubicaciones)

  function elegirZona(zona: string) {
    onActivar(actual.id)
    onUbicar(actual.id, zona)
    setEditandoId(null)
  }

  return (
    <div role="group" aria-label="Elegir ubicación en el dibujo" className="space-y-3 rounded-lg border bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {eligiendo ? (
            <>Toca el dibujo para ubicar #{numeroActual}</>
          ) : (
            <>
              Ubicación #{numeroActual}: <span className="font-semibold">{actual.ubicacion.trim()}</span>
            </>
          )}
        </p>
        {yaElegida && (
          <Button
            type="button"
            variant="outline"
            className="h-9 px-3 text-xs"
            onClick={() => setEditandoId(eligiendo ? null : actual.id)}
          >
            <Pencil className="size-3.5" aria-hidden />
            {eligiendo ? 'Listo' : 'Cambiar zona'}
          </Button>
        )}
      </div>

      {ubicaciones.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {ubicaciones.map((u, i) => (
            <button
              key={u.id}
              type="button"
              aria-pressed={u === actual}
              className={cn(
                'flex min-h-11 max-w-full items-center gap-2 rounded-lg border px-3 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                u === actual ? 'border-primary bg-secondary/50 font-semibold ring-1 ring-primary' : 'bg-background hover:bg-accent',
              )}
              onClick={() => {
                onActivar(u.id)
                setEditandoId(null)
              }}
            >
              <NumeroUbicacion numero={i + 1} tipo={u.tipo} />
              <span className="min-w-0 break-words">{u.ubicacion.trim() || 'Sin elegir'}</span>
            </button>
          ))}
        </div>
      )}

      <DibujoTocable
        tipo={tipo}
        ubicaciones={ubicaciones}
        activa={actual.id}
        mostrarVacias={eligiendo}
        onTocar={eligiendo ? elegirZona : undefined}
      />
      {fuera && <p className="text-sm break-words">{fuera}</p>}
    </div>
  )
}
