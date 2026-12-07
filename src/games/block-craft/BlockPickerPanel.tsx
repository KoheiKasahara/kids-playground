import { useEffect, useRef, useState } from 'react'
import { BLOCK_CATEGORIES, materialDef, PALETTE, type BlockCategoryId, type Material } from './world'
import styles from './BlockCraftPlay.module.css'

type TabId = 'all' | BlockCategoryId

type Props = {
  /** いま えらんでいる ブロック。 */
  selected: Material
  choice: (id: Material) => { label: string; lock?: string }
  onPick: (material: Material) => void
  onClose: () => void
  onSelect: () => void
}

/** カテゴリべつに ブロックを さがせる おおきな パネル。 */
export default function BlockPickerPanel({ selected, choice, onPick, onClose, onSelect }: Props) {
  const [tab, setTab] = useState<TabId>('all')
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { panel.current?.focus() }, [])

  const rawItems: readonly Material[] = tab === 'all'
    ? PALETTE.map(item => item.id)
    : BLOCK_CATEGORIES.find(c => c.id === tab)!.items
  // つかえる ブロックを さきに ならべ、「？」は うしろへ まとめる
  const items = [...rawItems].sort((a, b) => Number(!!choice(a).lock) - Number(!!choice(b).lock))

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
        const { label, lock } = choice(id)
        return <button key={id} type="button" disabled={!!lock} aria-pressed={selected === id}
          aria-label={lock}
          onClick={() => onPick(id)}>
          <span className={styles.swatch} style={{ background: lock ? '#e7e3d8' : item.color }} aria-hidden="true">{lock ? '❓' : item.emoji}</span>
          {lock ? '？' : label}
        </button>
      })}
    </div>
    <div className={styles.pickerActions}>
      <button type="button" onClick={onClose}>とじる</button>
    </div>
  </div>
}
