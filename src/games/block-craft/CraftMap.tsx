import { ANIMAL_ICONS, animalLabel, type Animal } from './animals'
import { useEffect, useRef } from 'react'
import type { mapFlags } from './flagMap'
import { mapPixels } from './mapPixels'
import type { World } from './world'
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
  /** みつけた たからの かず。かわると しるしを かきなおす。 */
  found: number
}

/** せかいの ちず。まだ みつけていない たからに ✖、いま いる ばしょに ●。 */
export default function CraftMap({ world, at, found, bed, cart, conduit, dig, flags, amethyst, dock, animals }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    const draw = () => context.putImageData(new ImageData(mapPixels(world), world.size, world.size), 0, 0)
    draw()
    return world.subscribe(draw)
  }, [world])
  const place = (x: number, z: number) => ({ left: `${(x + 0.5) / world.size * 100}%`, top: `${(z + 0.5) / world.size * 100}%` })
  return <span className={styles.map} data-found={found}>
    <canvas ref={canvas} width={world.size} height={world.size} />
    {world.treasures.map(t => world.isFound(t) ? null
      : <i key={`${t.x},${t.z}`} className={styles.mapTreasure} style={place(t.x, t.z)} data-treasure="">✖</i>)}
    {animals?.map(a => <i key={a.id} className={styles.mapBed} style={place(a.x, a.z)} aria-label={animalLabel(a)}>{ANIMAL_ICONS[a.kind]}</i>)}
    {flags?.map(flag => <i key={world.index(flag)} className={styles.mapFlag} style={{ ...place(flag.x, flag.z), color: flag.tint }} aria-label={flag.name ?? flag.label}>⚑</i>)}
    {dock && <i className={styles.mapBed} style={place(dock.x, dock.z)} aria-label="むらの つりば">🎣</i>}
    {amethyst && <i className={styles.mapBed} style={place(amethyst.x, amethyst.z)} aria-label="もよりの アメジスト">🔮</i>}
    {dig && <i className={styles.mapBed} style={place(dig.x, dig.z)} aria-label="もよりの はっくつばしょ">🏺</i>}
    {conduit && <i className={styles.mapBed} style={place(conduit.x, conduit.z)} aria-label="もよりの コンジット">🐚</i>}
    {cart && <i className={styles.mapBed} style={place(cart.x, cart.z)} aria-label="もよりの トロッコ">🛒</i>}
    {bed && <i className={styles.mapBed} style={place(bed.x, bed.z)} aria-label="ねた ベッド">🛏️</i>}
    <i className={styles.mapHere} style={place(at.x, at.z)} data-here="" />
  </span>
}
