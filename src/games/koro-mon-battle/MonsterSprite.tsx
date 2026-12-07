import { useEffect, useRef } from 'react'
import type { MonsterId, Orientation } from './data'
import { drawMonster, spriteSize } from './pixel'
import type { Pose } from './sprites'

type Props = {
  id: MonsterId
  evolved?: boolean
  orientation?: Orientation
  pose?: Pose
  flip?: boolean
  className?: string
}

/** モンスターを 1体 かく。名前は まわりの 文字で しめすので、絵は よみあげない。 */
export function MonsterSprite({ id, evolved = false, orientation = 'tachi', pose, flip, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) drawMonster(ref.current, id, evolved, orientation, { pose, flip })
  }, [id, evolved, orientation, pose, flip])
  const size = spriteSize(evolved)
  return <canvas ref={ref} width={size} height={size} className={className} data-evolved={evolved ? 'true' : undefined} aria-hidden="true" />
}
