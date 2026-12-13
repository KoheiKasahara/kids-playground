import { useEffect, useRef } from 'react'
import { materialDef, SMELTING_RECIPES, type Material } from './world'
import { isVegetable, type Basket } from './vegetables'
import { isFish, type FishJournal } from './fishing'
import styles from './BlockCraftPlay.module.css'

export default function FurnacePanel({ onLoad, onClose, journal, basket }: { basket?: Basket; journal?: FishJournal; onLoad: (input: Material) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => { element.close() }
  }, [])
  return <dialog className={styles.furnacePanel} ref={dialog} aria-labelledby="furnace-title" onCancel={onClose}>
    <h2 id="furnace-title">♨️ やく ざいりょうを えらぼう</h2>
    {SMELTING_RECIPES.map(([input, output]) => {
      if (isVegetable(input) && !basket?.[input]) return null
      if (isFish(input) && !journal?.[input]) return null
      const from = materialDef(input), to = materialDef(output)
      return <button key={input} onClick={() => onLoad(input)}>
        <span>{from.emoji} {from.label}</span><span aria-hidden="true">→</span><span>{to.emoji} {to.label}</span>
      </button>
    })}
    <button onClick={onClose}>とじる</button>
  </dialog>
}
