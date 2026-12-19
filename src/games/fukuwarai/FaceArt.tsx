import type { ReactElement } from 'react'
import type { Face, FaceId, PartArtId } from './fukuwaraiGame'

/**
 * ふくわらいの え（SVG）。かおの りんかくと ぶひんを コードで かく（がぞうファイルなし）。
 * かおは viewBox 0〜100 の ましかくに、ぶひんは (0, 0) を まんなかに して かく。
 */

const INK = '#3b2414'

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const PART_ART: Record<PartArtId, () => ReactElement> = {
  'kuma-eye': () => (
    <>
      <circle r={4.4} fill="#2b1d14" />
      <circle cx={-1.4} cy={-1.5} r={1.4} fill="#fff" />
    </>
  ),
  'kuma-nose': () => (
    <>
      <path d="M-6 -2.6 Q0 -5.4 6 -2.6 Q5 3 0 4 Q-5 3 -6 -2.6 Z" fill={INK} />
      <ellipse cx={-2} cy={-2.4} rx={1.8} ry={1} fill="#fff" opacity={0.55} />
    </>
  ),
  'kuma-mouth': () => <path d="M0 -5 V-1.2 M-6.4 -2 Q-3.2 3.6 0 -1.2 Q3.2 3.6 6.4 -2" stroke={INK} strokeWidth={1.9} {...line} />,
  'usagi-eye': () => (
    <>
      <circle r={4} fill="#3a2030" />
      <circle cx={-1.3} cy={-1.4} r={1.3} fill="#fff" />
    </>
  ),
  'usagi-nose': () => <path d="M-3.8 -2.2 Q0 -3.8 3.8 -2.2 Q2.6 2 0 2.8 Q-2.6 2 -3.8 -2.2 Z" fill="#ff8fab" stroke="#d6577a" strokeWidth={0.6} />,
  'usagi-mouth': () => <path d="M0 -4.6 V-0.8 M-5.2 -1.4 Q-2.6 3.2 0 -0.8 Q2.6 3.2 5.2 -1.4" stroke="#a35a72" strokeWidth={1.6} {...line} />,
  'usagi-cheek': () => (
    <>
      <ellipse rx={5.8} ry={3.6} fill="#ffb3c6" opacity={0.9} />
      <path d="M-2.6 1 L-1.4 -1 M0 1 L1.2 -1 M2.6 1 L3.8 -1" stroke="#ff7aa2" strokeWidth={0.7} {...line} />
    </>
  ),
  'neko-eye': () => (
    <>
      <ellipse rx={4.2} ry={5.4} fill="#8fd16a" stroke="#2f5b1f" strokeWidth={0.8} />
      <ellipse rx={1.3} ry={4.4} fill="#1d1d1d" />
      <circle cx={-1.6} cy={-2.2} r={1.1} fill="#fff" />
    </>
  ),
  'neko-nose': () => <path d="M-3.8 -2.2 L3.8 -2.2 L0 2.6 Z" fill="#ff7f9d" stroke="#c2506c" strokeWidth={0.7} strokeLinejoin="round" />,
  'neko-mouth': () => <path d="M0 -6.4 V-1.2 M-5.6 -2.2 Q-2.8 3 0 -1.2 Q2.8 3 5.6 -2.2" stroke="#6b3a1f" strokeWidth={1.5} {...line} />,
  'neko-whisker-left': () => <path d="M8 -3 L-12 -7 M8 0 L-13 0 M8 3 L-12 7" stroke="#6b3a1f" strokeWidth={1.2} {...line} />,
  'neko-whisker-right': () => <path d="M-8 -3 L12 -7 M-8 0 L13 0 M-8 3 L12 7" stroke="#6b3a1f" strokeWidth={1.2} {...line} />,
  'otafuku-brow': () => <ellipse rx={4.6} ry={2.4} fill="#2b2b2b" />,
  'otafuku-eye': () => <path d="M-6 1.8 Q0 -4.2 6 1.8" stroke="#2b2b2b" strokeWidth={2.2} {...line} />,
  'otafuku-nose': () => <path d="M-1.6 -3.4 Q-3.6 1.6 -0.6 2.4 Q2.6 2.6 2.8 0.4" stroke="#c97b5a" strokeWidth={1.4} {...line} />,
  'otafuku-mouth': () => (
    <>
      <ellipse rx={4.2} ry={2.8} fill="#e03131" />
      <path d="M-3.6 0 H3.6" stroke="#a51111" strokeWidth={0.8} {...line} />
    </>
  ),
}

/** ぶひんを (0, 0) を まんなかに かく。 */
export function PartArt({ art }: { art: PartArtId }) {
  return PART_ART[art]()
}

/** ぶひんを かおの うえの (x, y) に、むき angle で かく。 */
export function PlacedPart({ art, x, y, angle, className }: { art: PartArtId; x: number; y: number; angle: number; className?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} data-part={art}>
      <g className={className}>
        <PartArt art={art} />
      </g>
    </g>
  )
}

const FACE_BASE: Record<FaceId, () => ReactElement> = {
  kuma: () => (
    <>
      {[23, 77].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={27} r={12} fill="#b7793f" stroke="#7a4a22" strokeWidth={1.6} />
          <circle cx={cx} cy={27} r={6.5} fill="#f2c69b" />
        </g>
      ))}
      <circle cx={50} cy={56} r={37} fill="#b7793f" stroke="#7a4a22" strokeWidth={1.6} />
      <ellipse cx={50} cy={67} rx={16} ry={12.5} fill="#f3d9b1" />
    </>
  ),
  usagi: () => (
    <>
      {[-1, 1].map((side) => (
        <g key={side} transform={`rotate(${side * 9} ${50 + side * 13} 26)`}>
          <ellipse cx={50 + side * 13} cy={24} rx={8.5} ry={21} fill="#fff" stroke="#e3a9bc" strokeWidth={1.6} />
          <ellipse cx={50 + side * 13} cy={26} rx={4.2} ry={15} fill="#ffc2d4" />
        </g>
      ))}
      <ellipse cx={50} cy={63} rx={35} ry={30} fill="#fff" stroke="#e3a9bc" strokeWidth={1.6} />
    </>
  ),
  neko: () => (
    <>
      {[-1, 1].map((side) => (
        <g key={side} transform={side === 1 ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d="M16 52 L20 14 L46 32 Z" fill="#f5b266" stroke="#b86b25" strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M23 23 L25 37 L38 32 Z" fill="#ffc9a8" />
        </g>
      ))}
      <ellipse cx={50} cy={59} rx={37} ry={31} fill="#f5b266" stroke="#b86b25" strokeWidth={1.6} />
      <path d="M50 30 V39 M42 31 L44.5 38.5 M58 31 L55.5 38.5" stroke="#d9893a" strokeWidth={2.6} {...line} />
      <ellipse cx={43.5} cy={72} rx={8.5} ry={6.5} fill="#fff4e6" />
      <ellipse cx={56.5} cy={72} rx={8.5} ry={6.5} fill="#fff4e6" />
    </>
  ),
  otafuku: () => (
    <>
      <ellipse cx={50} cy={59} rx={34} ry={36} fill="#fff6ec" stroke="#e0b48a" strokeWidth={1.6} />
      <circle cx={30} cy={70} r={7} fill="#ffc9c9" opacity={0.85} />
      <circle cx={70} cy={70} r={7} fill="#ffc9c9" opacity={0.85} />
      <path
        d="M14 62 C10 30 30 11 50 11 C70 11 90 30 86 62 C82 47 74 37 62 34.5 Q55 33.5 50 37.5 Q45 33.5 38 34.5 C26 37 18 47 14 62 Z"
        fill="#2b2b2b"
      />
    </>
  ),
}

/** かおの りんかく（ぶひんの ない かお）。 */
export function FaceBase({ id }: { id: FaceId }) {
  return FACE_BASE[id]()
}

/** ぶひんを ただしい ばしょに おいた かお（おてほん・えらぶ カード用）。 */
export function FacePicture({ face, className }: { face: Face; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <FaceBase id={face.id} />
      {face.parts.map((part, index) => (
        <PlacedPart key={index} art={part.art} x={part.x} y={part.y} angle={0} />
      ))}
    </svg>
  )
}

/** ひとつの ぶひんだけの え（てもと・すすみぐあい用）。 */
export function PartIcon({ art, className }: { art: PartArtId; className?: string }) {
  return (
    <svg className={className} viewBox="-15 -15 30 30" aria-hidden="true" focusable="false">
      <PartArt art={art} />
    </svg>
  )
}
