import { memo, type ReactElement } from 'react'
import { findPart, isBuilding, sizeOf, spanOf, type BuildingId, type CategoryId, type Scale, type TilePart, type ToolId } from './parts'
import { COLS, colOf, rowOf, type Ground, type Town } from './town'
import { artId, bodyKey, railKey, roadKey, windowKey } from './sharedArt'
import { directions, pathOf, segmentsOf } from './trackGeometry'
import { CAR_COLORS, SERVICE_COLORS, TRAIN_COLORS, type VehicleKind } from './vehicles'
import styles from './PartArt.module.css'

// まちの え。どの マスも 0〜100 の viewBox に えがく。
// おおきな たてもの（2マス いじょう）は よこ 100×よこの マスかず・たて 100×たての マスかず に えがき、
// それぞれの マスには じぶんの ぶんだけ ずらして うつす。
// まど（windows）は よるに あかりが つくので、からだ（body）とは わけて もつ。

type Rect = readonly [x: number, y: number, width: number, height: number]
type Bulb = readonly [cx: number, cy: number, r: number]
type BuildingArt = { body: ReactElement; windows?: readonly Rect[]; bulbs?: readonly Bulb[]; nightDisplay?: ReactElement }

const LINE = { stroke: '#46404f', strokeWidth: 2.4, strokeLinejoin: 'round' as const }
const shadow = <ellipse cx="50" cy="88" rx="38" ry="5" fill="#00000026" />

function Clock({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return <g>
    <circle cx={cx} cy={cy} r={r} fill="#ffffff" {...LINE} strokeWidth={1.8} />
    <path d={`M${cx} ${cy - r * 0.65} L${cx} ${cy} L${cx + r * 0.5} ${cy}`} stroke="#46404f" strokeWidth={1.6} fill="none" strokeLinecap="round" />
  </g>
}

function grid(xs: readonly number[], ys: readonly number[], width: number, height: number): Rect[] {
  return ys.flatMap((y) => xs.map((x) => [x, y, width, height] as const))
}

/** よこ 2マスぶんの たてものの かげ。 */
const wideShadow = <ellipse cx="100" cy="88" rx="88" ry="5" fill="#00000026" />

/** おりの さく。 */
const PEN = { stroke: '#8d5a2b', strokeWidth: 3, strokeDasharray: '6 3' }

/** もりの き（cx, cy, はんけい, はの いろ）。うしろ（うえ）から じゅんに えがく。 */
const FOREST_TREES = [
  [124, 40, 26, '#4caf50'], [56, 48, 24, '#3f9b46'], [168, 78, 20, '#3f9b46'], [90, 92, 26, '#4caf50'],
  [38, 112, 22, '#5cb85c'], [148, 124, 26, '#3f9b46'], [70, 150, 22, '#4caf50'], [118, 162, 18, '#5cb85c'],
] as const

function Penguin({ x, y }: { x: number; y: number }) {
  return <g>
    <ellipse cx={x} cy={y} rx="7" ry="10" fill="#2b2d42" />
    <ellipse cx={x} cy={y + 2} rx="4.5" ry="7" fill="#ffffff" />
    <path d={`M${x - 2} ${y - 5} L${x + 2} ${y - 5} L${x} ${y - 2} Z`} fill="#ffa94d" />
  </g>
}

function Cow({ x, y }: { x: number; y: number }) {
  return <g>
    {[x - 10, x - 4, x + 6, x + 12].map((leg) => <rect key={leg} x={leg - 1.5} y={y + 6} width="3.5" height="11" fill="#46404f" />)}
    <ellipse cx={x} cy={y + 2} rx="17" ry="10" fill="#ffffff" {...LINE} strokeWidth={1.8} />
    <ellipse cx={x - 5} cy={y} rx="5" ry="4" fill="#46404f" />
    <ellipse cx={x + 8} cy={y + 5} rx="4" ry="3" fill="#46404f" />
    <ellipse cx={x + 19} cy={y - 4} rx="7" ry="6" fill="#ffffff" {...LINE} strokeWidth={1.6} />
    <ellipse cx={x + 22} cy={y - 1} rx="4" ry="3" fill="#ffc9c9" />
  </g>
}

const chartStars: readonly Bulb[] = [[24, 31, 3], [35, 45, 3], [48, 28, 3], [61, 42, 3], [75, 27, 3]]

const departureDisplay = <g>
  <path d="M20 31 H48 M20 44 H41" stroke="#ffbd61" strokeWidth="4" strokeDasharray="5 2" />
  <path d="M57 32 H77 L72 27 M77 32 L72 37 M76 46 H56 L61 41 M56 46 L61 51"
        fill="none" stroke="#99dbac" strokeWidth="3" />
</g>

const BUILDINGS: Record<BuildingId, BuildingArt> = {
  house: {
    body: <g>{shadow}
      <rect x="64" y="20" width="9" height="18" fill="#a65b3e" {...LINE} />
      <rect x="20" y="46" width="60" height="40" fill="#fff3d6" {...LINE} />
      <path d="M12 50 L50 16 L88 50 Z" fill="#ef5a4f" {...LINE} />
      <rect x="44" y="62" width="13" height="24" rx="2" fill="#b9773f" {...LINE} />
    </g>,
    windows: [[25, 56, 13, 11], [63, 56, 13, 11]],
  },
  'house-blue': {
    body: <g>{shadow}
      <rect x="22" y="40" width="56" height="46" fill="#f4f0ff" {...LINE} />
      <path d="M14 44 L30 18 L70 18 L86 44 Z" fill="#4d8be8" {...LINE} />
      <rect x="58" y="65" width="12" height="21" rx="2" fill="#7a5a44" {...LINE} />
    </g>,
    windows: [[28, 50, 12, 10], [58, 50, 12, 10], [28, 68, 12, 10]],
  },
  apartment: {
    body: <g>{shadow}
      <rect x="20" y="18" width="60" height="68" fill="#f6d7a7" {...LINE} />
      <rect x="17" y="12" width="66" height="8" fill="#b97a4b" {...LINE} />
      <rect x="44" y="72" width="12" height="14" fill="#7b5a43" {...LINE} />
    </g>,
    windows: [...grid([26, 44, 62], [26, 39, 52], 12, 9), [26, 72, 12, 9], [62, 72, 12, 9]],
  },
  tower: {
    body: <g>{shadow}
      <rect x="30" y="8" width="40" height="78" fill="#8fc1ea" {...LINE} />
      <rect x="27" y="4" width="46" height="6" fill="#4f78a8" {...LINE} />
      <rect x="44" y="74" width="12" height="12" fill="#3f5f86" {...LINE} />
    </g>,
    windows: grid([35, 53], [14, 24, 34, 44, 54, 64], 12, 6),
  },
  shop: {
    body: <g>{shadow}
      <rect x="12" y="38" width="76" height="48" fill="#ffffff" {...LINE} />
      <rect x="10" y="29" width="80" height="12" fill="#2fa56b" {...LINE} />
      <rect x="12" y="41" width="76" height="6" fill="#f08c2e" />
      <path d="M42 33 L58 33" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
    </g>,
    windows: [[18, 56, 30, 20], [54, 56, 16, 30]],
  },
  cake: {
    body: <g>{shadow}
      <rect x="16" y="44" width="68" height="42" fill="#ffe1ec" {...LINE} />
      <rect x="12" y="40" width="76" height="9" fill="#f06d9b" {...LINE} />
      {[19, 31, 43, 55, 67, 79].map((cx) => <circle key={cx} cx={cx} cy="50" r="5" fill="#f06d9b" />)}
      <rect x="36" y="22" width="28" height="18" rx="3" fill="#fff8f0" {...LINE} />
      <rect x="36" y="22" width="28" height="6" rx="3" fill="#ff9ec0" />
      <circle cx="50" cy="17" r="5" fill="#e53935" {...LINE} strokeWidth={1.8} />
      <rect x="58" y="62" width="14" height="24" rx="2" fill="#b26a4a" {...LINE} />
    </g>,
    windows: [[22, 60, 28, 16]],
  },
  office: {
    body: <g>{shadow}
      <rect x="22" y="8" width="56" height="78" fill="#aebfd3" {...LINE} />
      <rect x="19" y="4" width="62" height="6" fill="#6f7f95" {...LINE} />
      <rect x="43" y="74" width="14" height="12" fill="#4c5a6e" {...LINE} />
    </g>,
    windows: grid([28, 44, 60], [15, 27, 39, 51, 63], 12, 7),
  },
  depart: {
    body: <g>{shadow}
      <path d="M50 22 L50 5" stroke="#46404f" strokeWidth="2" />
      <path d="M50 5 L64 9 L50 13 Z" fill="#ffd43b" {...LINE} strokeWidth={1.6} />
      <rect x="8" y="28" width="84" height="58" fill="#f3dfbf" {...LINE} />
      <rect x="6" y="21" width="88" height="9" fill="#c0504d" {...LINE} />
      <rect x="34" y="61" width="32" height="6" fill="#c0504d" {...LINE} strokeWidth={1.8} />
    </g>,
    windows: [...grid([14, 33, 53, 72], [36, 49], 14, 9), [38, 67, 24, 19]],
  },
  factory: {
    body: <g>{shadow}
      <g className={styles.smoke}>
        <circle cx="78" cy="10" r="6" fill="#e9ecef" />
        <circle cx="86" cy="6" r="4" fill="#dee2e6" />
      </g>
      <rect x="70" y="18" width="12" height="68" fill="#b5583a" {...LINE} />
      <rect x="70" y="26" width="12" height="5" fill="#ffffff" />
      <path d="M10 86 L10 52 L24 40 L24 52 L38 40 L38 52 L52 40 L52 52 L66 40 L66 86 Z" fill="#cfc6b8" {...LINE} />
      <rect x="28" y="70" width="14" height="16" fill="#7e7468" {...LINE} />
    </g>,
    windows: [[15, 58, 10, 8], [48, 58, 10, 8], [48, 72, 10, 8]],
  },
  school: {
    body: <g>{shadow}
      <rect x="38" y="20" width="24" height="24" fill="#fff1d6" {...LINE} />
      <path d="M34 22 L50 8 L66 22 Z" fill="#e57373" {...LINE} />
      <rect x="10" y="42" width="80" height="44" fill="#fff1d6" {...LINE} />
      <rect x="8" y="38" width="84" height="6" fill="#8d6e63" {...LINE} />
      <Clock cx={50} cy={31} r={7} />
      <rect x="43" y="66" width="14" height="20" fill="#a0703c" {...LINE} />
    </g>,
    windows: grid([16, 28, 62, 74], [50, 68], 10, 9),
  },
  hospital: {
    body: <g>{shadow}
      <rect x="14" y="24" width="72" height="62" fill="#ffffff" {...LINE} />
      <rect x="12" y="19" width="76" height="7" fill="#9fb3c8" {...LINE} />
      <rect x="45" y="30" width="10" height="26" fill="#e53935" />
      <rect x="37" y="38" width="26" height="10" fill="#e53935" />
    </g>,
    windows: [[20, 32, 12, 10], [68, 32, 12, 10], [20, 52, 12, 10], [68, 52, 12, 10], [42, 68, 16, 18]],
  },
  fire: {
    body: <g>{shadow}
      <rect x="72" y="8" width="12" height="22" fill="#e2483d" {...LINE} />
      <rect x="12" y="32" width="76" height="54" fill="#e2483d" {...LINE} />
      <rect x="10" y="26" width="80" height="8" fill="#9e2a22" {...LINE} />
      {[18, 54].map((x) => <g key={x}>
        <rect x={x} y="56" width="28" height="30" fill="#f1eee8" {...LINE} />
        {[63, 70, 77].map((y) => <path key={y} d={`M${x + 2} ${y} L${x + 26} ${y}`} stroke="#c9c2b8" strokeWidth="2" />)}
      </g>)}
    </g>,
    windows: grid([20, 44, 68], [38], 12, 10),
  },
  police: {
    body: <g>{shadow}
      <rect x="43" y="16" width="14" height="10" rx="3" fill="#e53935" {...LINE} strokeWidth={1.8} />
      <rect x="14" y="34" width="72" height="52" fill="#eef3fb" {...LINE} />
      <rect x="12" y="26" width="76" height="11" fill="#2f4fa2" {...LINE} />
      <path d="M50 27 L52.4 30.4 L56.4 30.8 L53.4 33.4 L54.2 37 L50 35 L45.8 37 L46.6 33.4 L43.6 30.8 L47.6 30.4 Z" fill="#ffd43b" />
      <rect x="43" y="64" width="14" height="22" fill="#6a7fb3" {...LINE} />
    </g>,
    windows: grid([20, 66], [46, 66], 14, 11),
  },
  station: {
    body: <g>{shadow}
      <rect x="14" y="40" width="72" height="46" fill="#f2e4c9" {...LINE} />
      <path d="M6 42 L18 24 L82 24 L94 42 Z" fill="#5f7d95" {...LINE} />
      <Clock cx={50} cy={33} r={6} />
    </g>,
    windows: [[20, 50, 12, 10], [68, 50, 12, 10], [40, 60, 20, 26]],
  },
  tree: {
    body: <g>{shadow}
      <rect x="45" y="56" width="10" height="31" rx="2" fill="#8d5a2b" {...LINE} />
      <circle cx="50" cy="40" r="26" fill="#4caf50" {...LINE} />
      <circle cx="40" cy="32" r="8" fill="#7dd181" />
    </g>,
  },
  willow: {
    body: <g>{shadow}
      <path d="M42 84 Q48 64 43 37 L54 35 Q51 61 57 84 Z" fill="#916a45" {...LINE} />
      <path d="M15 49 Q17 15 48 13 Q78 10 85 44 Q65 32 52 44 Q34 35 15 49 Z" fill="#83b65f" {...LINE} />
      {[[21, 37, 69], [32, 31, 62], [44, 30, 54], [57, 29, 62], [69, 32, 71], [79, 38, 65]].map(([x, y, end]) =>
        <path key={x} d={`M${x} ${y} Q${x + 6} ${y + 13} ${x - 2} ${end}`}
          fill="none" stroke="#6b9f55" strokeWidth="6" strokeLinecap="round" />)}
    </g>,
  },
  'apple-tree': {
    body: <g>{shadow}
      <path d="M43 85 L46 51 H54 L58 85 Z" fill="#92623e" {...LINE} />
      <path d="M20 47 Q10 29 32 23 Q46 5 63 19 Q85 18 83 39 Q95 60 67 65 Q42 74 23 62 Q15 58 20 47 Z" fill="#73ad50" {...LINE} />
      {[[30, 40], [52, 30], [69, 46], [45, 55]].map(([x, y]) => <g key={x}>
        <path d={`M${x} ${y} q0 -5 3 -8`} stroke="#69462b" strokeWidth="2" fill="none" />
        <circle cx={x} cy={y} r="5" fill="#df463f" />
        <circle cx={x - 1.5} cy={y - 1.5} r="1.3" fill="#ffe7c7" />
      </g>)}
    </g>,
  },
  sakura: {
    body: <g>{shadow}
      <rect x="45" y="56" width="10" height="31" rx="2" fill="#7b4a2c" {...LINE} />
      <circle cx="50" cy="40" r="26" fill="#f8bbd0" {...LINE} />
      {[[38, 32], [58, 28], [62, 46], [42, 50], [50, 38]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="#ff86b0" />)}
    </g>,
  },
  flowers: {
    body: <g>
      <ellipse cx="50" cy="58" rx="42" ry="32" fill="#7cc35a" {...LINE} />
      {[[30, 46, '#ff6b81'], [50, 38, '#ffd43b'], [70, 46, '#b197fc'], [36, 64, '#ff8cc6'], [62, 64, '#74c0fc'], [50, 78, '#ff922b'], [22, 62, '#ffd43b'], [78, 62, '#ff6b81']].map(([cx, cy, color]) => <g key={`${cx}-${cy}`}>
        <circle cx={cx} cy={cy} r="7" fill={color as string} />
        <circle cx={cx} cy={cy} r="2.6" fill="#fff6cc" />
      </g>)}
    </g>,
  },
  farm: {
    body: <g>
      <rect x="8" y="12" width="84" height="76" rx="8" fill="#b07a4a" {...LINE} />
      {[26, 44, 62, 80].map((y) => <g key={y}>
        <path d={`M16 ${y} L84 ${y}`} stroke="#8a5a32" strokeWidth="6" strokeLinecap="round" />
        {[24, 42, 60, 76].map((x) => <path key={x} d={`M${x} ${y - 3} q-6 -8 -1 -11 q5 3 1 11 q2 -9 8 -9 q0 7 -8 9`} fill="#5cb85c" />)}
      </g>)}
    </g>,
  },
  park: {
    body: <g>
      <rect x="8" y="10" width="84" height="80" rx="16" fill="#a8e07a" {...LINE} />
      <circle cx="34" cy="66" r="15" fill="#f1d9a6" {...LINE} strokeWidth={1.8} />
      <rect x="23" y="34" width="6" height="14" fill="#8d5a2b" />
      <circle cx="26" cy="28" r="12" fill="#43a047" {...LINE} strokeWidth={1.8} />
      <rect x="56" y="30" width="5" height="36" fill="#ff8a3d" {...LINE} strokeWidth={1.6} />
      <path d="M60 32 L84 64" stroke="#ffb703" strokeWidth="7" strokeLinecap="round" />
      <rect x="54" y="27" width="12" height="5" fill="#ff8a3d" {...LINE} strokeWidth={1.6} />
      <rect x="58" y="74" width="24" height="5" rx="2" fill="#8d5a2b" />
    </g>,
  },
  fountain: {
    body: <g>
      <ellipse cx="50" cy="70" rx="40" ry="17" fill="#cfd8dc" {...LINE} />
      <ellipse cx="50" cy="68" rx="32" ry="11" fill="#64c4ef" />
      <rect x="46" y="40" width="8" height="28" fill="#b0bec5" {...LINE} strokeWidth={1.8} />
      <ellipse cx="50" cy="40" rx="13" ry="4" fill="#cfd8dc" {...LINE} strokeWidth={1.8} />
      <g className={styles.spray} fill="none" stroke="#7fd3ff" strokeWidth="4" strokeLinecap="round">
        <path d="M50 36 Q38 10 26 36" />
        <path d="M50 36 Q62 10 74 36" />
        <path d="M50 36 L50 10" />
      </g>
    </g>,
  },
  ferris: {
    body: <g>
      <path d="M50 46 L28 86 M50 46 L72 86" stroke="#6d6875" strokeWidth="5" strokeLinecap="round" />
      <rect x="20" y="84" width="60" height="5" rx="2" fill="#6d6875" />
      <g className={styles.spin}>
        <circle cx="50" cy="46" r="34" fill="none" stroke="#e05d8f" strokeWidth="4" />
        {[0, 45, 90, 135].map((angle) => <path key={angle} d="M16 46 L84 46" transform={`rotate(${angle} 50 46)`} stroke="#e05d8f" strokeWidth="2" />)}
        {['#ffd43b', '#4dabf7', '#69db7c', '#ff8787', '#b197fc', '#ffa94d', '#63e6be', '#f783ac'].map((color, index) => {
          const angle = (index * Math.PI) / 4
          return <circle key={color} cx={50 + Math.cos(angle) * 34} cy={46 + Math.sin(angle) * 34} r="6" fill={color} {...LINE} strokeWidth={1.6} />
        })}
      </g>
      <circle cx="50" cy="46" r="5" fill="#ffffff" {...LINE} strokeWidth={1.8} />
    </g>,
    bulbs: [0, 1, 2, 3, 4, 5, 6, 7].map((index) => {
      const angle = Math.PI / 8 + (index * Math.PI) / 4
      return [50 + Math.cos(angle) * 34, 46 + Math.sin(angle) * 34, 2.4] as const
    }),
  },
  castle: {
    body: <g>{shadow}
      {[10, 72].map((x) => <g key={x}>
        <rect x={x} y="30" width="18" height="56" fill="#ddd4c4" {...LINE} />
        <path d={`M${x - 2} 32 L${x + 9} 6 L${x + 20} 32 Z`} fill="#5c7cfa" {...LINE} />
      </g>)}
      <rect x="28" y="52" width="44" height="34" fill="#e8e1d5" {...LINE} />
      {[28, 40, 52, 64].map((x) => <rect key={x} x={x} y="46" width="8" height="7" fill="#e8e1d5" {...LINE} strokeWidth={1.8} />)}
      <rect x="36" y="34" width="28" height="52" fill="#efe8dc" {...LINE} />
      <path d="M33 36 L50 12 L67 36 Z" fill="#e64980" {...LINE} />
      <path d="M42 86 L42 72 Q50 62 58 72 L58 86 Z" fill="#7b5a3c" {...LINE} />
    </g>,
    windows: [[16, 42, 6, 9], [78, 42, 6, 9], [46, 44, 8, 10]],
  },
  'tv-tower': {
    body: <g>
      <ellipse cx="50" cy="89" rx="26" ry="4" fill="#00000026" />
      <g stroke="#f76707" strokeLinecap="round">
        <path d="M28 88 L46 34 M72 88 L54 34" strokeWidth="5" />
        <path d="M34 70 L66 70 M39 52 L61 52 M28 88 L66 70 M72 88 L34 70 M34 70 L61 52 M66 70 L39 52" stroke="#ffffff" strokeWidth="3" />
      </g>
      <path d="M46.5 38 L50 3 L53.5 38 Z" fill="#f76707" {...LINE} strokeWidth={1.6} />
      <rect x="36" y="37" width="28" height="10" rx="3" fill="#ffffff" {...LINE} />
    </g>,
    windows: [[39, 40, 22, 4]],
    bulbs: [[50, 5, 2.6]],
  },
  watermill: {
    body: <g>{shadow}
      <rect x="15" y="44" width="51" height="36" fill="#e2bf89" {...LINE} />
      <path d="M9 45 L38 20 L72 45 Z" fill="#8c624c" {...LINE} />
      <rect x="25" y="56" width="12" height="24" fill="#80573e" {...LINE} />
      <circle cx="67" cy="63" r="19" fill="#c79461" {...LINE} />
      {[0, 45, 90, 135].map((angle) => <path key={angle} d="M50 63 H84" transform={`rotate(${angle} 67 63)`} stroke="#754b34" strokeWidth="3" />)}
      <circle cx="67" cy="63" r="4" fill="#5e4a40" />
    </g>,
  },
  windmill: {
    body: <g>{shadow}
      <path d="M36 86 L40 40 L60 40 L64 86 Z" fill="#f2e2c4" {...LINE} />
      <path d="M37 42 Q50 24 63 42 Z" fill="#c0504d" {...LINE} />
      <rect x="45" y="70" width="10" height="16" rx="2" fill="#8d5a2b" {...LINE} strokeWidth={1.8} />
      <g className={styles.spin}>
        {[0, 90, 180, 270].map((angle) => <g key={angle} transform={`rotate(${angle} 50 36)`}>
          <rect x="46" y="6" width="8" height="29" fill="#ffffff" {...LINE} strokeWidth={1.6} />
          <path d="M46 14 L54 14 M46 22 L54 22" stroke="#c9b48a" strokeWidth="1.5" />
        </g>)}
      </g>
      <circle cx="50" cy="36" r="4" fill="#6d6875" />
    </g>,
    windows: [[46, 52, 8, 9]],
  },
  icecream: {
    body: <g>{shadow}
      <rect x="16" y="42" width="68" height="44" fill="#fff0f6" {...LINE} />
      <rect x="12" y="34" width="76" height="10" fill="#74c0fc" {...LINE} />
      {[20, 36, 52, 68].map((x) => <rect key={x} x={x} y="35" width="8" height="8" fill="#ffffff" />)}
      <path d="M41 24 L59 24 L50 34 Z" fill="#e0a458" {...LINE} strokeWidth={1.8} />
      <circle cx="45" cy="19" r="7" fill="#ff8cc6" {...LINE} strokeWidth={1.8} />
      <circle cx="55" cy="19" r="7" fill="#fff3bf" {...LINE} strokeWidth={1.8} />
      <circle cx="50" cy="11" r="6.5" fill="#8ce99a" {...LINE} strokeWidth={1.8} />
      <rect x="60" y="62" width="14" height="24" rx="2" fill="#c2255c" {...LINE} />
    </g>,
    windows: [[22, 54, 30, 18]],
  },
  bakery: {
    body: <g>{shadow}
      <rect x="60" y="14" width="10" height="20" fill="#8d5a2b" {...LINE} />
      <rect x="16" y="40" width="68" height="46" fill="#fbe3c0" {...LINE} />
      <path d="M10 44 L24 28 L76 28 L90 44 Z" fill="#a0522d" {...LINE} />
      <ellipse cx="38" cy="24" rx="15" ry="8" fill="#e8a849" {...LINE} strokeWidth={1.8} />
      <path d="M31 21 L34 27 M37 20 L40 27 M43 21 L46 27" stroke="#b8742a" strokeWidth="2" strokeLinecap="round" />
      <rect x="58" y="62" width="14" height="24" rx="2" fill="#8d5a2b" {...LINE} />
    </g>,
    windows: [[22, 52, 28, 18]],
  },
  chalet: {
    body: <g>{shadow}
      <path d="M14 79 L48 14 L87 79 Z" fill="#e7bb87" {...LINE} />
      <path d="M10 79 L46 10 L54 10 L91 79 L83 82 L50 22 L18 82 Z" fill="#448e92" {...LINE} />
      <rect x="42" y="58" width="16" height="22" rx="2" fill="#905533" {...LINE} />
      <rect x="45" y="39" width="10" height="10" rx="2" fill="#bce6e9" {...LINE} />
      <path d="M19 83 H82" stroke="#875f43" strokeWidth="5" />
    </g>,
    windows: [[45, 39, 10, 10]],
  },
  'log-house': {
    body: <g>{shadow}
      <rect x="62" y="22" width="9" height="18" fill="#868e96" {...LINE} />
      <rect x="18" y="46" width="64" height="40" fill="#c8874f" {...LINE} />
      {[55, 64, 73].map((y) => <path key={y} d={`M18 ${y} L82 ${y}`} stroke="#8d5a2b" strokeWidth="2" />)}
      <path d="M10 50 L50 20 L90 50 Z" fill="#2f9e44" {...LINE} />
      <rect x="44" y="62" width="13" height="24" rx="2" fill="#6b3e1e" {...LINE} />
    </g>,
    windows: [[24, 57, 13, 11], [64, 57, 13, 11]],
  },
  'bread-cart': {
    body: <g>{shadow}
      <circle cx="29" cy="77" r="8" fill="#48535b" {...LINE} />
      <circle cx="67" cy="77" r="8" fill="#48535b" {...LINE} />
      <path d="M24 33 V62 M71 33 V62" stroke="#93623e" strokeWidth="4" />
      <path d="M15 35 L24 22 H70 L79 35 Z" fill="#81ada1" {...LINE} />
      <rect x="17" y="57" width="62" height="16" rx="3" fill="#ddb579" {...LINE} />
      {[29, 47, 65].map((x) => <g key={x} transform={`rotate(24 ${x} 50)`}>
        <rect x={x - 5} y="38" width="10" height="23" rx="5" fill="#d99b54" {...LINE} />
        <path d={`M${x - 3} 46 l5 -2 m-5 8 l5 -2`} stroke="#fff0cb" strokeWidth="2" />
      </g>)}
    </g>,
  },
  'flower-cart': {
    body: <g>{shadow}
      <path d="M20 62 L10 52 H5" fill="none" {...LINE} />
      {[30, 66].map((x) => <circle key={x} cx={x} cy="73" r="8" fill="#63524d" {...LINE} />)}
      <rect x="18" y="51" width="61" height="18" rx="3" fill="#d69a68" {...LINE} />
      {['#ea849a', '#f7c454', '#b397e4'].map((fill, i) => <g key={fill} transform={`translate(${31 + i * 18} 0)`}>
        <path d="M0 53 V35 M0 44 L-6 39" fill="none" stroke="#578957" strokeWidth="4" />
        {[-5, 0, 5].map((x) => <circle key={x} cx={x} cy={x === 0 ? 27 : 32} r="5" fill={fill} />)}
        <circle cy="32" r="3" fill="#ffe7a6" />
      </g>)}
    </g>,
  },
  'vegetable-stall': {
    body: <g>{shadow}
      <path d="M23 72 V29 M77 72 V29" stroke="#85613d" strokeWidth="5" />
      <path d="M14 34 L24 18 H76 L86 34Z" fill="#8fbc66" {...LINE} />
      <rect x="17" y="57" width="66" height="20" rx="2" fill="#c9985e" {...LINE} />
      {[28, 40].map((x) => <g key={x}>
        <path d={`M${x} 48 l7 1 -5 13Z`} fill="#ea903f" />
        <path d={`M${x + 3} 48 l-2 -6 m2 6 4 -5`} stroke="#56824c" strokeWidth="3" />
      </g>)}
      {[56, 70].map((x) => <g key={x}>
        <circle cx={x} cy="54" r="7" fill="#83aa5e" />
        <path d={`M${x - 4} 53 q4 8 8 -1`} fill="none" stroke="#527641" strokeWidth="2" />
      </g>)}
    </g>,
  },
  'apple-juice-stand': {
    body: <g>{shadow}
      <path d="M24 30 V69 M76 30 V69" stroke="#976843" strokeWidth="5" />
      <path d="M15 33 L24 19 H76 L85 33Z" fill="#c95f4d" {...LINE} />
      <path d="M32 20 L27 32 M50 20 V32 M68 20 L73 32" stroke="#ffedc9" strokeWidth="6" />
      <rect x="20" y="53" width="60" height="19" rx="2" fill="#d9a268" {...LINE} />
      <rect x="28" y="36" width="15" height="17" rx="3" fill="#efb44f" {...LINE} />
      <path d="M27 36 H44 M29 52 H42" stroke="#675f55" strokeWidth="3" />
      <path d="M49 44 H57 L56 52 H50Z M61 44 H69 L68 52 H62Z" fill="#fff2d4" {...LINE} />
    </g>,
  },
  'lemonade-stand': {
    body: <g>{shadow}
      <path d="M24 56 V26 M76 56 V26" stroke="#88684e" strokeWidth="5" />
      <rect x="17" y="20" width="66" height="13" rx="4" fill="#66ac9c" {...LINE} />
      <ellipse cx="50" cy="22" rx="14" ry="9" fill="#ffdb56" {...LINE} />
      <path d="M54 15 Q58 5 68 10 Q64 18 54 15" fill="#5a935d" />
      <rect x="17" y="54" width="66" height="23" rx="2" fill="#e6bf51" {...LINE} />
      {[33, 50, 67].map((x) => <g key={x}>
        <path d={`M${x - 5} 42 h10 l-2 11 h-6Z`} fill="#fff1a4" {...LINE} />
        <path d={`M${x} 43 l3 -7`} stroke="#d47669" strokeWidth="2" />
      </g>)}
    </g>,
  },
  'yoyo-fishing': {
    body: <g>{shadow}
      <path d="M16 45H84L78 70Q50 83 22 70Z" fill="#498daf" {...LINE} />
      <ellipse cx="50" cy="45" rx="34" ry="13" fill="#ade8eb" {...LINE} />
      {([[32, 44, '#fa7184'], [50, 48, '#ffcb51'], [66, 41, '#9993de']] as const).map(([x, y, color]) => <g key={x}>
        <circle cx={x} cy={y} r="7" fill={color} {...LINE} />
        <path d={`M${x - 4} ${y - 2}q4 -3 8 0`} fill="none" stroke="#fff3d6" strokeWidth="2" />
      </g>)}
      <path d="M74 18L62 34q-4 4 -6 0" fill="none" stroke="#785841" strokeWidth="3" />
    </g>,
  },
  'ekiben-stall': {
    body: <g>{shadow}
      <path d="M23 56V22 M77 56V22" stroke="#825b40" strokeWidth="5" />
      <path d="M20 16H80L85 29H15Z" fill="#508579" {...LINE} />
      <rect x="16" y="55" width="68" height="21" rx="2" fill="#bd895c" {...LINE} />
      {[25, 53].map((x) => <g key={x}>
        <rect x={x} y="42" width="23" height="13" rx="2" fill="#fff2d8" stroke="#944c40" strokeWidth="3" />
        <circle cx={x + 6} cy="48" r="2" fill="#c95650" />
        <path d={`M${x + 15} 47h5`} stroke="#eab751" strokeWidth="5" />
      </g>)}
    </g>,
  },
  'candy-apple-stall': {
    body: <g>{shadow}
      <path d="M22 60V22 M78 60V22" stroke="#805743" strokeWidth="5" />
      <path d="M20 17H80L86 29H14Z" fill="#cb5059" {...LINE} />
      {[32, 50, 68].map((x) => <g key={x}>
        <path d={`M${x} 46V60`} stroke="#9f744c" strokeWidth="3" />
        <circle cx={x} cy="44" r="8" fill="#dc3f42" {...LINE} />
        <circle cx={x - 2} cy="41" r="2" fill="#fff1d8" />
      </g>)}
      <rect x="16" y="57" width="68" height="19" rx="2" fill="#e9b97e" {...LINE} />
    </g>,
  },
  'shaved-ice': {
    body: <g>{shadow}
      <path d="M22 57 V22 M78 57 V22" stroke="#88664e" strokeWidth="5" />
      <rect x="16" y="18" width="68" height="9" rx="3" fill="#77bccc" {...LINE} />
      <path d="M58 27 H76 V44 L68 41 L58 44Z" fill="#fff5e1" {...LINE} />
      <path d="M67 29 V38 M62 32 L65 34 L62 37 M69 33 L73 30 M69 34 L73 37" stroke="#de777d" fill="none" strokeWidth="2" />
      <path d="M26 49 Q26 40 32 40 Q37 30 44 39 Q51 39 52 49Z" fill="#ef9aab" {...LINE} />
      <path d="M24 49 H54 L48 57 H30Z" fill="#b9e1ea" {...LINE} />
      <rect x="16" y="57" width="68" height="19" rx="2" fill="#77bccc" {...LINE} />
    </g>,
  },
  'beach-hut': {
    body: <g>{shadow}
      <rect x="20" y="35" width="60" height="40" fill="#e8ce9d" {...LINE} />
      <path d="M13 36 L48 16 L87 36Z" fill="#5aa6a4" {...LINE} />
      <rect x="29" y="44" width="42" height="19" fill="#53696b" {...LINE} />
      <path d="M27 43 H73 L78 52 H22Z" fill="#fff1ca" {...LINE} />
      <path d="M34 44 H41 L39 51 H31Z M52 44 H59 L61 51 H52Z" fill="#e99677" />
      <rect x="26" y="62" width="48" height="5" rx="1" fill="#bc8c60" {...LINE} />
    </g>,
  },
  'fruit-stand': {
    body: <g>{shadow}
      <path d="M21 37 V82 M79 37 V82" stroke="#815636" strokeWidth="5" />
      <path d="M23 20 H77 L88 40 H12 Z" fill="#ffd77f" {...LINE} />
      <path d="M34 21 H44 L42 39 H29 Z M57 21 H67 L73 39 H59 Z" fill="#e67753" />
      <rect x="16" y="61" width="68" height="23" rx="3" fill="#c68c56" {...LINE} />
      {['#d7463c', '#f8a42d', '#84ad45'].map((color, i) => <g key={color} fill={color} stroke="#865a34" strokeWidth="1.5">
        <circle cx={27 + i * 23} cy="54" r="5" />
        <circle cx={22 + i * 23} cy="60" r="5" />
        <circle cx={32 + i * 23} cy="60" r="5" />
      </g>)}
      <path d="M21 71 H79 M21 77 H79" stroke="#a26d42" strokeWidth="2" />
    </g>,
  },
  'flower-shop': {
    body: <g>{shadow}
      <rect x="16" y="40" width="68" height="46" fill="#fff9db" {...LINE} />
      <path d="M16 32 L84 32 L90 46 L10 46 Z" fill="#51cf66" />
      {[22, 38, 54, 70].map((x) => <path key={x} d={`M${x} 32 L${x + 8} 32 L${x + 9} 46 L${x - 1} 46 Z`} fill="#ffffff" />)}
      <path d="M16 32 L84 32 L90 46 L10 46 Z" fill="none" {...LINE} />
      <circle cx="50" cy="21" r="8" fill="#ff8cc6" {...LINE} strokeWidth={1.8} />
      <circle cx="50" cy="21" r="3" fill="#ffd43b" />
      <rect x="62" y="62" width="14" height="24" rx="2" fill="#2b8a3e" {...LINE} />
      {([[22, '#ff6b81'], [36, '#ffd43b'], [50, '#b197fc']] as const).map(([x, color]) => <g key={x}>
        <path d={`M${x - 5} 78 L${x + 5} 78 L${x + 4} 86 L${x - 4} 86 Z`} fill="#c0703c" {...LINE} strokeWidth={1.4} />
        <circle cx={x} cy="74" r="4.5" fill={color} {...LINE} strokeWidth={1.4} />
      </g>)}
    </g>,
    windows: [[22, 52, 30, 16]],
  },
  sushi: {
    body: <g>{shadow}
      <rect x="14" y="42" width="72" height="44" fill="#f3e5c8" {...LINE} />
      <path d="M6 46 L20 30 L80 30 L94 46 Z" fill="#495057" {...LINE} />
      <rect x="30" y="14" width="40" height="16" rx="4" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      {([[42, '#ff8a65'], [58, '#e03131']] as const).map(([x, color]) => <g key={x}>
        <ellipse cx={x} cy="25" rx="6" ry="3" fill="#ffffff" stroke="#46404f" strokeWidth="1.2" />
        <path d={`M${x - 7} 23 Q${x} 16 ${x + 7} 23 Z`} fill={color} stroke="#46404f" strokeWidth="1.2" />
      </g>)}
      <rect x="40" y="52" width="32" height="34" fill="#c8a26b" {...LINE} />
      {[40, 51, 62].map((x) => <rect key={x} x={x} y="46" width="10" height="16" fill="#1c3f7a" {...LINE} strokeWidth={1.4} />)}
      <path d="M80 50 L80 54" stroke="#46404f" strokeWidth="1.6" />
      <ellipse cx="80" cy="59" rx="4.5" ry="5.5" fill="#e03131" {...LINE} strokeWidth={1.6} />
    </g>,
    windows: [[19, 52, 15, 16]],
    bulbs: [[80, 59, 3.5]],
  },
  library: {
    body: <g>{shadow}
      <rect x="14" y="42" width="72" height="44" fill="#f8f0e3" {...LINE} />
      <path d="M8 44 L50 16 L92 44 Z" fill="#7b5ea7" {...LINE} />
      <path d="M38 32 L50 29 L62 32 L62 39 L50 36 L38 39 Z" fill="#ffffff" {...LINE} strokeWidth={1.4} />
      <path d="M50 29 L50 36" stroke="#46404f" strokeWidth="1.4" />
      {[22, 33, 67, 78].map((x) => <rect key={x} x={x - 3} y="46" width="6" height="34" fill="#ffffff" {...LINE} strokeWidth={1.4} />)}
      <rect x="10" y="80" width="80" height="6" fill="#d8ccb8" {...LINE} strokeWidth={1.6} />
      <rect x="43" y="60" width="14" height="20" rx="2" fill="#8d5a2b" {...LINE} />
    </g>,
    windows: [[40, 46, 20, 10]],
  },
  pizza: {
    body: <g>{shadow}
      <rect x="14" y="42" width="72" height="44" fill="#fff4e6" {...LINE} />
      <rect x="10" y="34" width="80" height="10" fill="#2f9e44" {...LINE} />
      {[18, 42, 66].map((x) => <rect key={x} x={x} y="35" width="12" height="8" fill="#ffffff" />)}
      {[30, 54].map((x) => <rect key={x} x={x} y="35" width="12" height="8" fill="#e03131" />)}
      <path d="M50 6 L68 30 Q50 36 32 30 Z" fill="#ffd43b" {...LINE} strokeWidth={1.8} />
      <path d="M32 30 Q50 36 68 30" stroke="#e0a458" strokeWidth="4" fill="none" strokeLinecap="round" />
      {([[46, 20], [55, 25], [42, 27]] as const).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.8" fill="#e03131" />)}
      <rect x="58" y="58" width="16" height="28" rx="2" fill="#8d5a2b" {...LINE} />
    </g>,
    windows: [[22, 52, 28, 18]],
  },
  'toy-shop': {
    body: <g>{shadow}
      <rect x="14" y="42" width="72" height="44" fill="#e7f5ff" {...LINE} />
      <rect x="10" y="34" width="80" height="10" fill="#7950f2" {...LINE} />
      {([[30, 18, '#ff6b6b'], [50, 18, '#ffd43b'], [70, 18, '#4dabf7']] as const).map(([x, y, color]) => <rect key={x} x={x - 7} y={y} width="14" height="14" rx="2" fill={color} {...LINE} strokeWidth={1.6} />)}
      <circle cx="40" cy="12" r="6" fill="#69db7c" {...LINE} strokeWidth={1.6} />
      <path d="M40 18 L40 30" stroke="#46404f" strokeWidth="1.4" />
      <rect x="42" y="60" width="16" height="26" rx="2" fill="#ae3ec9" {...LINE} />
    </g>,
    windows: [[19, 52, 18, 16], [63, 52, 18, 16]],
  },
  museum: {
    body: <g>{shadow}
      <rect x="10" y="80" width="80" height="6" fill="#ced4da" {...LINE} strokeWidth={1.6} />
      <rect x="14" y="42" width="72" height="38" fill="#f8f9fa" {...LINE} />
      <path d="M8 44 L50 18 L92 44 Z" fill="#adb5bd" {...LINE} />
      {[22, 34, 66, 78].map((x) => <rect key={x} x={x - 3} y="46" width="6" height="34" fill="#ffffff" {...LINE} strokeWidth={1.4} />)}
      <path d="M38 34 Q44 26 52 30 Q56 26 60 30 L62 36 M44 34 L44 40 M56 34 L56 40" stroke="#46404f" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="43" y="58" width="14" height="22" rx="2" fill="#8d5a2b" {...LINE} />
    </g>,
    windows: [[42, 46, 16, 8]],
  },
  'city-hall': {
    body: <g>{shadow}
      <rect x="10" y="44" width="80" height="42" fill="#fff3bf" {...LINE} />
      <rect x="8" y="40" width="84" height="6" fill="#868e96" {...LINE} />
      <rect x="38" y="18" width="24" height="24" fill="#fff3bf" {...LINE} />
      <path d="M36 20 L50 10 L64 20 Z" fill="#1c7ed6" {...LINE} />
      <path d="M50 10 L50 2" stroke="#46404f" strokeWidth="1.6" />
      <path d="M50 2 L60 5 L50 8 Z" fill="#e03131" />
      <Clock cx={50} cy={30} r={7} />
      <rect x="42" y="64" width="16" height="22" fill="#a0703c" {...LINE} />
    </g>,
    windows: grid([16, 28, 62, 74], [52, 68], 10, 9),
  },
  bowling: {
    body: <g>{shadow}
      <rect x="10" y="44" width="80" height="42" fill="#d0ebff" {...LINE} />
      <rect x="8" y="38" width="84" height="8" fill="#1971c2" {...LINE} />
      <path d="M50 4 Q44 10 46 16 Q42 22 42 30 Q42 38 50 38 Q58 38 58 30 Q58 22 54 16 Q56 10 50 4 Z" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M45.5 18 L54.5 18 M45 21 L55 21" stroke="#e03131" strokeWidth="2" />
      <circle cx="70" cy="30" r="8" fill="#e03131" {...LINE} strokeWidth={1.8} />
      {([[68, 27], [72, 27], [70, 31]] as const).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill="#46404f" />)}
      <rect x="42" y="62" width="16" height="24" rx="2" fill="#495057" {...LINE} />
    </g>,
    windows: [[16, 52, 20, 14], [64, 52, 20, 14]],
    bulbs: [18, 34, 66, 82].map((x) => [x, 42, 2] as const),
  },
  donut: {
    body: <g>{shadow}
      <rect x="16" y="44" width="68" height="42" fill="#fff4e6" {...LINE} />
      <rect x="12" y="36" width="76" height="10" fill="#f783ac" {...LINE} />
      {[20, 36, 52, 68].map((x) => <rect key={x} x={x} y="37" width="8" height="8" fill="#ffffff" />)}
      <circle cx="50" cy="21" r="12" fill="#e0a458" {...LINE} strokeWidth={1.8} />
      <path d="M39 19 Q41 10 50 10 Q60 10 61 19 Q58 24 54 21 Q50 26 46 21 Q42 24 39 19 Z" fill="#f783ac" />
      <circle cx="50" cy="21" r="4" fill="#fff4e6" {...LINE} strokeWidth={1.6} />
      {([[44, 13, '#ffd43b'], [55, 13, '#74c0fc'], [42, 19, '#8ce99a'], [58, 18, '#ffffff']] as const).map(([x, y, color]) => <path key={`${x}-${y}`} d={`M${x} ${y} l2.5 -1.5`} stroke={color} strokeWidth="2" strokeLinecap="round" />)}
      <rect x="60" y="62" width="14" height="24" rx="2" fill="#a61e4d" {...LINE} />
    </g>,
    windows: [[22, 54, 30, 18]],
  },
  ramen: {
    body: <g>{shadow}
      <rect x="14" y="42" width="72" height="44" fill="#fff9db" {...LINE} />
      <rect x="10" y="34" width="80" height="10" fill="#e03131" {...LINE} />
      <path d="M56 6 L46 26 M61 7 L51 27" stroke="#c0703c" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M34 20 L66 20 Q64 33 50 33 Q36 33 34 20 Z" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M36 25 L64 25" stroke="#e03131" strokeWidth="2" />
      <path d="M40 20 q3 -3 6 0 q3 3 6 0 q3 -3 6 0" stroke="#fcc419" strokeWidth="2" fill="none" />
      <rect x="42" y="56" width="16" height="30" rx="2" fill="#8d5a2b" {...LINE} />
      {[42, 47.5, 53].map((x) => <rect key={x} x={x} y="56" width="5" height="11" fill="#1c3f7a" {...LINE} strokeWidth={1.2} />)}
      <path d="M74 50 L74 54" stroke="#46404f" strokeWidth="1.6" />
      <ellipse cx="74" cy="59" rx="4.5" ry="5.5" fill="#e03131" {...LINE} strokeWidth={1.6} />
    </g>,
    windows: [[19, 52, 16, 16]],
    bulbs: [[74, 59, 3.5]],
  },
  cinema: {
    body: <g>{shadow}
      <rect x="12" y="36" width="76" height="50" fill="#5f3dc4" {...LINE} />
      <rect x="18" y="20" width="64" height="18" rx="3" fill="#fff3bf" {...LINE} />
      <rect x="28" y="25" width="44" height="8" fill="#46404f" />
      {[31, 41, 51, 61].map((x) => <rect key={x} x={x} y="26.5" width="8" height="5" fill="#ffffff" />)}
      <rect x="32" y="56" width="36" height="4" fill="#e03131" {...LINE} strokeWidth={1.6} />
      <rect x="40" y="62" width="20" height="24" fill="#e03131" {...LINE} />
      <path d="M50 62 L50 86" stroke="#46404f" strokeWidth="1.8" />
    </g>,
    windows: [[18, 46, 14, 22], [68, 46, 14, 22]],
    bulbs: [22, 32, 42, 58, 68, 78].map((x) => [x, 20, 2.2] as const),
  },
  onsen: {
    body: <g>{shadow}
      <g className={styles.smoke}>
        <circle cx="24" cy="14" r="5" fill="#f1f3f5" />
        <circle cx="76" cy="12" r="5" fill="#f1f3f5" />
      </g>
      <rect x="16" y="46" width="68" height="40" fill="#f3e5c8" {...LINE} />
      <path d="M6 48 L22 30 L78 30 L94 48 Z" fill="#5c7cfa" {...LINE} />
      <rect x="36" y="10" width="28" height="22" rx="3" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M42 24 Q50 30 58 24" stroke="#e03131" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {[45, 50, 55].map((x) => <path key={x} d={`M${x} 23 q-2.5 -3 0 -5.5 q2.5 -2.5 0 -5`} stroke="#e03131" strokeWidth="1.8" fill="none" strokeLinecap="round" />)}
      <rect x="40" y="60" width="20" height="26" rx="2" fill="#8d5a2b" {...LINE} />
      <rect x="39" y="58" width="22" height="11" fill="#e03131" {...LINE} strokeWidth={1.6} />
      <path d="M50 58 L50 69" stroke="#ffffff" strokeWidth="1.4" />
    </g>,
    windows: [[22, 54, 12, 12], [66, 54, 12, 12]],
  },
  kindergarten: {
    body: <g>{shadow}
      {([[14, '#ff6b6b'], [10, '#ffd43b'], [6, '#4dabf7']] as const).map(([r, color]) => <path key={r} d={`M${42 - r} 40 A${r} ${r} 0 0 1 ${42 + r} 40`} stroke={color} strokeWidth="4" fill="none" />)}
      <rect x="12" y="44" width="60" height="42" fill="#fff3bf" {...LINE} />
      <rect x="8" y="38" width="68" height="8" rx="4" fill="#ff922b" {...LINE} />
      <path d="M35 86 L35 71 A7 7 0 0 1 49 71 L49 86 Z" fill="#74c0fc" {...LINE} />
      {[75, 79].map((x) => <path key={x} d={`M${x} 58 L${x} 86`} stroke="#46404f" strokeWidth="1.8" />)}
      {[64, 71, 78].map((y) => <path key={y} d={`M75 ${y} L79 ${y}`} stroke="#46404f" strokeWidth="1.6" />)}
      <rect x="73" y="54" width="10" height="4" fill="#fcc419" {...LINE} strokeWidth={1.6} />
      <path d="M83 54 L96 82 L92 85 L80 58 Z" fill="#ff6b6b" {...LINE} strokeWidth={1.8} />
    </g>,
    windows: [[18, 52, 12, 10], [54, 52, 12, 10]],
  },
  teacup: {
    body: <g>{shadow}
      <ellipse cx="50" cy="76" rx="42" ry="11" fill="#d0ebff" {...LINE} />
      <ellipse cx="50" cy="42" rx="14" ry="11" fill="#f783ac" {...LINE} />
      <ellipse cx="50" cy="31" rx="6" ry="3" fill="#f783ac" {...LINE} strokeWidth={1.6} />
      <path d="M63 40 Q72 36 74 28" stroke="#46404f" strokeWidth="5.4" fill="none" strokeLinecap="round" />
      <path d="M63 40 Q72 36 74 28" stroke="#f783ac" strokeWidth="3" fill="none" strokeLinecap="round" />
      {([[26, 58, '#ff8787'], [74, 58, '#69db7c'], [50, 68, '#ffd43b']] as const).map(([x, y, color]) => <g key={x} className={styles.bob}>
        <path d={`M${x + 9} ${y + 3} q7 1 4 8`} stroke="#46404f" strokeWidth="2.4" fill="none" />
        <path d={`M${x - 11} ${y} L${x + 11} ${y} Q${x + 10} ${y + 13} ${x} ${y + 13} Q${x - 10} ${y + 13} ${x - 11} ${y} Z`} fill={color} {...LINE} strokeWidth={1.8} />
        <ellipse cx={x} cy={y} rx="11" ry="3" fill="#ffffff" {...LINE} strokeWidth={1.6} />
      </g>)}
    </g>,
  },
  'post-office': {
    body: <g>{shadow}
      <rect x="14" y="38" width="62" height="48" fill="#fff5f0" {...LINE} />
      <rect x="10" y="30" width="70" height="10" fill="#e03131" {...LINE} />
      <circle cx="45" cy="19" r="9" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M40 15 L50 15 M40 19 L50 19 M45 19 L45 25" stroke="#e03131" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="38" y="62" width="14" height="24" rx="2" fill="#a61e1e" {...LINE} />
      <rect x="84" y="80" width="4" height="7" fill="#46404f" />
      <rect x="80" y="58" width="12" height="22" rx="4" fill="#e03131" {...LINE} strokeWidth={1.8} />
      <rect x="83" y="64" width="6" height="2" fill="#46404f" />
    </g>,
    windows: [[20, 48, 14, 12], [56, 48, 14, 12]],
  },
  'gas-station': {
    body: <g>{shadow}
      <rect x="58" y="50" width="32" height="36" fill="#f1f3f5" {...LINE} />
      {[16, 48].map((x) => <rect key={x} x={x} y="36" width="5" height="50" fill="#dee2e6" {...LINE} strokeWidth={1.4} />)}
      <rect x="8" y="26" width="84" height="12" rx="2" fill="#1c7ed6" {...LINE} />
      <rect x="9" y="34" width="82" height="3" fill="#fcc419" />
      <rect x="26" y="58" width="14" height="28" rx="2" fill="#e03131" {...LINE} />
      <rect x="29" y="62" width="8" height="7" fill="#ffffff" />
      <path d="M40 66 Q46 66 46 74 L46 80" stroke="#46404f" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="68" y="66" width="12" height="20" rx="2" fill="#495057" {...LINE} />
    </g>,
    windows: [[62, 54, 24, 9]],
    bulbs: [[32, 42, 3], [74, 42, 3]],
  },
  heliport: {
    body: <g>
      <rect x="8" y="12" width="84" height="76" rx="10" fill="#7d8590" {...LINE} />
      <circle cx="50" cy="50" r="30" fill="none" stroke="#fcc419" strokeWidth="4" />
      <path d="M38 34 L38 66 M62 34 L62 66 M38 50 L62 50" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      <path d="M58 55 L84 52 L84 58 Z" fill="#e03131" {...LINE} strokeWidth={1.6} />
      <ellipse cx="50" cy="55" rx="15" ry="10" fill="#e03131" {...LINE} />
      <ellipse cx="44" cy="53" rx="6" ry="5" fill="#cfeefe" />
      <path d="M38 67 L62 67" stroke="#46404f" strokeWidth="3" strokeLinecap="round" />
      <g className={styles.spin}>
        <path d="M22 45 L78 45 M50 31 L50 59" stroke="#46404f" strokeWidth="3.5" strokeLinecap="round" transform="rotate(20 50 45)" />
      </g>
    </g>,
    bulbs: [[16, 20, 3], [84, 20, 3], [16, 80, 3], [84, 80, 3]],
  },
  shrine: {
    body: <g>{shadow}
      <rect x="36" y="52" width="28" height="24" fill="#f1e3c6" {...LINE} />
      <path d="M30 55 L50 40 L70 55 Z" fill="#5c5f66" {...LINE} />
      <rect x="45" y="62" width="10" height="14" fill="#c92a2a" />
      <rect x="25" y="34" width="7" height="53" fill="#e8590c" {...LINE} strokeWidth={1.8} />
      <rect x="68" y="34" width="7" height="53" fill="#e8590c" {...LINE} strokeWidth={1.8} />
      <path d="M14 30 Q50 20 86 30 L86 26 Q50 14 14 26 Z" fill="#e8590c" {...LINE} strokeWidth={1.8} />
      <rect x="20" y="38" width="60" height="5" fill="#e8590c" {...LINE} strokeWidth={1.6} />
    </g>,
  },
  lighthouse: {
    body: <g>{shadow}
      <ellipse cx="50" cy="84" rx="26" ry="7" fill="#9aa5b1" {...LINE} />
      <path d="M38 84 L42 28 L58 28 L62 84 Z" fill="#ffffff" {...LINE} />
      <path d="M40.3 52 L59.7 52 L60.4 62 L39.6 62 Z M38.9 72 L61.1 72 L61.7 80 L38.3 80 Z" fill="#e03131" />
      <rect x="38" y="24" width="24" height="5" fill="#46404f" />
      <rect x="41" y="13" width="18" height="11" fill="#fff3b0" {...LINE} strokeWidth={1.8} />
      <path d="M38 14 L50 4 L62 14 Z" fill="#e03131" {...LINE} strokeWidth={1.8} />
    </g>,
    windows: [[46, 36, 8, 9]],
    bulbs: [[50, 18.5, 5]],
  },
  beach: {
    body: <g>
      <rect x="6" y="8" width="88" height="84" rx="18" fill="#f6dfa0" {...LINE} />
      <path d="M6 74 Q28 66 50 74 T94 74 L94 74 Q94 92 76 92 L24 92 Q6 92 6 74 Z" fill="#5bbde8" />
      <path d="M20 82 q6 -4 12 0 M60 84 q6 -4 12 0" stroke="#d6f3ff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M50 30 L46 66" stroke="#8d5a2b" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 36 Q48 8 78 30 Z" fill="#ff6b6b" {...LINE} />
      <path d="M40 22 L48 33 M58 18 L60 31" stroke="#ffffff" strokeWidth="5" />
      <rect x="18" y="52" width="24" height="12" rx="3" fill="#4dabf7" {...LINE} strokeWidth={1.6} transform="rotate(-8 30 58)" />
      <circle cx="74" cy="56" r="7" fill="#ffd43b" {...LINE} strokeWidth={1.6} />
      <path d="M68 53 Q74 58 80 53" stroke="#e03131" strokeWidth="2" fill="none" />
    </g>,
  },
  merry: {
    body: <g>{shadow}
      <ellipse cx="50" cy="78" rx="40" ry="9" fill="#f3d9fa" {...LINE} />
      {[22, 40, 60, 78].map((x) => <path key={x} d={`M${x} 40 L${x} 76`} stroke="#ffd43b" strokeWidth="3" />)}
      {([[22, 62, '#ffffff'], [40, 56, '#ffc9c9'], [60, 60, '#d0ebff'], [78, 56, '#ffffff']] as const).map(([x, y, color]) => <g key={x} className={styles.bob}>
        <ellipse cx={x} cy={y} rx="8" ry="5" fill={color} {...LINE} strokeWidth={1.6} />
        <circle cx={x + 7} cy={y - 5} r="3.5" fill={color} {...LINE} strokeWidth={1.4} />
      </g>)}
      <path d="M10 42 L50 14 L90 42 Z" fill="#e64980" {...LINE} />
      <path d="M50 14 L36 42 M50 14 L64 42" stroke="#ffffff" strokeWidth="4" />
      {[14, 26, 38, 50, 62, 74, 86].map((x) => <circle key={x} cx={x} cy="44" r="4" fill="#ffd43b" {...LINE} strokeWidth={1.2} />)}
      <path d="M50 14 L50 6" stroke="#46404f" strokeWidth="2" />
      <path d="M50 6 L60 9 L50 12 Z" fill="#4dabf7" />
    </g>,
    bulbs: [14, 26, 38, 50, 62, 74, 86].map((x) => [x, 44, 2.2] as const),
  },
  rocket: {
    body: <g>
      <ellipse cx="50" cy="90" rx="30" ry="5" fill="#00000026" />
      <rect x="22" y="80" width="56" height="8" rx="3" fill="#868e96" {...LINE} />
      <g className={styles.flicker}>
        <path d="M42 70 Q50 92 58 70 Z" fill="#ff922b" />
      </g>
      <path d="M36 52 L24 74 L38 70 Z M64 52 L76 74 L62 70 Z" fill="#e03131" {...LINE} strokeWidth={1.8} />
      <path d="M50 4 Q68 24 64 70 L36 70 Q32 24 50 4 Z" fill="#ffffff" {...LINE} />
      <path d="M50 4 Q60 14 62 24 L38 24 Q40 14 50 4 Z" fill="#e03131" {...LINE} strokeWidth={1.8} />
      <path d="M50 54 L50 70" stroke="#e03131" strokeWidth="4" />
    </g>,
    windows: [[43, 32, 14, 12]],
  },
  circus: {
    body: <g>{shadow}
      <path d="M8 84 L16 44 Q50 22 84 44 L92 84 Z" fill="#ffffff" {...LINE} />
      {[22, 40, 58, 76].map((x) => <path key={x} d={`M${x} 84 L${x - 2} 40 L${x + 8} 38 L${x + 10} 84 Z`} fill="#e03131" />)}
      <path d="M8 84 L16 44 Q50 22 84 44 L92 84 Z" fill="none" {...LINE} />
      <path d="M14 46 Q50 4 86 46 Q50 28 14 46 Z" fill="#4c6ef5" {...LINE} strokeWidth={1.8} />
      <path d="M50 18 L50 6" stroke="#46404f" strokeWidth="2" />
      <path d="M50 6 L62 9 L50 12 Z" fill="#ffd43b" />
      <path d="M38 84 Q50 56 62 84 Z" fill="#46404f" />
    </g>,
    bulbs: [[16, 46, 2.4], [30, 38, 2.4], [50, 34, 2.4], [70, 38, 2.4], [84, 46, 2.4]],
  },

  // ---- 2マス（よこ 200×たて 100） ----
  'big-apartment': {
    body: <g>{wideShadow}
      <rect x="14" y="16" width="172" height="70" fill="#f9e0b8" {...LINE} />
      <rect x="10" y="9" width="180" height="9" fill="#b97a4b" {...LINE} />
      {[34, 52].map((y) => <rect key={y} x="14" y={y} width="172" height="3.5" fill="#c98d5c" />)}
      <rect x="92" y="70" width="16" height="16" fill="#7b5a43" {...LINE} />
    </g>,
    windows: [...grid([22, 40, 58, 94, 130, 148, 166], [21, 39, 57], 12, 10), ...grid([22, 40, 148, 166], [72], 12, 10)],
  },
  supermarket: {
    body: <g>{wideShadow}
      <rect x="10" y="38" width="180" height="48" fill="#fffaf0" {...LINE} />
      <rect x="6" y="28" width="188" height="12" fill="#e8590c" {...LINE} />
      {Array.from({ length: 9 }, (_, n) => <rect key={n} x={12 + n * 20} y="40" width="10" height="7" fill="#ffd8a8" />)}
      <rect x="66" y="6" width="68" height="22" rx="6" fill="#ffd43b" {...LINE} />
      <path d="M78 11 L83 11 L87 21 L101 21 L104 14 L85 14" fill="none" stroke="#46404f" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="89" cy="24" r="2" fill="#46404f" />
      <circle cx="99" cy="24" r="2" fill="#46404f" />
      <circle cx="115" cy="17" r="5" fill="#e03131" />
      <circle cx="125" cy="18" r="4.5" fill="#fd7e14" />
      <rect x="16" y="74" width="30" height="12" fill="#b9773f" {...LINE} strokeWidth={1.8} />
      {([[22, '#e03131'], [31, '#fd7e14'], [40, '#82c91e']] as const).map(([cx, color]) => <circle key={cx} cx={cx} cy="71" r="4.5" fill={color} />)}
    </g>,
    windows: [[18, 50, 56, 16], [126, 50, 56, 16], [88, 54, 24, 32]],
  },
  aquarium: {
    body: <g>{wideShadow}
      <rect x="14" y="40" width="172" height="46" fill="#e7f5ff" {...LINE} />
      <path d="M60 40 Q100 -4 140 40 Z" fill="#4dabf7" {...LINE} />
      <ellipse cx="96" cy="28" rx="12" ry="6" fill="#ffa94d" {...LINE} strokeWidth={1.6} />
      <path d="M107 28 L116 22 L116 34 Z" fill="#ffa94d" {...LINE} strokeWidth={1.6} />
      <circle cx="90" cy="27" r="1.8" fill="#46404f" />
      <rect x="10" y="34" width="180" height="8" fill="#1971c2" {...LINE} />
      <rect x="90" y="60" width="20" height="26" rx="3" fill="#1864ab" {...LINE} />
    </g>,
    windows: [[22, 50, 58, 26], [120, 50, 58, 26]],
  },
  pool: {
    body: <g>
      <rect x="6" y="10" width="188" height="80" rx="14" fill="#f1e3c6" {...LINE} />
      <rect x="22" y="24" width="156" height="52" rx="8" fill="#ffffff" {...LINE} />
      <rect x="26" y="28" width="148" height="44" rx="6" fill="#4dc3f0" />
      {[43, 57].map((y) => <path key={y} d={`M28 ${y} L172 ${y}`} stroke="#ff8787" strokeWidth="2.6" strokeDasharray="5 4" />)}
      <path d="M40 36 q6 -4 12 0 M120 66 q6 -4 12 0 M140 36 q6 -4 12 0" stroke="#d6f3ff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="82" cy="64" r="6.5" fill="none" stroke="#ff6b6b" strokeWidth="4.5" />
      <circle cx="110" cy="36" r="5" fill="#ffd43b" stroke="#46404f" strokeWidth="1.6" />
      <path d="M158 14 L158 30 M168 14 L168 30 M158 20 L168 20 M158 26 L168 26" stroke="#adb5bd" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M14 84 L36 84" stroke="#ff922b" strokeWidth="5" strokeLinecap="round" />
    </g>,
  },
  ranch: {
    body: <g>
      <rect x="6" y="10" width="188" height="80" rx="14" fill="#b2e08a" {...LINE} />
      <path d="M12 82 L188 82 M12 74 L188 74" stroke="#a0703c" strokeWidth="3" />
      {[16, 44, 72, 100, 128, 156, 184].map((x) => <rect key={x} x={x - 2} y="68" width="4" height="18" fill="#8d5a2b" />)}
      <rect x="14" y="36" width="50" height="36" fill="#d9480f" {...LINE} />
      <path d="M8 40 L39 14 L70 40 Z" fill="#a61e4d" {...LINE} />
      <rect x="30" y="50" width="18" height="22" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M30 50 L48 72 M48 50 L30 72" stroke="#d9480f" strokeWidth="2.4" />
      <Cow x={108} y={50} />
      <Cow x={150} y={40} />
      <ellipse cx="170" cy="62" rx="12" ry="5" fill="#f6dfa0" {...LINE} strokeWidth={1.6} />
    </g>,
    windows: [[33, 26, 12, 8]],
  },

  // ---- 4マス（よこ 200×たて 200） ----
  airport: {
    body: <g>
      <rect x="6" y="6" width="188" height="188" rx="16" fill="#c9ced6" {...LINE} />
      <rect x="12" y="20" width="176" height="44" rx="4" fill="#5d6470" />
      <path d="M24 42 L176 42" stroke="#ffffff" strokeWidth="3.5" strokeDasharray="14 10" />
      <path d="M92 36 L104 8 L114 8 L110 36 Z M92 48 L104 76 L114 76 L110 48 Z" fill="#4dabf7" {...LINE} strokeWidth={1.8} />
      <path d="M62 39 L54 28 L62 28 L72 39 Z M62 45 L54 56 L62 56 L72 45 Z" fill="#e8590c" {...LINE} strokeWidth={1.6} />
      <path d="M58 42 Q58 35 68 35 L132 35 Q146 37 152 42 Q146 47 132 49 L68 49 Q58 49 58 42 Z" fill="#ffffff" {...LINE} strokeWidth={2} />
      <ellipse cx="100" cy="186" rx="88" ry="4" fill="#00000026" />
      <rect x="16" y="120" width="124" height="64" fill="#eef3fb" {...LINE} />
      <rect x="12" y="112" width="132" height="10" fill="#4f78a8" {...LINE} />
      <rect x="156" y="98" width="16" height="86" fill="#eef3fb" {...LINE} />
      <path d="M146 98 L182 98 L178 80 L150 80 Z" fill="#4f78a8" {...LINE} />
      <rect x="161" y="70" width="6" height="10" fill="#6d6875" />
    </g>,
    windows: [...grid([24, 46, 68, 90, 112], [130], 16, 12), ...grid([24, 46, 112], [154], 16, 12), [70, 154, 26, 30], [152, 84, 24, 10], [136, 38.5, 9, 7]],
    bulbs: [[164, 68, 3]],
  },
  forest: {
    body: <g>
      <rect x="8" y="8" width="184" height="184" rx="34" fill="#7fbf5a" {...LINE} />
      {FOREST_TREES.map(([cx, cy, r, leaves]) => <g key={`${cx}-${cy}`}>
        <rect x={cx - r * 0.18} y={cy + r * 0.5} width={r * 0.36} height={r * 0.75} rx="2" fill="#8d5a2b" {...LINE} strokeWidth={1.8} />
        <circle cx={cx} cy={cy} r={r} fill={leaves} {...LINE} />
        <circle cx={cx - r * 0.35} cy={cy - r * 0.3} r={r * 0.3} fill="#9be29b" opacity="0.7" />
      </g>)}
      <rect x="160" y="168" width="5" height="9" fill="#fff3d6" />
      <path d="M154 169 Q162.5 156 171 169 Z" fill="#e03131" {...LINE} strokeWidth={1.6} />
      <circle cx="159" cy="165" r="1.6" fill="#ffffff" />
      <circle cx="166" cy="164" r="1.6" fill="#ffffff" />
    </g>,
  },
  stadium: {
    body: <g>
      <ellipse cx="100" cy="104" rx="90" ry="82" fill="#00000026" />
      <ellipse cx="100" cy="98" rx="90" ry="82" fill="#d0d7e2" {...LINE} />
      <ellipse cx="100" cy="98" rx="76" ry="68" fill="#4dabf7" {...LINE} />
      <ellipse cx="100" cy="98" rx="68" ry="60" fill="none" stroke="#a5d8ff" strokeWidth="3" />
      <ellipse cx="100" cy="98" rx="60" ry="52" fill="#69c048" {...LINE} />
      <g fill="none" stroke="#ffffff" strokeWidth="2.6">
        <rect x="62" y="70" width="76" height="56" />
        <path d="M100 70 L100 126" />
        <circle cx="100" cy="98" r="11" />
        <rect x="62" y="88" width="12" height="20" />
        <rect x="126" y="88" width="12" height="20" />
      </g>
      <circle cx="114" cy="104" r="4" fill="#ffffff" stroke="#46404f" strokeWidth="1.6" />
      {([[20, 18], [180, 18], [20, 180], [180, 180]] as const).map(([x, y]) => <g key={`${x}-${y}`}>
        <rect x={x - 2} y={y} width="4" height="12" fill="#6d6875" />
        <rect x={x - 11} y={y - 7} width="22" height="12" rx="3" fill="#6d6875" {...LINE} strokeWidth={1.6} />
      </g>)}
    </g>,
    bulbs: ([[20, 18], [180, 18], [20, 180], [180, 180]] as const).flatMap(([x, y]) => [[x - 5, y - 1, 3], [x + 5, y - 1, 3]] as const),
  },
  zoo: {
    body: <g>
      <rect x="6" y="6" width="188" height="188" rx="22" fill="#cfe8a5" {...LINE} />
      <path d="M100 190 L100 104 M20 104 L180 104" stroke="#f1d9a6" strokeWidth="16" strokeLinecap="round" fill="none" />
      {/* きりん */}
      <rect x="16" y="16" width="76" height="76" rx="10" fill="#e9d8a6" {...PEN} />
      <path d="M38 74 L38 86 M46 76 L46 86 M56 76 L56 86 M62 74 L62 86" stroke="#c07a2c" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M58 64 L66 30 L73 32 L66 66 Z" fill="#f4c542" {...LINE} strokeWidth={1.8} />
      <ellipse cx="50" cy="68" rx="18" ry="10" fill="#f4c542" {...LINE} strokeWidth={1.8} />
      <path d="M70 22 L69 16 M76 22 L77 16" stroke="#8d5a2b" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="74" cy="28" rx="9" ry="6" fill="#f4c542" {...LINE} strokeWidth={1.8} />
      <circle cx="76" cy="27" r="1.4" fill="#46404f" />
      {([[44, 66, 3], [54, 71, 3], [60, 64, 2.5], [66, 44, 2.2], [64, 55, 2.2]] as const).map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#c9822f" />)}
      {/* ぞう */}
      <rect x="108" y="16" width="76" height="76" rx="10" fill="#e3d6bd" {...PEN} />
      {[138, 148, 158, 166].map((x) => <rect key={x} x={x} y="68" width="7" height="17" fill="#9aa5b1" {...LINE} strokeWidth={1.6} />)}
      <ellipse cx="154" cy="62" rx="22" ry="15" fill="#9aa5b1" {...LINE} />
      <path d="M124 60 Q117 72 123 80" stroke="#8a95a1" strokeWidth="6" strokeLinecap="round" fill="none" />
      <circle cx="131" cy="54" r="13" fill="#9aa5b1" {...LINE} />
      <ellipse cx="140" cy="55" rx="8" ry="11" fill="#b6c0cb" {...LINE} strokeWidth={1.6} />
      <circle cx="127" cy="50" r="1.6" fill="#46404f" />
      {/* ライオン */}
      <rect x="16" y="116" width="72" height="66" rx="10" fill="#e9d8a6" {...PEN} />
      <path d="M78 160 Q88 152 84 142" stroke="#f4b942" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="62" cy="160" rx="18" ry="10" fill="#f4b942" {...LINE} strokeWidth={1.8} />
      <circle cx="40" cy="150" r="15" fill="#c8641e" {...LINE} strokeWidth={1.8} />
      <circle cx="40" cy="151" r="9" fill="#f4c542" />
      <circle cx="37" cy="149" r="1.4" fill="#46404f" />
      <circle cx="43" cy="149" r="1.4" fill="#46404f" />
      <path d="M38.5 153 L41.5 153 L40 155 Z" fill="#46404f" />
      {/* ペンギンの いけ */}
      <ellipse cx="148" cy="150" rx="32" ry="24" fill="#5bbde8" {...LINE} />
      <Penguin x={138} y={146} />
      <Penguin x={157} y={152} />
      {/* いりぐち */}
      <rect x="84" y="170" width="6" height="20" fill="#8d5a2b" />
      <rect x="110" y="170" width="6" height="20" fill="#8d5a2b" />
      <rect x="78" y="162" width="44" height="11" rx="4" fill="#f08c00" {...LINE} strokeWidth={1.8} />
    </g>,
  },
  mountain: {
    body: <g>
      <ellipse cx="100" cy="188" rx="92" ry="7" fill="#00000026" />
      <path d="M62 184 L136 30 L196 184 Z" fill="#7c9a5e" {...LINE} />
      <path d="M136 30 L120 64 L130 58 L137 68 L145 58 L154 66 Z" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M4 188 L78 46 L156 188 Z" fill="#94b86f" {...LINE} />
      <path d="M78 46 L60 82 L70 76 L78 88 L87 76 L97 84 Z" fill="#ffffff" {...LINE} strokeWidth={1.8} />
      <path d="M40 150 Q60 130 78 140 Q96 150 110 136" stroke="#7aa05a" strokeWidth="4" fill="none" strokeLinecap="round" />
      {([[34, 168], [52, 176], [120, 172], [168, 170]] as const).map(([x, y]) => <g key={x}>
        <rect x={x - 2} y={y} width="4" height="10" fill="#8d5a2b" />
        <path d={`M${x - 10} ${y + 2} L${x} ${y - 20} L${x + 10} ${y + 2} Z`} fill="#3f7d34" {...LINE} strokeWidth={1.6} />
      </g>)}
    </g>,
  },
  coaster: {
    body: <g>
      <rect x="6" y="6" width="188" height="188" rx="22" fill="#cfe8a5" {...LINE} />
      <g stroke="#adb5bd" strokeWidth="4">
        {[30, 56, 82, 150, 176].map((x) => <path key={x} d={`M${x} 186 L${x} ${x < 100 ? 110 - (x - 30) * 0.9 : 120}`} />)}
        <path d="M118 186 L118 150" />
      </g>
      <path d="M14 160 Q30 40 70 60 Q100 80 100 120 Q100 168 132 160 A34 34 0 1 1 150 110 Q170 130 188 120" fill="none" stroke="#e03131" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 160 Q30 40 70 60 Q100 80 100 120 Q100 168 132 160 A34 34 0 1 1 150 110 Q170 130 188 120" fill="none" stroke="#ffd8d8" strokeWidth="2" strokeDasharray="4 6" />
      {[0, 1, 2].map((n) => <g key={n} transform={`translate(${40 + n * 15} ${58 - n * 4}) rotate(${-38 + n * 12})`}>
        <rect x="-7" y="-9" width="14" height="9" rx="2" fill={['#fcc419', '#4dabf7', '#69db7c'][n]} {...LINE} strokeWidth={1.6} />
        <circle cx="0" cy="-12" r="3" fill="#ffd8a8" />
      </g>)}
      <rect x="20" y="168" width="40" height="18" rx="4" fill="#f08c00" {...LINE} strokeWidth={1.8} />
    </g>,
    bulbs: [[132, 92, 3], [164, 110, 3], [116, 116, 3]],
  },
  igloo: {
    body: <g>{shadow}
      <path d="M12 86 Q12 30 50 30 Q88 30 88 86 Z" fill="#eef7ff" {...LINE} />
      <path d="M16 62 L84 62 M24 46 L76 46 M50 30 L50 46 M34 46 L34 62 M66 46 L66 62 M24 62 L24 86 M76 62 L76 86" stroke="#a9c7e0" strokeWidth="2" fill="none" />
      <path d="M38 86 L38 70 Q50 56 62 70 L62 86 Z" fill="#5b6b82" {...LINE} />
    </g>,
    windows: [[45, 73, 10, 9]],
  },
  'clock-tower': {
    body: <g>{shadow}
      <rect x="34" y="43" width="32" height="39" fill="#c88b66" {...LINE} />
      <rect x="29" y="23" width="42" height="33" rx="3" fill="#e4b28b" {...LINE} />
      <path d="M25 24 L50 7 L75 24 Z" fill="#426c70" {...LINE} />
      <circle cx="50" cy="39" r="12" fill="#fff9df" {...LINE} />
      <path d="M50 31 V39 H56" fill="none" stroke="#46404f" strokeWidth="3" strokeLinecap="round" />
      <path d="M30 80 H70 V86 H30 Z" fill="#96715d" {...LINE} />
    </g>,
  },
  streetlamp: {
    body: <g>{shadow}
      <rect x="46" y="40" width="8" height="44" rx="2" fill="#44605d" {...LINE} />
      <path d="M36 22 H64 L60 43 H40 Z" fill="#ffedb3" {...LINE} />
      <path d="M32 22 L50 9 L68 22 Z M38 86 L42 78 H58 L62 86 Z" fill="#44605d" {...LINE} />
    </g>,
    bulbs: [[50, 32, 6]],
  },
  observatory: {
    body: <g>{shadow}
      <rect x="19" y="48" width="62" height="34" rx="5" fill="#dfd7cc" {...LINE} />
      <path d="M15 49 A35 35 0 0 1 85 49 Z" fill="#7782ae" {...LINE} />
      <path d="M44 49 Q44 30 55 15 L61 17 Q52 33 52 49 Z" fill="#354467" />
      <path d="M48 36 L68 13 L74 18 L55 41 Z" fill="#a5c8d4" {...LINE} />
      <rect x="43" y="62" width="14" height="20" rx="3" fill="#706c83" {...LINE} />
      <rect x="25" y="57" width="11" height="10" fill="#b5dce5" {...LINE} />
      <rect x="64" y="57" width="11" height="10" fill="#b5dce5" {...LINE} />
    </g>,
    windows: [[25, 57, 11, 10], [64, 57, 11, 10]],
  },
  'lookout-deck': {
    body: <g>{shadow}
      <path d="M19 57 L65 46 L86 62 L39 78 Z" fill="#ddb278" {...LINE} />
      <path d="M20 57 V37 L64 26 V46 M64 26 L85 40 V62" fill="none" stroke="#835c39" strokeWidth="4" />
      <path d="M21 61 V72 M39 77 V86 M83 64 V74" stroke="#805c42" strokeWidth="5" />
      <path d="M50 40 V60 M50 54 L43 63 M50 54 L57 61" fill="none" stroke="#455f61" strokeWidth="3" />
      <path d="M39 44 L59 31 L64 39 L43 49 Z" fill="#448b96" {...LINE} />
      <path d="M58 30 L63 38" stroke="#d4f5f3" strokeWidth="4" />
    </g>,
  },
  duck: {
    body: <g>
      <ellipse cx="48" cy="72" rx="38" ry="7" fill="none" stroke="#b7f5fb" strokeWidth="3" />
      <path d="M16 42 Q26 54 46 50 Q61 39 68 52 Q80 71 49 73 Q21 75 16 42Z" fill="#ffe48b" {...LINE} />
      <circle cx="65" cy="42" r="15" fill="#fff0a0" {...LINE} />
      <path d="M77 42 L90 46 L77 51Z" fill="#eb923d" {...LINE} />
      <circle cx="69" cy="38" r="2.8" fill="#3a3028" />
      <path d="M30 54 Q40 66 53 56" fill="none" {...LINE} />
    </g>,
  },
  turtle: {
    body: <g transform="rotate(-18 50 50)">
      <path d="M29 50 L12 54 L30 57" fill="#92ac63" {...LINE} />
      {[35, 58].map((x) => <g key={x}>
        <ellipse cx={x} cy="36" rx="7" ry="9" fill="#92ac63" {...LINE} />
        <ellipse cx={x} cy="65" rx="7" ry="9" fill="#92ac63" {...LINE} />
      </g>)}
      <ellipse cx="76" cy="50" rx="13" ry="10" fill="#a5c774" {...LINE} />
      <circle cx="81" cy="46" r="2.4" fill="#343e32" />
      <ellipse cx="47" cy="51" rx="26" ry="19" fill="#748846" {...LINE} />
      <path d="M35 50 L41 41 L54 41 L60 51 L53 60 L41 60Z M41 41 L37 34 M54 41 L60 35 M60 51 L72 52 M53 60 L57 68 M41 60 L35 67 M35 50 L22 49"
        fill="none" stroke="#c7c97e" strokeWidth="2.5" />
    </g>,
  },
  dragonfly: {
    body: <g transform="rotate(25 50 50)">
      <path d="M49 42 Q21 18 12 30 Q9 40 47 46 M51 42 Q79 18 88 30 Q91 40 53 46
        M48 46 Q12 43 16 56 Q20 65 48 50 M52 46 Q88 43 84 56 Q80 65 52 50"
        fill="#d5f4f3" stroke="#598b99" strokeWidth="2.5" />
      <path d="M50 47 L50 76" stroke="#bf4b39" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="50" cy="43" rx="6" ry="10" fill="#cf5946" {...LINE} />
      <circle cx="46" cy="32" r="5" fill="#904532" />
      <circle cx="54" cy="32" r="5" fill="#904532" />
    </g>,
  },
  frog: {
    body: <g>
      <path d="M48 70 L22 80 A35 13 0 1 1 34 84Z" fill="#4a9462" {...LINE} />
      <ellipse cx="32" cy="64" rx="13" ry="9" fill="#68a94d" {...LINE} />
      <ellipse cx="68" cy="64" rx="13" ry="9" fill="#68a94d" {...LINE} />
      <ellipse cx="50" cy="54" rx="24" ry="18" fill="#91cc65" {...LINE} />
      {[36, 64].map((x) => <g key={x}>
        <circle cx={x} cy="38" r="10" fill="#91cc65" {...LINE} />
        <circle cx={x} cy="38" r="5" fill="#fff6d0" />
        <circle cx={x} cy="38" r="2.7" fill="#354337" />
      </g>)}
      <path d="M37 55 Q50 65 63 55" fill="none" {...LINE} />
    </g>,
  },
  cattails: {
    body: <g>
      <ellipse cx="50" cy="75" rx="32" ry="6" fill="none" stroke="#b7f5fb" strokeWidth="3" />
      <path d="M36 73 L31 28 M49 74 L51 17 M61 73 L68 33" fill="none" stroke="#65894a" strokeWidth="4" />
      <path d="M31 41 L29 24 M51 32 L52 14 M68 46 L70 30" fill="none" stroke="#875236" strokeWidth="9" strokeLinecap="round" />
      <path d="M39 75 Q23 67 17 47 Q35 58 44 75 M51 75 Q54 53 62 44 L57 75 M59 75 Q68 60 82 53 Q76 70 64 75" fill="#78a557" />
    </g>,
  },
  'water-lily': {
    body: <g>
      <path d="M43 60 L19 65 A26 15 0 1 1 24 70 Z" fill="#63a66d" {...LINE} />
      <ellipse cx="68" cy="40" rx="17" ry="11" fill="#8cc57a" {...LINE} />
      {[0, 60, 120, 180, 240, 300].map((angle) => <ellipse key={angle} cx="46" cy="44" rx="5" ry="10"
        transform={`rotate(${angle} 46 51)`} fill="#f2a5c9" stroke="#bb7398" strokeWidth="1.5" />)}
      <circle cx="46" cy="51" r="5" fill="#ffd464" />
    </g>,
  },
  'lifebuoy-stand': {
    body: <g>{shadow}
      <path d="M50 76V19 M36 76H64" fill="none" stroke="#616f70" strokeWidth="6" />
      <circle cx="50" cy="41" r="18" fill="none" stroke="#e87948" strokeWidth="10" />
      <circle cx="50" cy="41" r="18" fill="none" stroke="#fff3df" strokeWidth="10"
        pathLength="100" strokeDasharray="8 17" />
    </g>,
  },
  'harbor-bell': {
    body: <g>{shadow}
      <path d="M23 76V24H77V76" fill="none" stroke="#805d45" strokeWidth="7" />
      <path d="M50 23V34" stroke="#504e47" strokeWidth="4" />
      <circle cx="50" cy="58" r="5" fill="#936836" />
      <path d="M34 57q5 -4 5 -13a11 11 0 0 1 22 0q0 9 5 13Z" fill="#deb45d" {...LINE} />
      <path d="M50 62l-3 10" stroke="#805d45" strokeWidth="3" />
    </g>,
  },
  'floating-dock': {
    body: <g>{shadow}
      <path d="M16 57h68l-6 12H23Z" fill="#426573" {...LINE} />
      <path d="M27 39h48l10 19H15Z" fill="#d2a470" {...LINE} />
      <path d="M24 45h54 M20 51h61" stroke="#966d47" strokeWidth="2" />
      <path d="M29 42V29 M71 42V29" stroke="#845c40" strokeWidth="6" />
      <path d="M29 31q20 12 42 0" fill="none" stroke="#ddc79b" strokeWidth="3" />
    </g>,
  },
  buoy: {
    body: <g>
      <ellipse cx="50" cy="70" rx="25" ry="10" fill="#ba453e" {...LINE} />
      <path d="M36 68 L45 32 H55 L64 68 Q50 76 36 68 Z" fill="#e65d50" {...LINE} />
      <path d="M40 52 L42 43 H58 L60 52 Z" fill="#fff4db" />
      <rect x="47" y="22" width="6" height="12" fill="#425b65" />
      <circle cx="50" cy="21" r="6" fill="#ffd361" {...LINE} />
    </g>,
    bulbs: [[50, 21, 5]],
  },
  sailboat: {
    body: <g>
      <path d="M48 14 V69" stroke="#805438" strokeWidth="4" />
      <path d="M44 17 L16 59 H44 Z" fill="#fff7db" {...LINE} />
      <path d="M53 27 L77 59 H53 Z" fill="#ed784e" {...LINE} />
      <path d="M12 66 H87 L69 81 H27 Z" fill="#286c85" {...LINE} />
    </g>,
  },
  seesaw: {
    body: <g>{shadow}
      <path d="M36 81 L46 55 Q50 50 54 55 L64 81 Z" fill="#38a89d" {...LINE} />
      <g transform="rotate(-13 50 55)">
        <rect x="8" y="50" width="84" height="9" rx="4" fill="#f4a553" {...LINE} />
        <path d="M29 50 V39 H34 M71 50 V39 H66" fill="none" {...LINE} />
        <rect x="8" y="45" width="18" height="6" rx="3" fill="#ef776c" {...LINE} />
        <rect x="74" y="45" width="18" height="6" rx="3" fill="#68b3e4" {...LINE} />
      </g>
      <circle cx="50" cy="55" r="4" fill="#426067" />
    </g>,
  },
  'picnic-table': {
    body: <g>{shadow}
      <path d="M27 47 L20 78 M64 47 L72 78 M36 47 L42 74 M72 47 L80 74" fill="none" stroke="#815b3a" strokeWidth="5" />
      <path d="M13 63 H78 L85 70 H17 Z M22 41 H72 L82 51 H14 Z" fill="#dba36a" {...LINE} />
      <path d="M46 31 Q46 17 54 24 L56 31" fill="none" stroke="#40635a" strokeWidth="3" />
      <rect x="45" y="30" width="13" height="15" rx="3" fill="#ffda81" {...LINE} />
      <path d="M44 30 H59 M44 45 H59" stroke="#40635a" strokeWidth="4" />
    </g>,
    bulbs: [[51.5, 37.5, 4.5]],
  },
  'town-map-board': {
    body: <g>{shadow}
      <path d="M29 50 V77 M71 50 V77" stroke="#705849" strokeWidth="6" />
      <rect x="15" y="20" width="70" height="40" rx="3" fill="#e9dbbb" {...LINE} />
      <rect x="22" y="27" width="19" height="11" rx="2" fill="#80aa84" />
      <path d="M20 44 H76 M48 24 V56 M62 44 V54" stroke="#fff9e7" strokeWidth="4" />
      <path d="M67 48 Q54 36 61 31 Q67 26 73 31 Q80 36 67 48Z" fill="#d85e4c" />
      <circle cx="67" cy="35" r="2.8" fill="#fff9e7" />
    </g>,
  },
  'bike-rack': {
    body: <g>{shadow}
      <path d="M12 68 L27 45 H88 L76 70Z" fill="#c9cebc" {...LINE} />
      {['#539c95', '#d97e58'].map((color, index) => <g key={color} transform={index ? 'translate(-10 12)' : undefined}>
        <g fill="none" stroke="#414f54" strokeWidth="3">
          <circle cx="39" cy="50" r="9" /><circle cx="73" cy="50" r="9" />
        </g>
        <path d="M39 50 L47 37 L54 50Z M47 37 H65 L54 50 M73 50 L64 31 H69" fill="none" stroke={color} strokeWidth="3" />
        <path d="M43 35 H50" stroke="#414f54" strokeWidth="3" />
      </g>)}
    </g>,
  },
  'shopping-arch': {
    bulbs: [[20, 39, 2.6], [34, 29, 2.6], [50, 25, 2.6], [66, 29, 2.6], [80, 39, 2.6]],
    body: <g>{shadow}
      <path d="M17 79 V41 Q50 5 83 41 V79" fill="none" stroke="#536e73" strokeWidth="6" />
      <path d="M13 39 Q50 5 87 39 L82 49 Q50 20 18 49Z" fill="#c75e56" {...LINE} />
      <path d="M26 36 L31 46 L35 32 M45 29 L50 40 L55 29 M65 32 L70 46 L75 36" fill="#ffd166" />
      <circle cx="17" cy="77" r="5" fill="#526a6c" /><circle cx="83" cy="77" r="5" fill="#526a6c" />
    </g>,
  },
  'flower-bucket': {
    body: <g>{shadow}
      <path d="M46 60 L32 35 M50 60 L51 27 M53 60 L68 36" fill="none" stroke="#59824e" strokeWidth="4" />
      {([[32, 35, '#e587a1'], [51, 27, '#f2c953'], [68, 36, '#b99acd']] as const).map(([x, y, color]) =>
        <g key={x} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cy="-5" rx="4" ry="6" fill={color} transform={`rotate(${angle})`} />)}
          <circle r="3.4" fill="#fff1b6" />
        </g>)}
      <path d="M34 54 H66 L61 77 H39Z" fill="#8aa5a5" {...LINE} />
    </g>,
  },
  taiko: {
    body: <g>{shadow}
      <path d="M33 55 L65 79 M67 55 L35 79" stroke="#72523f" strokeWidth="6" />
      <path d="M22 35 Q17 53 26 63 Q49 75 74 63 Q83 51 78 35Z" fill="#bb6651" {...LINE} />
      <ellipse cx="50" cy="35" rx="28" ry="12" fill="#fff1c9" {...LINE} />
      <path d="M28 45 Q49 57 72 45 M28 59 Q50 71 72 59" fill="none" stroke="#583e35" strokeWidth="3" strokeDasharray="3 4" />
    </g>,
  },
  'music-stand': {
    body: <g>{shadow}
      <path d="M50 44 V72 M50 67 L32 79 M50 67 L68 79" fill="none" stroke="#465357" strokeWidth="4" />
      <path d="M24 26 Q39 23 50 29 Q61 23 76 26 L73 52 Q60 49 50 55 Q40 49 27 52Z" fill="#fff4d2" {...LINE} />
      <path d="M50 29 V52 M31 34 H44 M31 40 H44 M56 34 H69 M56 40 H69" stroke="#b4a78d" fill="none" />
      <path d="M38 40 V31 H42 M62 43 V34 H66" stroke="#475459" fill="none" strokeWidth="2" />
      <ellipse cx="36" cy="41" rx="3" ry="2" /><ellipse cx="60" cy="44" rx="3" ry="2" />
    </g>,
  },
  'street-piano': {
    body: <g>{shadow}
      <rect x="21" y="26" width="58" height="47" rx="3" fill="#698f91" {...LINE} />
      <path d="M20 49 H80 L84 60 H16Z" fill="#fff5de" {...LINE} />
      {[28, 36, 52, 60, 68].map((x) => <rect key={x} x={x} y="50" width="4" height="6" fill="#36454d" />)}
      <path d="M23 61 V78 M77 61 V78" stroke="#526e70" strokeWidth="5" />
      <path d="M43 38 Q48 35 50 38 Q53 35 58 38 V45 H43Z" fill="#fff1c7" />
    </g>,
  },
  'music-shop': {
    body: <g>{shadow}
      <rect x="18" y="32" width="64" height="46" fill="#b7a1c5" {...LINE} />
      <path d="M13 34 L20 23 H80 L87 34Z" fill="#71607f" {...LINE} />
      <rect x="26" y="48" width="25" height="20" fill="#d5e4d9" {...LINE} />
      <rect x="58" y="45" width="15" height="33" fill="#586a74" {...LINE} />
      <rect x="24" y="25" width="52" height="16" rx="2" fill="#fff9dd" {...LINE} />
      {[31, 38, 45, 52, 59, 66].map((x) => <path key={x} d={`M${x} 26v14`} stroke="#998e87" />)}
      {[31, 38, 52, 59, 66].map((x) => <rect key={x} x={x - 2} y="26" width="4" height="9" fill="#383946" />)}
    </g>,
  },
  'photo-shop': {
    body: <g>{shadow}
      <rect x="17" y="34" width="66" height="45" fill="#a9bac8" {...LINE} />
      <path d="M13 35 L19 24 H81 L87 35Z" fill="#596a80" {...LINE} />
      <rect x="60" y="44" width="15" height="34" fill="#536c79" {...LINE} />
      <rect x="23" y="47" width="31" height="22" fill="#fff8df" {...LINE} />
      <path d="M26 63 L34 53 L39 59 L44 56 L51 63Z" fill="#79a78b" />
      <path d="M34 20 H43 L46 16 H55 L58 20 H66 V35 H34Z" fill="#344958" {...LINE} />
      <circle cx="51" cy="27" r="7" fill="#b8d6d9" /><circle cx="51" cy="27" r="4" fill="#536880" />
    </g>,
  },
  barbershop: {
    body: <g>{shadow}
      <rect x="20" y="30" width="58" height="47" fill="#d69d87" {...LINE} />
      <path d="M16 32 L22 22 H75 L81 32Z" fill="#815d59" {...LINE} />
      <rect x="26" y="42" width="21" height="34" fill="#50757f" {...LINE} />
      <rect x="51" y="42" width="18" height="20" fill="#c4e1da" {...LINE} />
      <rect x="73" y="39" width="10" height="28" rx="3" fill="#fff5e5" {...LINE} />
      <g className={styles.poleWindow}>
        <g className={styles.poleStripes}>
          {[32, 44, 56, 68, 80].map((y) => <g key={y}>
            <path d={`M73 ${y} l10 -5`} stroke="#cc5750" strokeWidth="4" />
            <path d={`M73 ${y + 6} l10 -5`} stroke="#507cab" strokeWidth="3" />
          </g>)}
        </g>
      </g>
      <circle cx="78" cy="36" r="5" fill="#fff5e5" {...LINE} />
    </g>,
  },
  'stationery-shop': {
    body: <g>{shadow}
      <rect x="19" y="32" width="62" height="45" fill="#87b4ba" {...LINE} />
      <path d="M16 32 L22 23 H78 L84 32Z" fill="#47778b" {...LINE} />
      <rect x="26" y="42" width="23" height="35" fill="#486878" {...LINE} />
      <rect x="54" y="44" width="21" height="20" fill="#d2ebdf" {...LINE} />
      <g transform="rotate(-9 50 28)">
        <path d="M27 23 H66 L76 28 L66 33 H27Z" fill="#edbd55" {...LINE} />
        <path d="M66 23 L76 28 L66 33Z" fill="#e8d4a5" /><path d="M72 26 L76 28 L72 30Z" fill="#494950" />
        <rect x="23" y="23" width="7" height="10" rx="2" fill="#d98c89" />
      </g>
    </g>,
  },
  bookshop: {
    body: <g>{shadow}
      <rect x="18" y="29" width="64" height="51" fill="#c18c70" {...LINE} />
      <path d="M13 30 L21 20 H79 L87 30Z" fill="#775b53" {...LINE} />
      <rect x="23" y="45" width="34" height="24" fill="#574b43" />
      <rect x="61" y="43" width="15" height="36" fill="#83ada6" {...LINE} />
      <path d="M34 28 Q43 25 50 30 Q57 25 66 28 V39 Q58 36 50 41 Q43 36 34 39Z" fill="#fff0c8" {...LINE} />
      <path d="M50 30 V40" stroke="#886e53" strokeWidth="2" />
      {['#dd9674', '#89bca7', '#e8c666'].map((color, i) =>
        <rect key={color} x={25 + i * 10} y="53" width="8" height="13" fill={color} />)}
    </g>,
  },
  newsstand: {
    body: <g>{shadow}
      <rect x="22" y="28" width="56" height="49" fill="#548574" {...LINE} />
      <rect x="27" y="34" width="46" height="27" fill="#334e4a" />
      <path d="M17 35 L23 20 H77 L83 35Z" fill="#79ab89" {...LINE} />
      {[28, 43, 58].map((x) => <g key={x}>
        <rect x={x} y="45" width="14" height="19" fill="#fff3d9" stroke="#9a9685" />
        <path d={`M${x + 2} 49 h10 M${x + 2} 53 h7 M${x + 2} 57 h9`} stroke="#56676b" strokeWidth="1.6" />
      </g>)}
      <rect x="21" y="62" width="58" height="6" fill="#bf945d" {...LINE} />
    </g>,
  },
  'phone-booth': {
    nightDisplay: <rect x="35" y="28" width="30" height="7" rx="2" fill="#ffe680" />,
    body: <g>{shadow}
      <rect x="29" y="22" width="42" height="58" rx="3" fill="#c05147" {...LINE} />
      <path d="M25 23 Q29 14 50 13 Q71 14 75 23Z" fill="#dc6c58" {...LINE} />
      <rect x="35" y="28" width="30" height="7" rx="2" fill="#fff1c8" />
      <rect x="35" y="40" width="30" height="31" fill="#bedcd7" {...LINE} />
      <rect x="40" y="47" width="18" height="19" rx="3" fill="#60956a" />
      <path d="M44 49 Q40 54 45 60" fill="none" stroke="#304842" strokeWidth="4" strokeLinecap="round" />
      <path d="M49 53 H55 M49 57 H55" stroke="#e4eed1" strokeWidth="2" />
    </g>,
  },
  'taxi-stand': {
    body: <g>{shadow}
      <path d="M50 48 V79 M35 80 H65" stroke="#58646a" strokeWidth="6" />
      <rect x="21" y="20" width="58" height="36" rx="6" fill="#314e61" {...LINE} />
      <path d="M29 40 H34 L40 31 H57 L64 39 L71 41 V47 H29Z" fill="#ffcb55" />
      <path d="M40 38 L43 33 H55 L59 38Z" fill="#d6f2f3" />
      <circle cx="37" cy="47" r="4" fill="#172c38" /><circle cx="63" cy="47" r="4" fill="#172c38" />
    </g>,
  },
  'bus-timetable': {
    body: <g>{shadow}
      <path d="M50 49 V79 M37 80 H63" fill="none" stroke="#596d72" strokeWidth="5" />
      <rect x="29" y="17" width="42" height="47" rx="3" fill="#fff6d9" {...LINE} />
      <path d="M31 20 H69 V32 H31Z" fill="#47798c" />
      <path d="M35 40 H65 M35 47 H65 M35 54 H65 M45 36 V59" fill="none" stroke="#aab5a6" strokeWidth="2" />
      <path d="M36 25 H49" stroke="#fff6d9" strokeWidth="3" />
    </g>,
  },
  'bus-stop': {
    body: <g>{shadow}
      <rect x="19" y="34" width="48" height="32" rx="2" fill="#cce6e9" {...LINE} />
      <path d="M20 33 V83 M66 33 V83 M77 41 V84" fill="none" stroke="#4b626b" strokeWidth="4" />
      <path d="M13 34 Q13 23 26 23 H62 Q72 23 73 34 Z" fill="#5496ae" {...LINE} />
      <path d="M26 65 H60 M30 66 V74 M56 66 V74" fill="none" stroke="#996a46" strokeWidth="5" />
      <circle cx="77" cy="40" r="9" fill="#ffcf69" {...LINE} />
      <rect x="71" y="37" width="12" height="6" rx="2" fill="#436575" />
    </g>,
  },
  'flower-clock': {
    body: <g>
      <ellipse cx="50" cy="55" rx="42" ry="32" fill="#93b865" {...LINE} />
      {Array.from({ length: 12 }, (_, hour) => {
        const angle = hour * Math.PI / 6
        return <circle key={hour} cx={50 + 33 * Math.sin(angle)} cy={55 - 24 * Math.cos(angle)}
          r="5" fill={hour % 2 ? '#ffd478' : '#ed86ae'} />
      })}
      <path d="M50 37 V55 H66" fill="none" stroke="#374d53" strokeWidth="4" strokeLinecap="round" />
      <circle cx="50" cy="55" r="4" fill="#fff4cc" {...LINE} />
    </g>,
  },
  'drinking-fountain': {
    body: <g>{shadow}
      <path d="M40 52 H60 L63 80 Q50 86 37 80Z" fill="#549699" {...LINE} />
      <path d="M22 44 Q50 34 78 44 L72 55 Q50 67 28 55Z" fill="#79babb" {...LINE} />
      <ellipse cx="50" cy="44" rx="27" ry="8" fill="#caf0ed" {...LINE} />
      <path d="M32 43 V27 H41" fill="none" stroke="#576d74" strokeWidth="6" strokeLinecap="round" />
      <path d="M42 27 Q56 19 58 43" fill="none" stroke="#4cb9df" strokeWidth="4" strokeLinecap="round" />
    </g>,
  },
  signpost: {
    body: <g>{shadow}
      <rect x="46" y="15" width="9" height="68" rx="2" fill="#805535" {...LINE} />
      <path d="M24 22 H72 L83 31 L72 40 H24 Z" fill="#e7b371" {...LINE} />
      <path d="M69 46 H28 L17 55 L28 64 H69 Z" fill="#b97f45" {...LINE} />
      <path d="M35 31 H66 M32 55 H56" stroke="#82552f" strokeWidth="3" />
    </g>,
  },
  'vending-machine': {
    body: <g>{shadow}
      <rect x="26" y="13" width="48" height="69" rx="4" fill="#548abb" {...LINE} />
      <rect x="31" y="19" width="38" height="32" rx="2" fill="#dceffc" />
      {[25, 38].map((y) => ['#e57c59', '#62ac75', '#efb94c'].map((fill, i) =>
        <rect key={y + i} x={35 + i * 11} y={y} width="7" height="10" rx="2" fill={fill} />))}
      <rect x="35" y="66" width="29" height="8" rx="2" fill="#2e475a" />
    </g>,
    bulbs: [[38, 55, 2], [49, 55, 2], [60, 55, 2]],
  },
  postbox: {
    body: <g>{shadow}
      <rect x="44" y="57" width="12" height="28" fill="#53616a" {...LINE} />
      <rect x="24" y="19" width="52" height="47" rx="6" fill="#d74a3e" {...LINE} />
      <rect x="33" y="28" width="34" height="6" rx="2" fill="#442f30" />
      <path d="M39 42 H61 M39 48 H61 M50 48 V59" stroke="#fff7e8" strokeWidth="4" />
    </g>,
  },
  'ema-rack': {
    body: <g>{shadow}
      <path d="M22 78V30 M78 78V30 M20 38H80" stroke="#855936" strokeWidth="6" />
      <path d="M14 31L23 20H77L86 31Z" fill="#955b42" {...LINE} />
      {[32, 50, 68].map((x) => <g key={x}>
        <path d={`M${x} 37v10`} stroke="#ba5046" strokeWidth="2" />
        <path d={`M${x - 8} 50l8 -6 8 6v13h-16Z`} fill="#efc68c" {...LINE} />
        <circle cx={x} cy="55" r="3" fill="#bd6153" />
      </g>)}
    </g>,
  },
  'festival-lantern': {
    body: <g>{shadow}
      <path d="M30 78V18H65 M58 18V29" fill="none" stroke="#694834" strokeWidth="5" />
      <rect x="41" y="30" width="34" height="38" rx="14" fill="#ee6955" {...LINE} />
      <path d="M48 30H68 M48 68H68" stroke="#493c37" strokeWidth="5" />
      <path d="M43 42H73 M43 55H73" stroke="#ffd498" strokeWidth="3" />
    </g>,
    bulbs: [[58, 49, 6]],
  },
  'camp-lantern': {
    body: <g>{shadow}
      <path d="M38 33 V25 A12 12 0 0 1 62 25 V33" fill="none" stroke="#395c58" strokeWidth="5" />
      <path d="M35 37 H65 L68 65 Q50 73 32 65Z" fill="#ffe5a0" {...LINE} />
      <path d="M30 38 L37 29 H63 L70 38Z M31 69 H69 L72 77 H28Z" fill="#487971" {...LINE} />
      <path d="M35 40 L38 65 M65 40 L62 65" fill="none" stroke="#487971" strokeWidth="3" />
    </g>,
    bulbs: [[50, 55, 7]],
  },
  telescope: {
    body: <g>{shadow}
      <path d="M50 47 L30 78 M50 47 V82 M50 47 L70 78" fill="none" stroke="#655f68" strokeWidth="5" strokeLinecap="round" />
      <g transform="rotate(-32 50 41)">
        <rect x="19" y="37" width="19" height="8" rx="2" fill="#515366" {...LINE} />
        <rect x="32" y="34" width="39" height="14" rx="3" fill="#848dbd" {...LINE} />
        <rect x="66" y="30" width="11" height="22" rx="3" fill="#b8daeb" {...LINE} />
      </g>
    </g>,
  },
  'beach-pail': {
    body: <g>{shadow}
      <path d="M21 44 Q22 13 41 18 Q53 20 55 43" fill="none" stroke="#e7b74d" strokeWidth="5" />
      <path d="M17 43 H61 L55 70 Q39 79 23 70Z" fill="#e58a68" {...LINE} />
      <ellipse cx="39" cy="43" rx="22" ry="7" fill="#f6c282" {...LINE} />
      <path d="M65 63 L79 32" stroke="#51a3ae" strokeWidth="5" />
      <path d="M75 32 L77 24 L87 28 L81 36Z M59 58 L71 63 L68 72 L59 77 L55 69Z" fill="#69bcc0" {...LINE} />
    </g>,
  },
  'beach-chair': {
    body: <g>{shadow}
      <path d="M24 76 L56 51 M63 76 L33 55" fill="none" stroke="#836247" strokeWidth="5" />
      <path d="M17 59 L38 48 L53 20 L77 25 L62 57 L41 68Z" fill="#62a9bb" {...LINE} />
      <path d="M24 60 L45 50 L59 22 M35 64 L56 54 L70 24" fill="none" stroke="#fff4d8" strokeWidth="4" />
    </g>,
  },
  surfboard: {
    body: <g>{shadow}
      <g transform="rotate(23 50 48)">
        <path d="M50 12 Q71 32 62 66 L56 80 H44 L38 66 Q29 32 50 12Z" fill="#eb9178" {...LINE} />
        <path d="M50 17 L54 76 H47Z" fill="#fff3c7" />
        <path d="M37 45 Q49 52 64 44 L64 49 Q50 56 37 50Z" fill="#529caa" />
      </g>
    </g>,
  },
  'beach-ball': {
    body: <g>{shadow}
      <circle cx="50" cy="49" r="29" fill="#fff1be" {...LINE} />
      <path d="M41 22 Q68 26 79 49 Q77 63 66 72 Q65 39 41 22Z" fill="#e57a60" />
      <path d="M41 22 Q43 49 23 60 Q30 75 47 78 Q60 49 41 22Z" fill="#5baeb8" />
      <ellipse cx="41" cy="24" rx="5" ry="3" fill="#f5b353" />
    </g>,
  },
  'swim-ring': {
    body: <g>
      <ellipse cx="50" cy="55" rx="29" ry="19" fill="none" stroke="#bd6359" strokeWidth="15" />
      <ellipse cx="50" cy="52" rx="29" ry="19" fill="none" stroke="#ea806a" strokeWidth="14" />
      <ellipse cx="50" cy="52" rx="29" ry="19" pathLength="100" fill="none" stroke="#fff3cd" strokeWidth="14" strokeDasharray="7 18" />
    </g>,
  },
  sandcastle: {
    body: <g>{shadow}
      <path d="M32 68 L36 38 H64 L68 68Z" fill="#e4bd7a" {...LINE} />
      <path d="M50 38 V16 L67 21 L50 26" fill="#df7861" stroke="#825e43" strokeWidth="2" />
      <path d="M14 74 L18 44 H24 V49 H31 V44 H37 L40 74Z M60 74 L63 44 H69 V49 H76 V44 H82 L86 74Z" fill="#edcb88" {...LINE} />
      <path d="M39 73 V62 Q50 47 61 62 V73Z" fill="#956b47" />
    </g>,
  },
  hammock: {
    body: <g>{shadow}
      <path d="M17 72 V28 M83 72 V28" stroke="#8f6442" strokeWidth="7" strokeLinecap="round" />
      <path d="M17 32 Q50 60 83 32 Q52 89 17 32Z" fill="#54aea2" {...LINE} />
      <path d="M27 43 Q50 67 72 43" fill="none" stroke="#fff2bd" strokeWidth="4" />
    </g>,
  },
  'sunflower-bed': {
    body: <g>{shadow}
      <path d="M15 65H85L79 78H21Z" fill="#b07a52" {...LINE} />
      {[[32, 39], [65, 30]].map(([x, y]) => <g key={x}>
        <path d={`M${x} 66V${y}`} stroke="#53804e" strokeWidth="4" />
        <ellipse cx={x + 6} cy="54" rx="8" ry="4" fill="#659854" />
        {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx={x} cy={y - 9} rx="5" ry="8"
          transform={`rotate(${45 * i} ${x} ${y})`} fill="#f7be32" />)}
        <circle cx={x} cy={y} r="8" fill="#754d32" />
      </g>)}
    </g>,
  },
  'tulip-bed': {
    body: <g>{shadow}
      <path d="M12 60 L24 49 H77 L88 61 L82 76 H18Z" fill="#bc8462" {...LINE} />
      <path d="M18 60 L26 53 H74 L82 60Z" fill="#78563d" />
      {['#e77373', '#ffd265', '#bb93d6'].map((fill, i) => <g key={fill} transform={`translate(${30 + i * 20} 0)`}>
        <path d="M0 59 V40 M0 54 Q-7 54 -8 46 Q-2 47 0 54" fill="#54824e" stroke="#54824e" strokeWidth="3" />
        <path d="M-8 29 L-4 33 L0 26 L4 33 L8 29 Q10 43 0 44 Q-10 43 -8 29Z" fill={fill} {...LINE} />
      </g>)}
    </g>,
  },
  'flower-arch': {
    body: <g>{shadow}
      <path d="M22 78 V48 A28 28 0 0 1 78 48 V78" fill="none" stroke="#59845b" strokeWidth="8" />
      {[[22, 51], [27, 32], [41, 21], [58, 21], [72, 32], [78, 51]].map(([x, y], index) =>
        <g key={x} transform={`translate(${x} ${y})`}>
          {[0, 90, 180, 270].map((angle) => <ellipse key={angle} cy="-3.8" rx="3.6" ry="4.4" transform={`rotate(${angle})`} fill={index % 2 ? '#fff2ce' : '#ea92b2'} />)}
          <circle r="2.6" fill="#f2bf5e" />
        </g>)}
    </g>,
  },
  'parasol-table': {
    body: <g>{shadow}
      <path d="M40 64 L36 79 M60 64 L64 79" stroke="#775741" strokeWidth="5" />
      <ellipse cx="50" cy="62" rx="23" ry="7" fill="#d4a876" {...LINE} />
      <path d="M50 62 V29" stroke="#775741" strokeWidth="4" />
      <path d="M13 40 Q24 22 50 13 Q77 23 87 40 Q51 51 13 40Z" fill="#ed9965" {...LINE} />
      <path d="M50 16 Q42 26 37 43 Q50 46 62 43 Q58 27 50 16Z" fill="#fff0c3" />
    </g>,
  },
  'apple-basket': {
    body: <g>{shadow}
      <path d="M28 54 Q27 12 50 14 Q73 12 72 54" fill="none" stroke="#986541" strokeWidth="5" />
      {[[34, 48], [48, 39], [64, 47], [49, 53]].map(([x, y]) =>
        <g key={x}><circle cx={x} cy={y} r="9" fill="#da594d" {...LINE} />
          <path d={`M${x} ${y - 7} l3 -6`} stroke="#597d40" strokeWidth="3" /></g>)}
      <path d="M19 51 Q50 60 81 51 L73 73 Q50 84 27 73Z" fill="#cc975b" {...LINE} />
      <path d="M27 62 Q50 69 74 62 M31 69 Q50 76 70 69" fill="none" stroke="#a67648" strokeWidth="3" />
    </g>,
  },
  scarecrow: {
    body: <g>{shadow}
      <path d="M50 80 V40 M17 47 H83" stroke="#855d40" strokeWidth="5" />
      <path d="M20 43 L39 40 H61 L80 43 L77 54 L59 50 L63 66 H37 L41 50 L23 54Z" fill="#5a9eaa" {...LINE} />
      <circle cx="50" cy="32" r="11" fill="#f3ce93" {...LINE} />
      <path d="M30 26 L38 23 L41 13 H59 L62 23 L70 26Z" fill="#dfb457" {...LINE} />
      <path d="M46 32 h1 M53 32 h1 M47 36 q3 3 6 0" fill="none" stroke="#654630" strokeWidth="2" />
      <path d="M43 43 H57 L51 53Z" fill="#d66e53" />
    </g>,
  },
  wheelbarrow: {
    body: <g>{shadow}
      <circle cx="28" cy="66" r="12" fill="#404d4c" {...LINE} />
      <circle cx="28" cy="66" r="5" fill="#c5c7b7" />
      <path d="M28 66 L65 48 L88 38 M60 51 L65 72" fill="none" stroke="#855e43" strokeWidth="5" strokeLinecap="round" />
      <path d="M16 36 L72 40 L61 56 L32 54Z" fill="#539b84" {...LINE} />
      <path d="M16 36 L27 29 L79 32 L72 40Z" fill="#a9ccaf" {...LINE} />
    </g>,
  },
  'watering-can': {
    body: <g>{shadow}
      <path d="M35 44 C12 29 9 65 34 59" stroke="#448bb0" strokeWidth="7" fill="none" />
      <path d="M57 52 L77 32 L81 38 L61 65Z" fill="#5cadd1" {...LINE} />
      <path d="M30 40 Q46 34 61 40 L65 68 Q46 78 27 68Z" fill="#5cadd1" {...LINE} />
      <ellipse cx="46" cy="40" rx="15" ry="4" fill="#397896" />
      <ellipse cx="80" cy="34" rx="5" ry="9" transform="rotate(-36 80 34)" fill="#a8d5dd" {...LINE} />
    </g>,
  },
  'hay-bale': {
    body: <g>{shadow}
      <path d="M25 39 L64 27 Q80 25 85 44 Q91 64 74 69 L38 79Z" fill="#d9ae54" {...LINE} />
      <path d="M52 31 Q72 41 63 73 M65 28 Q85 38 76 68" fill="none" stroke="#a47b41" strokeWidth="3" />
      <ellipse cx="33" cy="58" rx="18" ry="21" transform="rotate(-18 33 58)" fill="#f0cb73" {...LINE} />
      <path d="M31 58 Q34 52 37 57 Q41 65 32 66 Q22 63 25 53 Q31 43 40 51" fill="none" stroke="#b58b40" strokeWidth="3" />
    </g>,
  },
  'tool-shed': {
    body: <g>{shadow}
      <rect x="21" y="37" width="58" height="39" fill="#c99869" {...LINE} />
      <path d="M14 39 L48 17 L86 39Z" fill="#648a76" {...LINE} />
      <rect x="29" y="45" width="28" height="31" fill="#966e50" {...LINE} />
      <path d="M31 48 L55 73 M32 73 L55 48" stroke="#dcb48b" strokeWidth="3" />
      <path d="M66 46 L70 68" stroke="#78563f" strokeWidth="3" />
      <path d="M65 65 L74 63 L75 71 L71 75 L66 71Z" fill="#849899" {...LINE} />
    </g>,
  },
  'hand-pump': {
    body: <g>{shadow}
      <ellipse cx="46" cy="75" rx="24" ry="6" fill="#a9a999" {...LINE} />
      <path d="M38 71 L41 34 H52 L55 71Z" fill="#4887a1" {...LINE} />
      <path d="M42 45 H27 V53 H19 V40 H42Z" fill="#65a4bc" {...LINE} />
      <path d="M43 31 L49 24 L78 39" fill="none" stroke="#405c69" strokeWidth="5" strokeLinecap="round" />
      <circle cx="47" cy="31" r="5" fill="#76acba" {...LINE} />
    </g>,
  },
  'lifeguard-chair': {
    body: <g>{shadow}
      <path d="M34 43 L25 78 M64 43 L74 78 M34 29 V46 M65 29 V46" fill="none" stroke="#926c4c" strokeWidth="5" />
      <rect x="32" y="40" width="36" height="8" rx="2" fill="#f7e9cc" {...LINE} />
      <path d="M25 28 L46 15 L75 27 L72 31 H25Z" fill="#e67d69" {...LINE} />
      <path d="M43 47 L38 78 M57 47 L52 78 M42 54 H56 M41 62 H54 M39 70 H53" fill="none" stroke="#a07c55" strokeWidth="3" />
    </g>,
  },
  'path-light': {
    body: <g>{shadow}
      <ellipse cx="50" cy="71" rx="20" ry="5" fill="#536562" {...LINE} />
      <rect x="39" y="44" width="22" height="27" rx="3" fill="#506361" {...LINE} />
      <rect x="39" y="36" width="22" height="17" rx="3" fill="#ffe5a3" {...LINE} />
      <path d="M35 37 L40 31 H60 L65 37Z" fill="#637774" {...LINE} />
    </g>,
    bulbs: [[50, 44, 6]],
  },
  'star-chart': {
    body: <g>{shadow}
      <path d="M32 47 V73 M68 47 V73" stroke="#8d7055" strokeWidth="5" />
      <rect x="15" y="20" width="70" height="36" rx="4" fill="#36486d" {...LINE} />
      <path d="M24 31 L35 45 L48 28 L61 42 L75 27" fill="none" stroke="#a2bad6" strokeWidth="2" />
      {chartStars.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#ffe69b" />)}
    </g>,
    bulbs: chartStars,
  },
  'trail-marker': {
    body: <g>{shadow}
      <rect x="46" y="19" width="8" height="57" rx="2" fill="#976d49" {...LINE} />
      <path d="M26 24 H69 L80 34 L69 44 H26Z" fill="#487f68" {...LINE} />
      <path d="M33 39 L42 28 L49 36 L53 31 L60 39Z" fill="#fff3d9" />
      <path d="M64 30 L69 34 L64 38" fill="none" stroke="#fff3d9" strokeWidth="3" />
    </g>,
  },
  'hiking-pack': {
    body: <g>{shadow}
      <path d="M42 30 V23 Q50 13 58 23 V30" fill="none" stroke="#514d49" strokeWidth="5" />
      <rect x="27" y="28" width="46" height="45" rx="11" fill="#b8654d" {...LINE} />
      <rect x="31" y="25" width="38" height="16" rx="7" fill="#dc9270" {...LINE} />
      <rect x="35" y="50" width="30" height="16" rx="4" fill="#d58461" {...LINE} />
      <path d="M38 54 H60" stroke="#71523f" strokeWidth="2" />
      <rect x="47" y="37" width="6" height="9" rx="2" fill="#f1c672" />
    </g>,
  },
  bedroll: {
    body: <g>{shadow}
      <path d="M28 43 L68 34 Q82 33 84 49 Q85 61 75 65 L32 74Z" fill="#89996d" {...LINE} />
      <path d="M43 40 Q55 46 53 69 M61 36 Q73 41 72 65" fill="none" stroke="#665645" strokeWidth="5" />
      <ellipse cx="30" cy="59" rx="13" ry="16" fill="#b3bf8a" {...LINE} />
      <path d="M24 68 Q17 53 28 50 Q39 48 38 61 Q37 69 30 66 Q24 62 29 57" fill="none" stroke="#70825a" strokeWidth="3" strokeLinecap="round" />
    </g>,
  },
  'water-jug': {
    body: <g>{shadow}
      <path d="M29 60 H63 L67 74 H60 L57 66 H35 L32 74 H25Z" fill="#8a694e" {...LINE} />
      <rect x="27" y="29" width="38" height="32" rx="7" fill="#75aaa2" {...LINE} />
      <rect x="26" y="24" width="40" height="8" rx="4" fill="#efe8cc" {...LINE} />
      <path d="M36 24 V19 H55 V24" fill="none" stroke="#546767" strokeWidth="4" />
      <path d="M59 52 H69 V57" fill="none" stroke="#4f6266" strokeWidth="4" />
      <path d="M64 61 H76 L74 72 H66Z" fill="#fff4d4" {...LINE} />
    </g>,
  },
  'camp-chair': {
    body: <g>{shadow}
      <path d="M27 48 L61 76 M68 47 L32 76" stroke="#51616a" strokeWidth="4" strokeLinecap="round" />
      <path d="M32 22 L68 25 L64 48 L35 45Z" fill="#d28352" {...LINE} />
      <path d="M35 45 L64 48 L72 57 L27 54Z" fill="#efac76" {...LINE} />
      <path d="M30 23 L34 46 M69 25 L65 49" stroke="#51616a" strokeWidth="3" />
    </g>,
  },
  'camp-cooler': {
    body: <g>{shadow}
      <rect x="22" y="43" width="56" height="29" rx="5" fill="#67a6b9" {...LINE} />
      <rect x="20" y="36" width="60" height="10" rx="4" fill="#f6f3df" {...LINE} />
      <path d="M28 40 V31 Q28 26 34 26 H66 Q72 26 72 31 V40" fill="none" stroke="#486471" strokeWidth="4" />
      <rect x="46" y="43" width="8" height="8" rx="2" fill="#efc776" {...LINE} />
    </g>,
  },
  'orchard-sign': {
    body: <g>{shadow}
      <rect x="46" y="43" width="8" height="31" rx="2" fill="#986e49" {...LINE} />
      <rect x="21" y="21" width="58" height="35" rx="5" fill="#e7c28c" {...LINE} />
      <path d="M50 34 C37 26 36 45 45 49 Q48 51 50 49 Q57 52 61 44 C66 33 58 29 50 34Z" fill="#cd5547" />
      <path d="M50 34 Q51 26 59 26 Q58 33 50 34Z" fill="#548650" />
    </g>,
  },
  'orchard-ladder': {
    body: <g>{shadow}
      <path d="M44 25 L57 69 M63 25 L77 69" stroke="#8f6944" strokeWidth="5" strokeLinecap="round" />
      <path d="M43 25 L27 74 M63 25 L47 74" stroke="#b58551" strokeWidth="6" strokeLinecap="round" />
      <path d="M31 64 H50 M35 52 H54 M39 40 H58" stroke="#dfb777" strokeWidth="5" strokeLinecap="round" />
      <rect x="39" y="22" width="28" height="6" rx="2" fill="#dfb777" {...LINE} />
    </g>,
  },
  'apple-wagon': {
    body: <g>{shadow}
      <path d="M64 52 L83 41 H89" fill="none" stroke="#886646" strokeWidth="5" strokeLinecap="round" />
      {[29, 57].map(x => <circle key={x} cx={x} cy="68" r="8" fill="#4f5551" {...LINE} />)}
      {[25, 40, 55].map(x => <g key={x}>
        <circle cx={x + 2} cy="43" r="8" fill="#d95245" {...LINE} />
        <path d={`M${x + 2} 36 q0 -5 4 -7`} fill="none" stroke="#628849" strokeWidth="3" />
      </g>)}
      <path d="M14 47 H71 L65 63 H20Z" fill="#c98b5e" {...LINE} />
      <path d="M20 54 H66" stroke="#986845" strokeWidth="2" />
    </g>,
  },
  beehive: {
    body: <g>{shadow}
      <path d="M31 61 V75 M68 61 V75" stroke="#846647" strokeWidth="6" />
      {[32, 43, 54].map(y => <rect key={y} x="25" y={y} width="50" height="12" rx="2" fill="#e5b45e" {...LINE} />)}
      <path d="M20 32 L25 24 H75 L80 32Z" fill="#879b8c" {...LINE} />
      <rect x="40" y="58" width="20" height="4" rx="2" fill="#594731" />
      <path d="M33 62 H66 L69 68 H30Z" fill="#b58146" {...LINE} />
    </g>,
  },
  birdhouse: {
    body: <g>{shadow}
      <rect x="46" y="48" width="8" height="27" rx="2" fill="#997351" {...LINE} />
      <path d="M31 32 L50 17 L69 32 V55 H31Z" fill="#deb57c" {...LINE} />
      <path d="M25 32 L50 12 L75 32 L71 37 L50 21 L29 37Z" fill="#c46551" {...LINE} />
      <circle cx="50" cy="35" r="7" fill="#514334" />
      <rect x="47" y="46" width="8" height="4" rx="2" fill="#936746" />
    </g>,
  },
  birdbath: {
    body: <g>{shadow}
      <path d="M43 48 H57 L55 65 L65 72 Q50 79 35 72 L45 65Z" fill="#adb6a7" {...LINE} />
      <path d="M20 39 Q24 57 50 57 Q76 57 80 39Z" fill="#bfc8b6" {...LINE} />
      <ellipse cx="50" cy="39" rx="30" ry="8" fill="#85cbd3" {...LINE} />
      <ellipse cx="66" cy="33" rx="7" ry="5" fill="#b38359" {...LINE} />
      <circle cx="61" cy="28" r="4" fill="#d1a474" /><path d="M58 27 L53 29 L58 30Z" fill="#d68c42" />
      <path d="M35 39 Q42 43 50 40" fill="none" stroke="#daf5f1" strokeWidth="2" />
    </g>,
  },
  'garden-hedge': {
    body: <g>{shadow}
      <path d="M8 65 L8 47 Q10 36 22 39 Q29 30 40 35 Q48 29 58 35 Q71 29 77 38 Q88 34 92 45 V65 Q83 72 68 68 Q55 74 41 69 Q23 75 8 65Z" fill="#598b52" {...LINE} />
      <path d="M17 48 Q23 42 28 46 M38 44 Q44 39 49 43 M62 47 Q69 40 76 44" stroke="#99bf72" strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>,
  },
  'brick-gateposts': {
    body: <g>{shadow}
      {[17, 62].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <rect x="2" y="35" width="19" height="37" fill="#bd7963" {...LINE} />
        <path d="M3 44 H20 M3 54 H20 M3 64 H20 M11 35 V44 M15 44 V54 M10 54 V64" stroke="#f0c9a5" strokeWidth="2" />
        <rect x="0" y="29" width="23" height="7" rx="2" fill="#e7d4b1" {...LINE} />
        <rect x="0" y="71" width="23" height="5" fill="#9f715c" {...LINE} />
      </g>)}
    </g>,
  },
  'flower-planter': {
    body: <g>{shadow}
      {['#ea8cb0', '#ffcd67', '#aa93d5'].map((color, i) => <g key={color} transform={`translate(${29 + 21 * i} ${i === 1 ? 31 : 37})`}>
        <path d="M0 0 V22 M0 16 L-6 11" fill="none" stroke="#518951" strokeWidth="3" />
        {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-5" rx="4" ry="5" fill={color} transform={`rotate(${a})`} />)}
        <circle r="3" fill="#fff1ae" />
      </g>)}
      <path d="M18 53 H82 L77 73 H23Z" fill="#c17d63" {...LINE} />
      <rect x="16" y="51" width="68" height="7" rx="2" fill="#e2a282" {...LINE} />
    </g>,
  },
  'platform-shelter': {
    body: <g>{shadow}
      <path d="M25 29 V73 M74 29 V73" stroke="#697e82" strokeWidth="5" />
      <path d="M28 54 H71 V61 H28Z M24 62 H75 V68 H24Z" fill="#d59760" {...LINE} />
      <path d="M31 69 V74 M68 69 V74" stroke="#695948" strokeWidth="4" />
      <path d="M13 34 L24 19 H76 L87 34Z" fill="#638eae" {...LINE} />
      <path d="M14 34 H86 V39 H14Z" fill="#b4d2dc" {...LINE} />
    </g>,
  },
  'departure-board': {
    nightDisplay: departureDisplay,
    body: <g>
      <path d="M26 55 V79 M74 55 V79" stroke="#536571" strokeWidth="6" />
      <rect x="11" y="21" width="78" height="37" rx="5" fill="#263b44" {...LINE} />
      {departureDisplay}
    </g>,
  },
  'route-board': {
    body: <g>{shadow}
      <path d="M29 50 V75 M71 50 V75" stroke="#586e73" strokeWidth="6" />
      <rect x="16" y="20" width="68" height="39" rx="3" fill="#fff4d9" {...LINE} />
      <path d="M23 34 H74" stroke="#dc775e" strokeWidth="4" />
      <path d="M49 34 V48 H74" fill="none" stroke="#5387ad" strokeWidth="4" />
      {[27, 49, 70].map(x => <circle key={x} cx={x} cy="34" r="3" fill="white" stroke="#435a60" />)}
      <circle cx="70" cy="48" r="3" fill="white" stroke="#435a60" />
    </g>,
  },
  'stamp-board': {
    body: <g>{shadow}
      <path d="M26 58v18 M74 58v18" stroke="#835d3b" strokeWidth="6" />
      <rect x="13" y="19" width="74" height="44" rx="5" fill="#fff3cf" stroke="#aa7941" strokeWidth="5" />
      <text x="50" y="39" fontSize="16" textAnchor="middle">🚂 🐚</text>
      <text x="50" y="56" fontSize="16" textAnchor="middle">🌷 ⛰️</text>
    </g>,
  },
  'station-stamp': {
    body: <g>{shadow}
      <path d="M24 48h52v26H24Z" fill="#a75c52" {...LINE} />
      <path d="M18 44h64v8H18Z" fill="#e5bb88" {...LINE} />
      <rect x="27" y="39" width="23" height="5" rx="2" fill="#454760" />
      <path d="M57 40v-6h3v-7h7v7h3v6Z" fill="#915044" {...LINE} />
      <circle cx="63" cy="24" r="7" fill="#db876b" {...LINE} />
      <circle cx="50" cy="63" r="7" fill="#fff2cc" />
    </g>,
  },
  'lost-property-box': {
    body: <g>{shadow}
      <path d="M61 50L68 23q2 -9 8 -5q4 3 0 8" fill="none" stroke="#9d6755" strokeWidth="4" />
      <path d="M28 45q0 -16 13 -16q12 0 13 16Z" fill="#e9b960" {...LINE} />
      <path d="M22 44h36v5H22Z" fill="#be854c" {...LINE} />
      <path d="M17 47h66l-5 29H22Z" fill="#598d91" {...LINE} />
      <rect x="39" y="53" width="22" height="13" rx="2" fill="#fff0cb" />
      <path d="M47 57q4 -5 7 0q1 2 -4 4" fill="none" stroke="#486769" strokeWidth="2" />
    </g>,
  },
  'coin-locker': {
    body: <g>{shadow}
      <rect x="19" y="21" width="62" height="55" rx="4" fill="#48677d" {...LINE} />
      {[24, 42, 60].map(x => [26, 49].map(y => <g key={`${x}-${y}`}>
        <rect x={x} y={y} width="16" height="21" rx="2" fill="#a2cad9" />
        <rect x={x + 4} y={y + 3} width="8" height="2" fill="#eff4ed" />
        <circle cx={x + 12} cy={y + 13} r="2" fill="#a37738" />
      </g>))}
    </g>,
  },
  'ticket-gate': {
    body: <g>{shadow}
      {[18, 58].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <path d="M0 41 L9 30 H26 V61 L17 73 H0Z" fill="#a8b8b9" {...LINE} />
        <path d="M0 41 L9 30 H26 L17 41Z" fill="#439d94" {...LINE} />
        <rect x="3" y="45" width="11" height="10" rx="2" fill="#294754" />
        <path d="M5 51 H12 M9 48 L12 51 L9 53" fill="none" stroke="#9dea97" strokeWidth="2" />
      </g>)}
      <path d="M36 50 L44 47 V59 L36 63Z M59 46 L52 49 V61 L59 57Z" fill="#ed997e" {...LINE} />
    </g>,
  },
  'ticket-machine': {
    body: <g>{shadow}
      <rect x="26" y="16" width="48" height="62" rx="5" fill="#65a28d" {...LINE} />
      <rect x="32" y="23" width="36" height="22" rx="3" fill="#d6f3ea" {...LINE} />
      <path d="M37 37 H43 L49 30 H62" fill="none" stroke="#5387ac" strokeWidth="3" />
      <circle cx="62" cy="51" r="3" fill="#f8cc69" />
      <rect x="34" y="59" width="29" height="7" rx="2" fill="#344953" />
      <path d="M40 62 H58 L54 70 H36Z" fill="#ffe9ae" {...LINE} />
    </g>,
  },
  'station-clock': {
    body: <g>{shadow}
      <rect x="46" y="40" width="8" height="34" fill="#517d79" {...LINE} />
      <rect x="35" y="71" width="30" height="6" rx="3" fill="#40645f" {...LINE} />
      <circle cx="50" cy="32" r="20" fill="#517d79" {...LINE} />
      <Clock cx={50} cy={32} r={16} />
    </g>,
  },
  'carrot-crate': {
    body: <g>{shadow}
      <path d="M20 44 L32 35 H79 V63 L69 74 H20Z" fill="#a26b44" {...LINE} />
      {[30, 45, 60].map(x => <g key={x} transform={`translate(${x} 0) rotate(12 0 42)`}>
        <path d="M0 41 L-5 29 M0 41 L4 26" stroke="#51854c" strokeWidth="4" strokeLinecap="round" />
        <path d="M-6 42 Q0 34 7 42 L0 63Z" fill="#f29342" {...LINE} />
      </g>)}
      <path d="M19 52 H69 V74 H19Z" fill="#d6a16b" {...LINE} />
      <path d="M20 63 H68" stroke="#a26b44" strokeWidth="2" />
    </g>,
  },
  'milk-can': {
    body: <g>{shadow}
      <path d="M31 52 Q18 49 24 37 Q28 33 36 39 M65 39 Q74 33 78 40 Q82 49 69 52" fill="none" stroke="#698491" strokeWidth="4" />
      <path d="M36 30 H64 V38 L70 46 V71 Q50 79 30 71 V46 L36 38Z" fill="#afc8d0" {...LINE} />
      <ellipse cx="50" cy="29" rx="16" ry="5" fill="#dce7e9" {...LINE} />
      <path d="M31 60 Q50 65 69 60 M31 66 Q50 71 69 66" fill="none" stroke="#7394a2" strokeWidth="2" />
    </g>,
  },
  'beach-kite': {
    body: <g>{shadow}
      <path d="M24 76Q48 73 58 39" fill="none" stroke="#71624f" strokeWidth="2" />
      <path d="M57 12L79 30L60 56L39 32Z" fill="#f39d49" {...LINE} />
      <path d="M57 12L60 56L39 32Z" fill="#3c9faa" />
      <path d="M60 55q11 6 6 15" fill="none" stroke="#bf584c" strokeWidth="2" />
      <path d="M61 62l10 5v-7l-10 7Z" fill="#bf584c" />
    </g>,
  },
  windsock: {
    body: <g>{shadow}
      <path d="M30 78V21" stroke="#69787e" strokeWidth="5" />
      <path d="M30 26L42 18V40Z" fill="none" stroke="#69787e" strokeWidth="2" />
      <path d="M42 18L83 29V38L42 40Z" fill="#ed7947" {...LINE} />
      <path d="M51 22L58 24V38L51 39Z M66 26L72 28V37L66 38Z" fill="#fff4db" />
      <ellipse cx="42" cy="29" rx="4" ry="11" fill="#a44c37" />
    </g>,
  },
  'sand-flag': {
    body: <g>{shadow}
      <path d="M16 72 Q24 67 33 55 Q47 37 58 51 Q66 62 83 71 Q59 83 16 72Z" fill="#edc885" {...LINE} />
      <path d="M32 66 Q38 62 43 55" fill="none" stroke="#fff0bc" strokeWidth="3" strokeLinecap="round" />
      <path d="M48 53 V19" stroke="#926f50" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 21 H72 L67 27 L72 33 H50Z" fill="#ee735c" {...LINE} />
    </g>,
  },
  'changing-hut': {
    body: <g>{shadow}
      <path d="M26 42 H73 V77 H26Z" fill="#fff1d5" {...LINE} />
      <path d="M20 43 L50 19 L80 43Z" fill="#9e88c4" {...LINE} />
      <path d="M36 47 H63 V77 H36Z" fill="#74bbc1" {...LINE} />
      <path d="M42 49 V74 M50 49 V74 M57 49 V74" stroke="#55999e" strokeWidth="2" />
      <path d="M33 47 H66" stroke="#785e55" strokeWidth="4" strokeLinecap="round" />
    </g>,
  },
  'beach-towel': {
    body: <g>{shadow}
      <g transform="matrix(1 -.25 .45 .68 17 42)">
        <rect width="43" height="52" rx="3" fill="#ee9478" {...LINE} />
        {[6, 13, 36, 43].map(y => <rect key={y} x="1" y={y} width="41" height="3" fill="#fff0c9" />)}
      </g>
    </g>,
  },
  'beach-shower': {
    body: <g>{shadow}
      <path d="M18 71 L35 61 H76 L84 72 L68 79 H27Z" fill="#b7cfca" {...LINE} />
      <path d="M34 70 V29 Q34 21 43 21 H57 V28" fill="none" stroke="#5394ac" strokeWidth="6" />
      <path d="M48 34 Q48 24 58 25 Q68 26 68 34Z" fill="#87b9c4" {...LINE} />
      <path d="M52 39 L49 49 M58 40 V57 M64 39 L67 50" stroke="#72cce5" strokeWidth="3" strokeLinecap="round" />
      <circle cx="35" cy="49" r="4" fill="#ec9874" {...LINE} />
    </g>,
  },
  silo: {
    body: <g>{shadow}
      <path d="M29 33 H71 V73 Q50 85 29 73Z" fill="#e2d5b9" {...LINE} />
      <path d="M29 49 Q50 57 71 49 M29 64 Q50 72 71 64" fill="none" stroke="#b2a68d" strokeWidth="3" />
      <path d="M24 34 L50 12 L76 34 Q50 45 24 34Z" fill="#bf6553" {...LINE} />
      <path d="M57 39 V76 M65 37 V74 M57 47 H65 M57 55 H65 M57 63 H65 M57 71 H65" fill="none" stroke="#646d69" strokeWidth="2" />
    </g>,
  },
  'water-tub': {
    body: <g>{shadow}
      <path d="M18 43 Q50 30 82 43 L75 69 Q50 82 25 69Z" fill="#c49265" {...LINE} />
      <path d="M22 55 Q50 69 78 55 M24 64 Q50 77 76 64" fill="none" stroke="#716d60" strokeWidth="3" />
      <ellipse cx="50" cy="43" rx="32" ry="11" fill="#d8af7c" {...LINE} />
      <ellipse cx="50" cy="44" rx="26" ry="7" fill="#75bed1" />
      <path d="M34 44 Q40 40 47 43" fill="none" stroke="#caedf2" strokeWidth="2" />
    </g>,
  },
  seashell: {
    body: <g>{shadow}
      <path d="M42 73 L18 52 Q12 43 22 40 Q19 29 31 29 Q34 17 45 24 Q54 14 61 26 Q75 22 76 36 Q88 36 82 50 L56 73Z" fill="#e9b2a9" {...LINE} />
      <path d="M48 68 L24 43 M49 68 L33 32 M50 68 L46 27 M52 68 L60 29 M53 68 L72 38 M54 68 L78 47" fill="none" stroke="#ca8c89" strokeWidth="2.5" />
      <path d="M40 74 L44 66 H55 L60 74Z" fill="#f4cbba" {...LINE} />
    </g>,
  },
  'beach-crab': {
    body: <g>{shadow}
      {[-1, 1].map((side) => <g key={side} transform={`translate(50 52) scale(${side} 1)`}>
        {[-4, 3, 10, 16].map((y) => <path key={y} d={`M14 ${y - 4} L25 ${y} L31 ${y + 5}`} fill="none" stroke="#ab5842" strokeWidth="3" />)}
        <path d="M12 -6 L22 -18 L27 -13 L19 -2Z" fill="#d96d55" />
        <path d="M21 -13 Q12 -21 20 -30 L24 -23 L30 -31 Q40 -20 29 -12Z" fill="#ec8564" {...LINE} />
      </g>)}
      <ellipse cx="50" cy="52" rx="19" ry="13" fill="#dc7155" {...LINE} />
      <circle cx="43" cy="42" r="3" fill="#463a34" /><circle cx="57" cy="42" r="3" fill="#463a34" />
    </g>,
  },
  seagull: {
    body: <g>{shadow}
      <path d="M42 62 V73 H36 M55 62 V73 H61" stroke="#ce973e" strokeWidth="4" fill="none" />
      <path d="M16 39 L39 46 Q52 48 57 34 Q59 25 69 28 Q78 31 72 43 L65 48 Q62 67 43 65 Q28 63 16 39Z" fill="#fffaf0" {...LINE} />
      <path d="M19 40 Q39 42 56 50 Q45 59 30 53Z" fill="#c3d0d6" {...LINE} />
      <path d="M72 35 L85 39 L72 42Z" fill="#e8af48" {...LINE} />
      <circle cx="68" cy="33" r="2" fill="#39444a" />
    </g>,
  },
  starfish: {
    body: <g>{shadow}
      <path d="M49 17 Q52 13 54 21 L59 39 L79 36 Q88 35 80 42 L64 54 L72 73 Q76 82 68 76 L50 63 L32 75 Q24 81 28 71 L35 54 L18 43 Q10 37 20 38 L41 40Z" fill="#f4ae87" {...LINE} />
      {[0, 72, 144, 216, 288].map((angle) => <g key={angle} transform={`rotate(${angle} 50 50)`}>
        <circle cx="50" cy="38" r="2.6" fill="#db794c" />
        <circle cx="50" cy="31" r="1.7" fill="#db794c" />
      </g>)}
    </g>,
  },
  woodpile: {
    body: <g>{shadow}
      {[[29, 63], [48, 63], [67, 63], [38, 46], [57, 46], [48, 29]].map(([x, y]) =>
        <g key={x + '-' + y}>
          <path d={`M${x - 8} ${y - 5} l11 -8 q14 -5 16 9 l-11 11Z`} fill="#946545" {...LINE} />
          <circle cx={x} cy={y} r="9" fill="#e3b47c" {...LINE} />
          <circle cx={x} cy={y} r="4" fill="none" stroke="#b18355" strokeWidth="1.5" />
        </g>)}
    </g>,
  },
  'flower-bench': {
    body: <g>{shadow}
      <path d="M30 42 V76 M70 42 V76" stroke="#65574a" strokeWidth="5" />
      <rect x="22" y="38" width="56" height="12" rx="3" fill="#d99755" {...LINE} />
      <path d="M24 55 H76 L81 64 H19Z" fill="#e7ac6e" {...LINE} />
      {[17, 83].map((x) => <g key={x}>
        <path d={`M${x - 9} 56 h18 l-3 16 h-12Z`} fill="#bf7557" {...LINE} />
        <ellipse cx={x} cy="53" rx="10" ry="6" fill="#60945b" />
        <circle cx={x - 4} cy="49" r="4" fill="#f17e9e" />
        <circle cx={x + 4} cy="51" r="4" fill="#ffcf67" />
      </g>)}
    </g>,
  },
  bench: {
    body: <g>{shadow}
      <path d="M29 36 V80 M71 36 V80" fill="none" stroke="#495a52" strokeWidth="5" />
      <rect x="17" y="33" width="66" height="13" rx="3" fill="#d99755" {...LINE} />
      <path d="M19 55 H81 L88 65 H12 Z" fill="#e7ac6e" {...LINE} />
      <path d="M20 66 V83 M80 66 V83" stroke="#495a52" strokeWidth="5" />
    </g>,
  },
  pine: {
    body: <g>{shadow}
      <rect x="45" y="66" width="10" height="21" rx="2" fill="#7b4a2c" {...LINE} />
      <path d="M50 8 L74 42 L62 42 L80 70 L20 70 L38 42 L26 42 Z" fill="#2f8f5b" {...LINE} />
      <path d="M50 8 L58 20 L50 17 L42 20 Z" fill="#ffffff" />
    </g>,
  },
  palm: {
    body: <g>{shadow}
      <path d="M46 88 Q42 60 52 36 L59 38 Q51 62 56 88 Z" fill="#b9864a" {...LINE} />
      {[[-62, 30], [-28, 34], [8, 36], [44, 34], [78, 30]].map(([angle, length]) => <path key={angle} transform={`rotate(${angle} 55 36)`}
        d={`M55 36 Q${55 + length / 2} ${22} ${55 + length} 34 Q${55 + length / 2} 32 55 36 Z`} fill="#4fae5b" {...LINE} strokeWidth={2} />)}
      <circle cx="52" cy="40" r="4" fill="#7b4a2c" />
      <circle cx="59" cy="42" r="4" fill="#7b4a2c" />
    </g>,
  },
  cactus: {
    body: <g>{shadow}
      <path d="M26 58 L26 46 Q26 40 31 40 Q36 40 36 46 L36 52 L42 52 L42 66 L34 66 Q26 66 26 58 Z" fill="#5fa55a" {...LINE} />
      <path d="M74 50 L74 38 Q74 32 69 32 Q64 32 64 38 L64 44 L58 44 L58 58 L66 58 Q74 58 74 50 Z" fill="#5fa55a" {...LINE} />
      <rect x="40" y="18" width="20" height="70" rx="10" fill="#6dbb63" {...LINE} />
      <path d="M50 26 L50 80" stroke="#4d9450" strokeWidth="2" strokeDasharray="3 6" />
      <circle cx="50" cy="17" r="5" fill="#ff8cc6" {...LINE} strokeWidth={1.6} />
    </g>,
  },
  snowman: {
    body: <g>{shadow}
      <circle cx="50" cy="66" r="22" fill="#ffffff" {...LINE} />
      <circle cx="50" cy="36" r="15" fill="#ffffff" {...LINE} />
      <rect x="38" y="8" width="24" height="14" rx="2" fill="#46404f" />
      <rect x="32" y="20" width="36" height="5" rx="2" fill="#46404f" />
      <circle cx="44" cy="33" r="2" fill="#46404f" />
      <circle cx="56" cy="33" r="2" fill="#46404f" />
      <path d="M50 37 L62 40 L50 42 Z" fill="#ff922b" />
      <path d="M36 48 Q50 56 64 48 L64 53 Q50 61 36 53 Z" fill="#e5484d" />
      <circle cx="50" cy="62" r="2" fill="#46404f" />
      <circle cx="50" cy="72" r="2" fill="#46404f" />
    </g>,
  },
  pyramid: {
    body: <g>{shadow}
      <path d="M50 12 L92 86 L8 86 Z" fill="#e9c46a" {...LINE} />
      <path d="M50 12 L92 86 L62 86 Z" fill="#d4a548" />
      <path d="M40 30 L60 30 M30 48 L70 48 M20 66 L80 66" stroke="#b98a3a" strokeWidth="2" />
      <path d="M50 12 L92 86 L8 86 Z" fill="none" {...LINE} />
      <path d="M44 86 L44 76 Q50 70 56 76 L56 86 Z" fill="#7b5a2c" />
    </g>,
  },
  tent: {
    body: <g>{shadow}
      <path d="M40 22 L84 84 L8 84 Z" fill="#ff922b" {...LINE} />
      <path d="M40 22 L56 84 L26 84 Z" fill="#7b4a2c" />
      <path d="M40 22 L41 84" stroke="#ffd8a8" strokeWidth="2" />
      <path d="M40 22 L84 84 L8 84 Z" fill="none" {...LINE} />
      <path d="M76 88 L80 72 L84 88 Z" fill="#8d5a2b" />
      <path d="M80 60 Q88 70 80 78 Q72 70 80 60 Z" fill="#ff6b35" />
    </g>,
    bulbs: [[80, 72, 4]],
  },
}

// ---- じめんと みち・せんろ -------------------------------------------------

function Road({ mask, bridge }: { mask: number; bridge: boolean }) {
  if (mask === 0) {
    return <g>
      <rect x="18" y="18" width="64" height="64" rx="16" fill="#d9d4c7" />
      <rect x="25" y="25" width="50" height="50" rx="11" fill="#5d6470" />
      <circle cx="50" cy="50" r="9" fill="none" stroke="#ffffff" strokeWidth="3" strokeDasharray="6 5" />
    </g>
  }
  const { segments, junction } = segmentsOf(mask)
  const ends = directions(mask).length === 1
  const cap = junction ? 'square' : ends ? 'round' : 'butt'
  return <g fill="none">
    {bridge && segments.map((segment, index) => <path key={`b${index}`} d={pathOf(segment)} stroke="#8d6e52" strokeWidth="68" strokeLinecap={cap} />)}
    {segments.map((segment, index) => <path key={`s${index}`} d={pathOf(segment)} stroke={bridge ? '#e8dcc8' : '#d9d4c7'} strokeWidth="62" strokeLinecap={cap} />)}
    {segments.map((segment, index) => <path key={`a${index}`} d={pathOf(segment)} stroke="#5d6470" strokeWidth="48" strokeLinecap={cap} />)}
    {segments.map((segment, index) => <path key={`l${index}`} d={pathOf(segment, 0, junction ? 0.5 : 1)} stroke="#ffffff" strokeWidth="3" strokeDasharray="9 8" />)}
  </g>
}

function Rail({ mask, bridge, overRoad }: { mask: number; bridge: boolean; overRoad: boolean }) {
  const { segments, junction } = segmentsOf(mask)
  const cap = junction ? 'square' : 'butt'
  return <g fill="none">
    {bridge && segments.map((segment, index) => <path key={`b${index}`} d={pathOf(segment)} stroke="#8d6e52" strokeWidth="50" strokeLinecap={cap} />)}
    {!overRoad && segments.map((segment, index) => <path key={`g${index}`} d={pathOf(segment)} stroke="#c2b59b" strokeWidth="42" strokeLinecap={cap} />)}
    {segments.map((segment, index) => <path key={`t${index}`} d={pathOf(segment)} stroke={overRoad ? '#f4f1ea' : '#8b5a2b'} strokeWidth="34" strokeDasharray="5 7" />)}
    {segments.flatMap((segment, index) => [-11, 11].map((offset) => <path key={`r${index}${offset}`} d={pathOf(segment, offset)} stroke="#5f6b78" strokeWidth="4.5" strokeLinecap={cap} />))}
  </g>
}

function roundedRect(radii: readonly [number, number, number, number]): string {
  const [tl, tr, br, bl] = radii
  return `M${tl} 0 L${100 - tr} 0 Q100 0 100 ${tr} L100 ${100 - br} Q100 100 ${100 - br} 100 L${bl} 100 Q0 100 0 ${100 - bl} L0 ${tl} Q0 0 ${tl} 0 Z`
}

const GROUND_FILL: Record<Exclude<Ground, 'water'>, readonly [string, string]> = {
  grass: ['#9bd66f', '#92ce66'],
  sand: ['#f4dfa6', '#eed597'],
  snow: ['#fbfdff', '#edf3f9'],
}

function GroundArt({ ground, bank, waterMask, checker }: { ground: Ground; bank: Ground; waterMask: number; checker: boolean }) {
  const land = ground === 'water' ? (bank === 'water' ? 'grass' : bank) : ground
  const base = <rect width="100" height="100" fill={GROUND_FILL[land][checker ? 0 : 1]} />
  if (ground !== 'water') return base
  const open = (dir: number) => !(waterMask & (1 << dir))
  const radius = (a: number, b: number) => (open(a) && open(b) ? 30 : 0)
  return <g>
    {base}
    <path d={roundedRect([radius(0, 3), radius(0, 1), radius(1, 2), radius(2, 3)])} fill="#5bbde8" />
    <path d="M18 34 q8 -6 16 0 M58 70 q8 -6 16 0" stroke="#d6f3ff" strokeWidth="3" fill="none" strokeLinecap="round" />
  </g>
}

// ---- マス ぜんたい -----------------------------------------------------

export type TileArtProps = {
  ground: Ground
  /** みずの かどから のぞく きしの じめん（みず いがいの マスは じぶんの じめん）。 */
  bank: Ground
  part: TilePart | null
  roadMask: number
  railMask: number
  waterMask: number
  checker: boolean
  /** みちに つながって いて、よるに あかりが つくか。 */
  lit: boolean
  wantsRoad: boolean
  /** おおきな たてものの なかで この マスが ひだりから・うえから なんばんめか。 */
  pieceCol?: number
  pieceRow?: number
  /** おおきく おいた ときの ばい（え を この ばいに ひろげる）。 */
  scale?: Scale
  /** おいた ときの はずむ うごき（0 なら うごかない）。 */
  pop: number
  dust: boolean
  /** ちずの なかでは true。え を SharedTileArt の <defs> から よびだす。 */
  shared?: boolean
}

// ---- おなじ え の つかいまわし --------------------------------------------------
// ちずの マスは おなじ たてもの・みち・せんろの え を なんども かく。え は 1かい だけ <defs> に おき、
// マスでは <use> で よびだす（DOM の かずと はじめに ひらく ときの しごとを へらす）。

function windowsOf(part: BuildingId, lit: boolean): ReactElement {
  const building = BUILDINGS[part]
  return <g>
    {building.nightDisplay && <g className={styles.lamp}>{building.nightDisplay}</g>}
    {building.windows?.map(([x, y, width, height]) => <rect key={`${x}-${y}`} className={styles.window} data-lit={lit} x={x} y={y} width={width} height={height} rx="1.5" />)}
    {building.bulbs?.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} className={styles.bulb} cx={cx} cy={cy} r={r} />)}
  </g>
}

function sharedArt(key: string): ReactElement | null {
  const [kind, a, b, c] = key.split('-')
  if (kind === 'road') return <Road mask={Number(a)} bridge={b === '1'} />
  if (kind === 'rail') return <Rail mask={Number(a)} bridge={b === '1'} overRoad={c === '1'} />
  const part = key.slice(kind.length + 1).replace(/-[01]$/, '') as BuildingId
  if (kind === 'body') return BUILDINGS[part]?.body ?? null
  if (kind === 'win' && BUILDINGS[part]) return windowsOf(part, key.endsWith('-1'))
  return null
}

/** ちずで つかう え を 1かい だけ かく みえない <svg>。keys は スペースで くぎった なまえ（かわった ときだけ かきなおす）。 */
export const SharedTileArt = memo(function SharedTileArt({ keys }: { keys: string }) {
  return <svg className={styles.defs} aria-hidden="true" focusable="false" width="0" height="0">
    <defs>{keys.split(' ').filter(Boolean).map((key) => <g key={key} id={artId(key)}>{sharedArt(key)}</g>)}</defs>
  </svg>
})

function Shared({ name, transform, inline }: { name: string; transform?: string; inline: ReactElement | null }) {
  return inline ?? <use href={`#${artId(name)}`} transform={transform} />
}

export function TileArt({ ground, bank, part, roadMask, railMask, waterMask, checker, lit, wantsRoad, pieceCol = 0, pieceRow = 0, scale = 1, pop, dust, shared = false }: TileArtProps) {
  const bridge = ground === 'water'
  const buildingId = isBuilding(part) ? part : null
  const building = buildingId ? BUILDINGS[buildingId] : undefined
  const hasRoad = part === 'road' || part === 'crossing'
  const [cols, rows] = part ? spanOf(part, scale) : [1, 1]
  const large = cols * rows > 1
  // おおきな たてものは え を ばいに ひろげ、この マスの ぶんだけ ずらして うつす。
  const moves = [pieceCol || pieceRow ? `translate(${-pieceCol * 100} ${-pieceRow * 100})` : '', scale > 1 ? `scale(${scale})` : ''].filter(Boolean)
  const shift = moves.length ? moves.join(' ') : undefined
  // shared の ときは <defs> の え を よびだし、そうで ない ときは その ばで かく。
  const here = (element: ReactElement) => (shared ? null : element)
  return <svg viewBox="0 0 100 100" className={styles.tile} aria-hidden="true" focusable="false">
    <GroundArt ground={ground} bank={bank} waterMask={waterMask} checker={checker} />
    <g key={pop} className={pop ? (large ? styles.popLarge : styles.pop) : undefined}>
      {hasRoad && <Shared name={roadKey(roadMask, bridge)} inline={here(<Road mask={roadMask} bridge={bridge} />)} />}
      {(part === 'rail' || part === 'crossing') && <Shared name={railKey(railMask, bridge, part === 'crossing')}
        inline={here(<Rail mask={railMask} bridge={bridge} overRoad={part === 'crossing'} />)} />}
      {buildingId && building && <Shared name={bodyKey(buildingId)} transform={shift} inline={here(<g transform={shift}>{building.body}</g>)} />}
    </g>
    <rect className={styles.shade} width="100" height="100" />
    {buildingId && building && (building.windows || building.bulbs || building.nightDisplay) && <Shared name={windowKey(buildingId, lit)} transform={shift}
      inline={here(<g transform={shift}>{windowsOf(buildingId, lit)}</g>)} />}
    {hasRoad && !bridge && <g className={styles.lamp}><circle cx="11" cy="11" r="9" fill="#ffe680" opacity="0.45" /><circle cx="11" cy="11" r="3.5" fill="#fff3b0" /></g>}
    {wantsRoad && <g className={styles.wants}>
      <circle cx="80" cy="20" r="15" fill="#ffffff" stroke="#f08c00" strokeWidth="3" />
      <rect x="69" y="15" width="22" height="10" rx="2" fill="#5d6470" />
      <path d="M71 20 L89 20" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 3" />
    </g>}
    {dust && <g key={`d${pop}`} className={styles.dust} fill="#e9e2d0">
      <circle cx="34" cy="60" r="14" />
      <circle cx="58" cy="52" r="18" />
      <circle cx="70" cy="70" r="12" />
    </g>}
  </svg>
}

// ---- どうぐの アイコン ---------------------------------------------------

function Bulldozer() {
  return <g>
    <rect x="18" y="64" width="62" height="20" rx="10" fill="#4a4a4a" {...LINE} />
    {[30, 49, 68].map((cx) => <circle key={cx} cx={cx} cy="74" r="5" fill="#9e9e9e" />)}
    <rect x="28" y="44" width="44" height="22" rx="3" fill="#ffc233" {...LINE} />
    <rect x="48" y="24" width="22" height="22" rx="3" fill="#ffc233" {...LINE} />
    <rect x="52" y="28" width="14" height="11" fill="#bfe6f7" />
    <path d="M28 56 L18 56" stroke="#46404f" strokeWidth="4" />
    <path d="M6 42 L18 46 L18 84 L6 86 Z" fill="#9e9e9e" {...LINE} />
  </g>
}

/** パレットや タブに だす ちいさな え。 */
export function ToolIcon({ tool }: { tool: ToolId }) {
  let art: ReactElement
  const [cols, rows] = sizeOf(tool)
  if (tool === 'erase') art = <Bulldozer />
  else if (tool === 'road') art = <g><rect width="100" height="100" rx="18" fill="#92ce66" /><Road mask={10} bridge={false} /></g>
  else if (tool === 'rail') art = <g><rect width="100" height="100" rx="18" fill="#92ce66" /><Rail mask={10} bridge={false} overRoad={false} /></g>
  else if (tool === 'water') art = <g><rect width="100" height="100" rx="18" fill="#5bbde8" /><path d="M18 34 q8 -6 16 0 M58 70 q8 -6 16 0 M36 54 q8 -6 16 0" stroke="#d6f3ff" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
  else if (tool === 'sand') art = <g><rect width="100" height="100" rx="18" fill="#f4dfa6" /><path d="M14 40 q12 -10 24 0 t24 0 t24 0 M14 66 q12 -10 24 0 t24 0 t24 0" stroke="#d9b96a" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
  else if (tool === 'grass') art = <g><rect width="100" height="100" rx="18" fill="#92ce66" /><path d="M17 53 L25 63 L29 48 M58 34 L65 43 L71 29 M59 75 L67 82 L72 68" fill="none" stroke="#589d48" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>
  else if (tool === 'snow') art = <g><rect width="100" height="100" rx="18" fill="#dcebf7" />{[0, 60, 120].map((angle) => <path key={angle} transform={`rotate(${angle} 50 50)`} d="M50 18 L50 82 M42 26 L50 34 L58 26 M42 74 L50 66 L58 74" stroke="#ffffff" strokeWidth="6" fill="none" strokeLinecap="round" />)}</g>
  else {
    const building = BUILDINGS[tool]
    art = <g>
      {building.body}
      {building.windows?.map(([x, y, width, height]) => <rect key={`${x}-${y}`} className={styles.window} x={x} y={y} width={width} height={height} rx="1.5" />)}
    </g>
  }
  return <svg viewBox={`0 0 ${cols * 100} ${rows * 100}`} className={styles.icon} aria-hidden="true" focusable="false">{art}</svg>
}

// ---- のりもの -----------------------------------------------------------

/** うえ（きた）むきの くるま・でんしゃ。しゅるいと いろが おなじ あいだは かきなおさない。 */
export const VehicleArt = memo(function VehicleArt({ kind, variant }: { kind: VehicleKind; variant: number }) {
  if (kind === 'train') {
    const color = TRAIN_COLORS[variant % TRAIN_COLORS.length]
    return <svg viewBox="0 0 40 60" className={styles.vehicle} aria-hidden="true" focusable="false">
      <rect x="8" y="2" width="24" height="56" rx="9" fill={color} {...LINE} strokeWidth={2} />
      <rect x="12" y="6" width="16" height="8" rx="3" fill="#cfeefe" />
      <rect x="11" y="20" width="18" height="30" rx="2" fill="#ffffff" opacity="0.85" />
      <circle className={styles.headlight} cx="20" cy="4" r="2.5" />
    </svg>
  }
  if (kind === 'plane' || kind === 'helicopter' || kind === 'boat' || kind === 'yacht') {
    return <svg viewBox="0 0 40 40" className={styles.vehicle} aria-hidden="true" focusable="false">
      {kind === 'plane' && <>
        <path d="M20 4l3 3v11l14 8v4l-14-3v5l5 4v2l-8-2-8 2v-2l5-4v-5L3 30v-4l14-8V7z" fill="#f4faff" {...LINE} />
        <path d="M17 20h6M17 24h6" stroke="#4dabf7" strokeWidth="2" />
      </>}
      {kind === 'helicopter' && <>
        <path d="M18 21v13l-5 3h14l-5-3V21" fill="#fab005" {...LINE} />
        <rect x="13" y="5" width="14" height="22" rx="6" fill="#fab005" {...LINE} />
        <path d="M16 12q4-6 8 0v4h-8z" fill="#bce9ff" />
        <path d="M5 19h30" stroke="#46404f" strokeWidth="2.5" strokeLinecap="round" />
      </>}
      {(kind === 'boat' || kind === 'yacht') && <>
        <path d="M12 31l-4 7M28 31l4 7" stroke="#e3faff" strokeWidth="2" strokeLinecap="round" />
        <path d="M20 3q10 8 11 18l-3 13H12L9 21q1-10 11-18z" fill={kind === 'boat' ? '#1971c2' : '#f08c00'} {...LINE} />
        {kind === 'boat'
          ? <path d="M13 21q1-7 7-10 6 3 7 10z" fill="#e7f5ff" />
          : <path d="M20 8l7 20H13z" fill="#fff7e6" {...LINE} strokeWidth="1.3" />}
      </>}
    </svg>
  }
  const color = SERVICE_COLORS.get(kind) ?? CAR_COLORS[variant % CAR_COLORS.length]
  return <svg viewBox="0 0 40 40" className={styles.vehicle} aria-hidden="true" focusable="false">
    <rect x="10" y="3" width="20" height="34" rx="7" fill={color} {...LINE} strokeWidth={2} />
    <rect x="13" y="10" width="14" height="7" rx="2" fill="#cfeefe" />
    {kind === 'car' && <rect x="13" y="27" width="14" height="5" rx="2" fill="#cfeefe" />}
    {kind === 'fire-engine' && <path d="M16 20v13m8-13v13m-8-10h8m-8 4h8m-8 4h8" stroke="#fff3bf" strokeWidth="1.8" />}
    {kind === 'police-car' && <path d="M11 20h18v7H11z" fill="#243653" />}
    {kind === 'ambulance' && <path d="M20 21v11m-5-5.5h10" stroke="#e03131" strokeWidth="3" />}
    {kind === 'mail-van' && <>
      <rect x="14" y="22" width="12" height="9" rx="1" fill="#fff7e6" />
      <path d="M14 23l6 4 6-4" fill="none" stroke="#d9480f" />
    </>}
    {kind === 'bus' && <path d="M13 20h3v13h-3zm11 0h3v13h-3z" fill="#cfeefe" />}
    {(kind === 'police-car' || kind === 'fire-engine' || kind === 'ambulance') && <rect x="15" y="17" width="10" height="3" rx="1" fill={kind === 'police-car' ? '#4dabf7' : '#ff6b6b'} />}
    <circle className={styles.headlight} cx="14" cy="5" r="2" />
    <circle className={styles.headlight} cx="26" cy="5" r="2" />
  </svg>
})

// ---- ちずの みほん ---------------------------------------------------------

type PreviewKey = CategoryId | Ground | 'rail' | 'crossing'

const PREVIEW_COLORS: Record<PreviewKey, string> = {
  grass: '#92ce66', water: '#5bbde8', sand: '#f0d9a0', snow: '#f4f8fc', rail: '#9a6b3c', crossing: '#f4f1ea',
  way: '#6b7280', home: '#ef5a4f', shop: '#f59f00', town: '#4d8be8', nature: '#2f9e44', fun: '#e05d8f',
}

function previewKey(tile: Town[number]): PreviewKey {
  const part = tile.part
  if (part === 'road') return 'way'
  if (part === 'rail' || part === 'crossing') return part
  if (isBuilding(part)) return findPart(part)?.category ?? 'home'
  return tile.ground
}

/** ちずを えらぶ カードの ちいさな みほん。いろごとに 1つの path に まとめて かく。 */
export const TownPreview = memo(function TownPreview({ town }: { town: Town }) {
  const paths = new Map<PreviewKey, string>()
  town.forEach((tile, index) => {
    const key = previewKey(tile)
    if (key === 'grass') return
    // 1マスの たてものは すこし ちいさく かいて、となりどうしの さかいめを みせる。
    const inset = isBuilding(tile.part) && tile.anchor === undefined ? 0.12 : 0
    const size = 1 - inset * 2
    paths.set(key, `${paths.get(key) ?? ''}M${colOf(index) + inset} ${rowOf(index) + inset}h${size}v${size}h-${size}z`)
  })
  const rows = town.length / COLS
  return <svg viewBox={`0 0 ${COLS} ${rows}`} className={styles.preview} aria-hidden="true" focusable="false">
    <rect width={COLS} height={rows} fill={PREVIEW_COLORS.grass} />
    {[...paths].map(([key, d]) => <path key={key} d={d} fill={PREVIEW_COLORS[key]} />)}
  </svg>
})
