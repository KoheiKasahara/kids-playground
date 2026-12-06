import { useEffect, useRef, useState } from 'react'
import { isCrafted } from './recipes'
import { BLOCK_CATEGORIES, materialDef, PALETTE, type BlockCategoryId, type Material, type WoolColor } from './world'
import styles from './BlockCraftPlay.module.css'

type TabId = 'all' | BlockCategoryId

type Props = {
  /** いま えらんでいる ブロック。 */
  selected: Material
  wool: readonly WoolColor[]
  crafted: readonly Material[]
  onPick: (material: Material) => void
  onClose: () => void
  onSelect: () => void
}

/** カテゴリべつに ブロックを さがせる おおきな パネル。 */
export default function BlockPickerPanel({ selected, wool, crafted, onPick, onClose, onSelect }: Props) {
  const [tab, setTab] = useState<TabId>('all')
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { panel.current?.focus() }, [])

  const isSheepLocked = (id: Material) => {
    const def = materialDef(id)
    return def.wool !== undefined && !wool.includes(def.wool)
  }
  const isLocked = (id: Material) => isSheepLocked(id) || (isCrafted(id) && !crafted.includes(id))

  const rawItems: readonly Material[] = tab === 'all'
    ? PALETTE.map(item => item.id)
    : BLOCK_CATEGORIES.find(c => c.id === tab)!.items
  // つかえる ブロックを さきに ならべ、「？」は うしろへ まとめる
  const items = [...rawItems].sort((a, b) => Number(isLocked(a)) - Number(isLocked(b)))

  return <div className={styles.pickerPanel} ref={panel} tabIndex={-1} role="dialog" aria-label="ブロックを えらぶ"
    onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <p className={styles.craftTitle}>📦 ブロックを えらぼう！</p>
    <div className={styles.pickerTabs} role="tablist" aria-label="ブロックの なかま">
      <button type="button" role="tab" aria-selected={tab === 'all'} onClick={() => { setTab('all'); onSelect() }}>
        <span aria-hidden="true">📦</span>ぜんぶ
      </button>
      {BLOCK_CATEGORIES.map(category => <button key={category.id} type="button" role="tab"
        aria-selected={tab === category.id} onClick={() => { setTab(category.id); onSelect() }}>
        <span aria-hidden="true">{category.emoji}</span>{category.label}
      </button>)}
    </div>
    <div className={styles.pickerGrid} role="tabpanel" aria-label={tab === 'all' ? 'ぜんぶの ブロック' : `${BLOCK_CATEGORIES.find(c => c.id === tab)!.label}の ブロック`}>
      {items.map(id => {
        const item = materialDef(id)
        const sheep = isSheepLocked(id)
        const locked = isLocked(id)
        return <button key={id} type="button" disabled={locked} aria-pressed={selected === id}
          aria-label={sheep ? 'ひつじの けを とると つかえる' : locked ? 'クラフトだいで つくると つかえる' : undefined}
          onClick={() => onPick(id)}>
          <span className={styles.swatch} style={{ background: locked ? '#e7e3d8' : item.color }} aria-hidden="true">{locked ? '❓' : item.emoji}</span>
          {locked ? '？' : item.label}
        </button>
      })}
    </div>
    <div className={styles.pickerActions}>
      <button type="button" onClick={onClose}>とじる</button>
    </div>
  </div>
}
