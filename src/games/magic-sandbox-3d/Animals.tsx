import type { Animal } from './garden'
import { height, rotate, size, stepMs, type Tile } from './world'

export function Snooze() {
  return <text x="9" y="-25" fill="white" stroke="#354285" strokeWidth="3" paintOrder="stroke"
    fontWeight="bold" fontSize="17">Zz</text>
}

function Shell() {
  return <g stroke="#863c46" strokeWidth="2">
    <path fill="#ffbb79" d="M-16 1Q-25 -16 -9 -22Q10 -27 11 -5L7 1Z"/>
    <path fill="none" d="M-14 -6C-18 -19 2 -23 2 -11S-12 -6 -7 -12"/>
  </g>
}

function Creature({ a, tick }: { a: Animal, tick: number }) {
  const turtle = a.kind === 'turtle'
  const hermit = a.kind === 'hermit'
  const stride = a.sleep || a.eating ? 0 : Math.sin(tick * 1.3) * 3
  const nod = a.eating ? Math.sin(tick * 2)*4 : a.wave ? -5 : 0
  if (a.burrow) return <path fill="#f9ca73" stroke="#ae6c34" strokeWidth="2" d="M-20 2Q0 -19 20 2Q0 9 -20 2"/>
  if (hermit && (a.wave || a.sleep)) return <Shell/>
  return <>
    {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`}>
      <path stroke={turtle ? '#458740' : '#bd3528'} fill="none" strokeLinecap="round" strokeWidth="4"
        d={`M5 -4L12 ${2 + stride*side}M10 -6L18 ${1 - stride*side}`}/>
      {!turtle && <g transform={`translate(18 ${-10 + (a.wave ? stride*2-4 : 0)})`}>
        <path fill="#ff6547" stroke="#ad3625" strokeWidth="2" d="M-4 5Q-12 -2 -5 -10L0 -4L5 -10Q12 2 3 5Z"/>
      </g>}
    </g>)}
    {turtle ? <g stroke="#22694b" strokeWidth="2">
      <ellipse cy="-8" rx="16" ry="11" fill="#75c253"/>
      <path fill="#329151" d="M-8 -9L-4 -16H4L8 -9L4 -3H-4Z"/>
    </g> : <ellipse cy="-7" rx="15" ry="10" fill="#ff6040" stroke="#b53328" strokeWidth="2"/>}
    {hermit && <Shell/>}
    <g transform={`translate(${turtle ? 16 : hermit ? 7 : 0} ${nod - (turtle ? 7 : 10)})`}>
      {turtle && <circle r="9" fill="#a9df62" stroke="#22694b" strokeWidth="2"/>}
      {[-1,1].map(side => <g key={side} transform={`translate(${side*(turtle ? 4 : 6)} ${turtle ? -2 : -4})`}>
        {!a.sleep && <circle r={turtle ? 3 : 5} fill="white"/>}
        <ellipse rx="2.2" ry={a.sleep ? 0.8 : 2.8} fill="#34233c"/>
      </g>)}
      <path d="M-4 2Q0 7 4 2" fill="none" stroke="#571d25" strokeWidth="2"/>
    </g>
  </>
}

export function Animals({ animals, world, tick, turns, tap }: {
  animals: Animal[], world: Tile[], tick: number, turns: number, tap: (a: Animal) => void
}) {
  return animals.map(a => {
    const i = rotate(a.cell, 4 - turns)
    const x = i % size, z = Math.floor(i / size)
    const y = (x + z - height(world[a.cell])) * 10
    return <g key={a.kind + turns} data-animal={a.kind} style={{
      transform: `translate(${(x-z)*16}px, ${y}px)`,
      transition: `transform ${stepMs*(a.kind === 'turtle' ? 6 : 3)}ms linear`,
    }} onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return
      e.stopPropagation()
      tap(a)
    }}>
      <circle cy="-9" r="22" fill="transparent"/>
      <ellipse rx="18" ry="6" fill="#603820" opacity=".28"/>
      <g transform={`scale(${1+a.growth*0.14})`}>
        <Creature a={a} tick={tick}/>
        {!!a.sleep && <Snooze/>}
      </g>
    </g>
  })
}

export function Crow({ frame }: { frame: number }) {
  const wing = Math.sin(frame*1.4)
  return <g pointerEvents="none" data-crow="" style={{
    transform: `translate(${frame*14-286}px, ${-65+wing*4}px)`, transition: `transform ${stepMs}ms linear`,
  }} fill="#252440" stroke="#878cbb" strokeWidth="1.5">
    <path d="M-6 2L-24 4L-20 -4L-6 -5Z"/>
    <ellipse rx="16" ry="8"/>
    <circle cx="13" cy="-7" r="8"/>
    <circle cx="15" cy="-9" r="2" fill="white"/>
    <path fill="#ffb637" d="M20 -9L30 -4H20Z"/>
    <path transform={`scale(1 ${wing})`} d="M-8 1Q-19 -10 -21 -24Q-2 -20 6 0"/>
  </g>
}
