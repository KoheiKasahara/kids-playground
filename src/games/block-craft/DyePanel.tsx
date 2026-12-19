import { useEffect, useRef } from 'react'
import { FLEECE, type WoolColor } from './textiles'
import { materialDef } from './world'
import styles from './BlockCraftPlay.module.css'

export default function DyePanel({ color, onDye, onClose }: { color?: WoolColor; onDye: (dye: typeof FLEECE[number]) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className={styles.dyePanel} aria-labelledby="dye-title" onCancel={onClose}>
    <h2 id="dye-title">🐑 ひつじを どの いろに そめる？</h2>
    <div>{FLEECE.map(dye => <button key={dye.id} aria-label={`${materialDef(dye.dye).label}で ${dye.label}に そめる`} aria-pressed={color === dye.id} onClick={() => onDye(dye)}>
      <i aria-hidden="true" style={{ backgroundColor: dye.tint }} />
      <span>{dye.label}<small>{materialDef(dye.dye).label}</small></span>
    </button>)}</div>
    <button onClick={onClose}>とじる</button>
  </dialog>
}
