import { blocked } from './race'

const lanes = Array.from({ length: 8 }, (_, i) => i)
const rotate = (i: number) => 'rotate(' + i * 45 + ')'

export function Tunnel({ lane, gates, progress }: { lane: number; gates: number[]; progress: number }) {
  return (
    <svg viewBox="-205 -205 410 410" aria-label="軌道トンネル">
      <defs>
        <radialGradient id="corona">
          <stop offset=".29" stopColor="#fff" />
          <stop offset=".33" stopColor="#ffbc65" />
          <stop offset=".46" stopColor="#dc467a" stopOpacity=".6" />
          <stop offset="1" stopColor="#6423ba" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wall" x2="0" y2="1">
          <stop stopColor="#ff296b" stopOpacity=".15" />
          <stop offset="1" stopColor="#ff4868" />
        </linearGradient>
      </defs>
      <circle r="98" fill="url(#corona)" />
      <circle r="29" fill="#08071c" />
      {lanes.map((i) => (
        <g key={i} transform={rotate(i)}>
          <path d="M14 34 L90 217" stroke="#6e69cc" opacity=".55" />
          <path d="M0 164v10 M-32 162l-1 5 M32 162l1 5" stroke="#8abaff" strokeWidth="2" />
        </g>
      ))}
      {Array.from({ length: 80 }, (_, i) => {
        const depth = ((i * 0.618 + progress) % 1) ** 3
        return (
          <path
            key={i}
            transform={rotate(i * 7.137)}
            stroke="#c4dfff"
            opacity={1 - depth}
            d={'M0 ' + (36 + 220 * depth) + 'v' + (1 + depth * 16)}
          />
        )
      })}
      {lanes.map((i) => (
        <circle key={i} r={36 + 160 * ((i + progress) / 8) ** 3} fill="none" stroke="#544fb4" opacity=".45" />
      ))}
      <circle r="168" fill="none" stroke="#99faff" strokeDasharray="2 4" />
      {gates
        .map((gem, j) => {
          const scale = 1 / (1 + 1.35 * (j + 1 - progress))
          return (
            <g key={j} transform={'scale(' + scale + ')'} opacity={j ? 0.38 : 1}>
              {lanes.map((i) => (
                <g key={i} transform={rotate(i)}>
                  {blocked(i, gem) ? (
                    <>
                      <path
                        d="M-50 126 A136 136 0 0 0 50 126 L64 162 A174 174 0 0 1 -64 162Z"
                        fill="url(#wall)"
                        stroke="#ff6388"
                        strokeWidth="3"
                      />
                      <path d="M-9 145l18 18m0-18l-18 18" stroke="white" strokeWidth="4" />
                    </>
                  ) : i === gem ? (
                    <path
                      d="M0 129L17 152L0 175L-17 152Z M0 141L-7 152L0 163L7 152Z"
                      fill="#ffca36"
                      stroke="#fff6ae"
                      strokeWidth="3"
                      fillRule="evenodd"
                    />
                  ) : (
                    <path d="M-24 157Q0 164 24 157" fill="none" stroke="#57fce8" strokeWidth="4" />
                  )}
                </g>
              ))}
            </g>
          )
        })
        .reverse()}
      <g transform={rotate(lane)}>
        <path d="M-6 175L0 205L6 175" fill="#00eaff" />
        <path d="M0 142L22 182L0 174L-22 182Z" stroke="#081534" strokeWidth="3" fill="#66ffff" />
        <path d="M0 145L0 170L-16 177Z" fill="white" />
      </g>
    </svg>
  )
}
