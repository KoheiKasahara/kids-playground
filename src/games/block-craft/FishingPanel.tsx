import { useEffect, useRef, useState } from 'react'
import { CATCHES, type FishJournal } from './fishing'
import { materialDef } from './world'
import { playCraftSound } from './sounds'
import styles from './BlockCraftPlay.module.css'

export const BITE_WINDOW_MS = 6000
type Stage = 'waiting' | 'bite' | 'early' | 'escaped'
const messages: Record<Stage, string> = {
  waiting: 'うきが しずむのを まとう…', bite: 'しずんだ！ いま ひきあげよう！',
  early: 'まだ さかなが いなかったよ', escaped: 'さかなが にげたよ',
}

export default function FishingPanel({ journal, onLand, onClose }: {
  journal?: FishJournal; onLand: () => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [stage, setStage] = useState<Stage>('waiting')
  const landed = useRef(false)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    if (stage === 'waiting') {
      const timer = setTimeout(() => { setStage('bite'); playCraftSound('bell') }, 1200 + Math.random() * 1000)
      return () => clearTimeout(timer)
    }
    if (stage === 'bite') {
      const timer = setTimeout(() => setStage('escaped'), BITE_WINDOW_MS)
      return () => clearTimeout(timer)
    }
  }, [stage])
  const reel = () => {
    if (stage === 'bite') {
      if (!landed.current) { landed.current = true; onLand() }
    } else if (stage === 'waiting') setStage('early')
    else setStage('waiting')
  }
  return <dialog ref={dialog} className={styles.fishingPanel} aria-labelledby="fishing-title" onCancel={onClose}>
    <h2 id="fishing-title">🎣 さかなつり</h2>
    <div className={styles.fishingWater} data-stage={stage} aria-hidden="true"><i /></div>
    <p role="status">{messages[stage]}</p>
    <div className={styles.fishingActions}>
      <button onClick={reel}>{stage === 'waiting' || stage === 'bite' ? 'ひきあげる' : 'もういちど なげる'}</button>
      <button onClick={onClose}>やめる</button>
    </div>
    <ul aria-label="つった さかな">{CATCHES.map(fish =>
      <li key={fish}>{materialDef(fish).label} {journal?.[fish] ?? 0}ひき</li>)}</ul>
  </dialog>
}
