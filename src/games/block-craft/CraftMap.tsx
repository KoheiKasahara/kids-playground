import { ANIMAL_ICONS, animalLabel, type Animal } from './animals'
import { useEffect, useRef, useState } from 'react'
import type { mapFlags } from './flagMap'
import { mapPixels } from './mapPixels'
import { portalGates, type Position, type World } from './world'
import styles from './BlockCraftPlay.module.css'

type Props = {
  world: World
  /** いま いる ばしょ（カーソルか あるいている ばしょ）。 */
  at: { x: number; z: number }
  animals?: readonly Animal[]
  flags?: ReturnType<typeof mapFlags>
  dock?: { x: number; z: number } | null
  amethyst?: { x: number; z: number } | null
  dig?: { x: number; z: number } | null
  conduit?: { x: number; z: number } | null
  cart?: { x: number; z: number }
  bed?: { x: number; z: number } | null
  /** あるいている ときに むいている ほうこう（ちずに むきの しるしを だす）。 */
  heading?: { x: number; z: number } | null
  /** みつけた たからの かず。かわると しるしを かきなおす。 */
  found: number
}

/** せかいの ちず。まだ みつけていない たからに ✖、ワープに 🌀、いま いる ばしょに ●（あるくときは むき）。 */
export default function CraftMap({ world, at, found, bed, cart, conduit, dig, flags, amethyst, dock, animals, heading }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [portals, setPortals] = useState<Position[]>(() => portalGates(world))
  useEffect(() => {
    const sync = () => {
      const context = canvas.current?.getContext('2d')
      if (context) context.putImageData(new ImageData(mapPixels(world), world.size, world.size), 0, 0)
      const next = portalGates(world)
      setPortals(prev => prev.length === next.length && prev.every((p, i) => p.x === next[i].x && p.y === next[i].y && p.z === next[i].z) ? prev : next)
    }
    sync()
    return world.subscribe(sync)
  }, [world])
  const place = (x: number, z: number) => ({ left: `${(x + 0.5) / world.size * 100}%`, top: `${(z + 0.5) / world.size * 100}%` })
  const angle = heading ? Math.round(Math.atan2(heading.x, -heading.z) * 180 / Math.PI) : null
  return <span className={styles.map} data-found={found}>
    <canvas ref={canvas} width={world.size} height={world.size} />
    {world.treasures.map(t => world.isFound(t) ? null
      : <i key={`${t.x},${t.z}`} className={styles.mapTreasure} style={place(t.x, t.z)} data-treasure="">✖</i>)}
    {portals.map(p => <i key={`p:${p.x},${p.z}`} className={styles.mapPortal} style={place(p.x, p.z)} data-portal="">🌀</i>)}
    {animals?.map(a => <i key={a.id} className={styles.mapBed} style={place(a.x, a.z)} aria-label={animalLabel(a)}>{ANIMAL_ICONS[a.kind]}</i>)}
    {flags?.map(flag => <i key={world.index(flag)} className={styles.mapFlag} style={{ ...place(flag.x, flag.z), color: flag.tint }} aria-label={flag.name ?? flag.label}>⚑</i>)}
    {dock && <i className={styles.mapBed} style={place(dock.x, dock.z)} aria-label="むらの つりば">🎣</i>}
    {amethyst && <i className={styles.mapBed} style={place(amethyst.x, amethyst.z)} aria-label="もよりの アメジスト">🔮</i>}
    {dig && <i className={styles.mapBed} style={place(dig.x, dig.z)} aria-label="もよりの はっくつばしょ">🏺</i>}
    {conduit && <i className={styles.mapBed} style={place(conduit.x, conduit.z)} aria-label="もよりの コンジット">🐚</i>}
    {cart && <i className={styles.mapBed} style={place(cart.x, cart.z)} aria-label="もよりの トロッコ">🛒</i>}
    {bed && <i className={styles.mapBed} style={place(bed.x, bed.z)} aria-label="ねた ベッド">🛏️</i>}
    <i
      className={angle === null ? styles.mapHere : `${styles.mapHere} ${styles.mapHeading}`}
      style={angle === null ? place(at.x, at.z) : { ...place(at.x, at.z), transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
      data-here=""
      data-heading={heading ? `${heading.x},${heading.z}` : undefined}
    />
  </span>
}
