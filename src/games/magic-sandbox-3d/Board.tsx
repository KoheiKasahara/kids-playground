import { memo, useEffect, useRef, useState } from 'react'
import { Animals, Crow, Snooze } from './Animals'
import type { Garden, Animal } from './garden'
import type { Butterfly } from './butterfly'
import { height, rotate, size, stepMs, type Tile } from './world'
import { observeGameActivity } from '../../utils/gameActivity'
import { useGameInterval } from '../../utils/useGameInterval'
import styles from './Play.module.css'

const depth = (i: number) => i % size + Math.floor(i / size)
const order = Array.from({ length: size ** 2 }, (_, i) => i).sort((a, b) => depth(a) - depth(b))

const Column = memo(function Column({ tile, position, index }: { tile: Tile, position: number, index: number }) {
  const x = (position % size - Math.floor(position / size)) * 16
  const y = depth(position) * 10
  const top = -height(tile) * 10
  const sand = ['#ffe197', '#ffdf8c', '#ffda83', '#ffe59e'][index * 7 % 4]
  const color = tile.water ? '#55d9ed' : tile.stone ? '#bdcada' : tile.moisture ? '#c58a47' : sand
  function sides(start: number, length: number, left: string, right: string) {
    return <g transform={`translate(0 ${start})`}>
      <path fill={left} d={`M-16 0l16 10v${length}l-16 -10Z`} />
      <path fill={right} d={`M16 0l-16 10v${length}l16 -10Z`} />
    </g>
  }
  return <g transform={`translate(${x} ${y})`} data-cell={index}>
    {sides(12, 17, '#ad6747', '#804740')}
    {sides(-tile.sand * 10, tile.sand * 10 + 12, '#efa953', '#cf8042')}
    {!!tile.stone && sides(top + tile.water * 10, tile.stone * 10, '#8593aa', '#606985')}
    {!!tile.water && sides(top, tile.water * 10, '#26bada', '#238cc6')}
    <g transform={`translate(0 ${top})`}>
      <path fill={color} stroke={tile.stone && !tile.water ? '#eef4fa' : color} d="M0 -10L16 0 0 10 -16 0Z" />
      {tile.water ? <path stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".7" d="M-7 0q3 3 6 0t6 0"/> :
        <circle cx={index % 9 - 4} cy={index % 5 - 2} r="1.4" fill="#72431c" opacity=".24"/>}
      {tile.plant && !tile.water && <g>
        <ellipse rx="9" ry="4" fill="#72431c" opacity=".22"/>
        {tile.growth > 2 && <path fill="#329458" d="M0 0Q-13 -1 -11 -10Q-3 -11 0 -4Q5 -13 12 -9Q11 0 0 0"/>}
        {tile.plant === 'flower' && tile.tulip && <>
          <path stroke="#308451" strokeWidth="3" d="M0 0V-18"/>
          <path fill="#ee184b" d="M-10 -28L-5 -22L0 -30L5 -22L10 -28Q12 -11 0 -12Q-12 -11 -10 -28"/>
        </>}
        {tile.plant === 'flower' && !tile.tulip && <>
          <path stroke="#308451" strokeWidth="3" d="M0 0V-18"/>
          <g transform="translate(0 -19)" fill={['#ff5986','#fff','#ff8148'][index % 3]}>
            {[0,72,144,216,288].map(a => <circle key={a} transform={`rotate(${a})`} cy="-7" r="5.5"/>)}
            <circle r="5" fill="#ffbc22"/>
          </g>
        </>}
      </g>}
    </g>
  </g>
})

function Visitor({ bug, turns, scare }: { bug: Butterfly, turns: number, scare?: () => void }) {
  let { x, z } = bug
  for (let n = 0; n < turns; n++) [x, z] = [z, size - 1 - x]
  const y = Math.max(-94, (x + z - bug.altitude) * 10)
  return <g data-butterfly="" style={{
    transform: `translate(${(x-z)*16}px, ${y}px)`,
    transition: `transform ${stepMs}ms linear`, cursor: 'pointer',
  }} onPointerDown={e => {
    if (!e.isPrimary || e.button !== 0) return
    e.stopPropagation()
    scare?.()
  }}>
    <circle r="21" fill="transparent"/>
    {bug.perch > 0 && Array.from({ length: 8 }, (_, i) =>
      <circle key={i} transform={`rotate(${45*i})`} cy={-12 - (12-bug.perch)*2}
        r="3" fill="#ffe261" stroke="#e89526" opacity={bug.perch/12} pointerEvents="none"/>)}
    {bug.sleep > 0 && <Snooze/>}
    <g className={bug.sleep ? undefined : styles.wings}>
      {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`}>
        <path fill="#aa80ff" stroke="#4b3174" strokeWidth="2"
          d="M0 1C9 -21 29 -18 16 0C26 12 8 19 0 4Z"/>
        <path fill="#71edff" d="M4 0Q16 -16 16 -6Q15 0 4 0"/>
        <circle cx="11" cy="6" r="3" fill="#ffeb9d"/>
      </g>)}
    </g>
    <path d="M-6 -12Q0 -9 0 -3Q0 -9 6 -12" stroke="#412357" fill="none" strokeWidth="2"/>
    <ellipse rx="3" ry="9" fill="#412357"/>
  </g>
}

export default function Board({ world, turns, draw, pouring, watering, model, garden, tap, scare }: {
  garden?: Garden, tap?: (a: Animal) => void, scare?: () => void
  world: Tile[], turns: number, model?: boolean, pouring?: boolean, watering?: boolean, draw?: (i: number) => void
}) {
  const bug = garden?.bug
  const [cursor, point] = useState(112)
  const [keyboard, showCursor] = useState(false)
  const stroke = useRef<{ id: number, last: number } | null>(null)
  const grains = useRef<SVGGElement>(null)
  const [held, hold] = useState(false)
  function stop() {
    stroke.current = null
    hold(false)
  }
  useEffect(() => observeGameActivity(active => { if (!active) stop() }), [])
  function pour(i: number) {
    draw?.(i)
    const group = grains.current
    if (!group || !pouring || world[i].stone || height(world[i]) >= 8) return
    const position = rotate(i, 4 - turns)
    const x = (position % size - Math.floor(position / size)) * 16
    const y = depth(position) * 10 - height(world[i]) * 10
    // The stream narrows in free fall, then fans out along the sand surface.
    for (let k = 0; k < 18; k++) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      dot.setAttribute('r', String(1.25 + Math.random() * 1.7))
      dot.setAttribute('fill', ['#ad6324', '#ffaf20', '#fff4a2', '#e59529'][k % 4])
      group.append(dot)
      const dx = Math.random() * 12 - 6
      const dz = Math.random() * 10 - 5
      const path = (a: number, b: number) => 'translate(' + (x+a) + 'px,' + (y+b) + 'px)'
      const motion = dot.animate([
        { transform: path(dx, -85), opacity: 0 },
        { transform: path(dx, -76), opacity: 1, offset: 0.18, easing: 'ease-in' },
        { transform: path(dx, dz), offset: 0.65 },
        { transform: path(dx*2, dz-5), offset: 0.77 },
        { transform: path(dx*4, dz*2+5), opacity: 0 },
      ], { duration: 900 + Math.random()*250, delay: -Math.random()*270 })
      motion.onfinish = () => dot.remove()
    }
  }
  useGameInterval(() => {
    if (stroke.current) pour(stroke.current.last)
  }, held && pouring ? 165 : held && watering ? 450 : null)
  return <svg className={styles.board} viewBox="-253 -116 506 452" aria-label="すなば" role="img"
    tabIndex={draw ? 0 : undefined} onBlur={() => showCursor(false)}
    onKeyDown={e => {
      if (!draw) return
      const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size, ArrowDown: size }
      const delta = offsets[e.key]
      if (delta) {
        const next = cursor + delta
        if (next >= 0 && next < world.length && Math.abs(next%size - cursor%size) <= 1) point(next)
      } else if (e.key === ' ' || e.key === 'Enter') {
        const i = rotate(cursor, turns)
        const animal = garden?.animals.find(a => a.cell === i)
        if (bug && Math.round(bug.z)*size + Math.round(bug.x) === i) scare?.()
        else if (animal) tap?.(animal)
        else pour(i)
      } else return
      e.preventDefault()
      showCursor(true)
    }}
    onPointerDown={e => {
      showCursor(false)
      if (!draw || !e.isPrimary || e.button !== 0) return
      const cell = (e.target as Element).closest('[data-cell]')
      if (!cell) return
      e.currentTarget.setPointerCapture(e.pointerId)
      const last = Number(cell.getAttribute('data-cell'))
      stroke.current = { id: e.pointerId, last }
      hold(true)
      pour(last)
    }}
    onPointerMove={e => {
      const current = stroke.current
      if (!current || current.id !== e.pointerId || !e.buttons) return
      const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-cell]')
      if (!cell || !e.currentTarget.contains(cell)) {
        hold(false)
        return
      }
      hold(true)
      const i = Number(cell.getAttribute('data-cell'))
      if (i !== current.last) {
        const x = current.last % size, z = Math.floor(current.last / size)
        const dx = i % size - x, dz = Math.floor(i / size) - z
        const steps = Math.max(Math.abs(dx), Math.abs(dz))
        for (let k = 1; k <= steps; k++) {
          pour(Math.round(x + dx*k/steps) + size * Math.round(z + dz*k/steps))
        }
        current.last = i
      }
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
    <g opacity={model ? 0 : 1}>{order.map(position => {
      const i = rotate(position, turns)
      return <Column key={position} position={position} index={i} tile={world[i]} />
    })}</g>
    {keyboard && <ellipse pointerEvents="none" rx="16" ry="10" fill="none" stroke="#8b2ee3" strokeWidth="4"
      cx={(cursor % size - Math.floor(cursor / size))*16} cy={(depth(cursor) - height(world[rotate(cursor, turns)]))*10}/>}
    {garden && tap && <Animals animals={garden.animals} world={world} turns={turns} tick={garden.tick} tap={tap}/>}
    {bug && <Visitor key={turns} bug={bug} turns={turns} scare={scare}/>}
    {!!garden?.crow && <Crow frame={garden.crow}/>}
    <g ref={grains} pointerEvents="none"/>
  </svg>
}
