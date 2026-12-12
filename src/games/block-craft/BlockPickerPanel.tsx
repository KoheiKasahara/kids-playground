import { useEffect, useRef, useState } from 'react'
import { BLOCK_CATEGORIES, materialDef, PALETTE, type BlockCategoryId, type Material } from './world'
import styles from './BlockCraftPlay.module.css'
import type { QuickSet } from './quickSets'
import { BUILDING_BLOCKS, SHAPES, type Plan } from './building'

type TabId = 'all' | BlockCategoryId

type Props = {
  /** いま えらんでいる ブロック。 */
  selected: Material
  choice: (id: Material) => { label: string; lock?: string }
  onPick: (material: Material) => void
  onClose: () => void
  onSelect: () => void
  quick: readonly Material[]
  sets: readonly (QuickSet | null)[]
  onSaveSet: (slot: number) => boolean
  onLoadSet: (set: QuickSet) => void
  onBuild?: (plan: Plan) => void
}

function BuildingTools({ selected, choice, onBuild, onSelect }: Props) {
  const [shape, setShape] = useState<Plan['shape']>('floor')
  const [block, setBlock] = useState<Plan['block']>(BUILDING_BLOCKS.find(id => id === selected && !choice(id).lock) ?? 'brick')
  return <div className={styles.quickSets}>
    <p>かたちを えらぼう</p>
    <div className={styles.shapes}>
      {SHAPES.map(([id, label]) => <button key={id} aria-pressed={shape === id}
        onClick={() => { setShape(id); onSelect() }}>{label}</button>)}
    </div>
    <p>なにで つくる？</p>
    <div className={styles.pickerGrid}>
      {BUILDING_BLOCKS.map(id => {
        const item = materialDef(id)
        return <button key={id} disabled={!!choice(id).lock} aria-pressed={block === id}
          onClick={() => { setBlock(id); onSelect() }}>
          <span className={styles.swatch} style={{ background: item.color }} aria-hidden="true">{item.emoji}</span>
          {item.label}
        </button>
      })}
    </div>
    <button onClick={() => onBuild?.({ shape, block })}>📐 ふたつの かどを えらぶ</button>
  </div>
}

function QuickSets({ quick, sets, choice, onSaveSet, onLoadSet, onSelect }: Props) {
  const [confirm, setConfirm] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const preview = (items: readonly Material[]) => <div className={styles.setPreview}>
    {items.map(id => {
      const { color, emoji, label } = materialDef(id)
      const locked = choice(id).lock
      return <span key={id} role="img" aria-label={locked ?? label} style={{ background: locked ? '#e7e3d8' : color }}>
        {locked ? '🔒' : emoji}
      </span>
    })}
  </div>
  const save = (slot: number) => {
    onSelect()
    setConfirm(null)
    setMessage(onSaveSet(slot) ? `⭐ セット${slot}に しまったよ！` : 'ほぞん できなかったよ')
  }
  return <div className={styles.quickSets}>
    <p>いまの ならび</p>
    {preview(quick)}
    <p role="status">{message || 'すきな ならびを しまっておこう'}</p>
    {sets.map((set, i) => {
      const slot = i + 1
      return <div key={slot} role="group" aria-label={`セット${slot}`} className={styles.setCard}>
        {set && preview(set.items)}
        <div className={styles.setButtons}>
          <strong>{slot}</strong>
          {confirm === slot ? <>
            <button onClick={() => save(slot)}>うわがきする</button>
            <button onClick={() => { setConfirm(null); onSelect() }}>やめる</button>
          </> : <>
            <button onClick={() => {
              if (!set) return save(slot)
              setMessage('')
              setConfirm(slot)
              onSelect()
            }}>📥 しまう</button>
            <button disabled={!set} onClick={() => set && onLoadSet(set)}>📤 つかう</button>
          </>}
        </div>
      </div>
    })}
  </div>
}

/** カテゴリべつに ブロックを さがせる おおきな パネル。 */
export default function BlockPickerPanel(props: Props) {
  const { selected, choice, onPick, onClose, onSelect } = props
  const [page, setPage] = useState<'blocks' | 'sets' | 'build'>('blocks')
  const [tab, setTab] = useState<TabId>('all')
  const [hint, setHint] = useState<string | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { panel.current?.focus() }, [])

  const rawItems: readonly Material[] = tab === 'all'
    ? PALETTE.map(item => item.id)
    : BLOCK_CATEGORIES.find(c => c.id === tab)!.items
  // つかえる ブロックを さきに ならべ、「？」は うしろへ まとめる
  const items = [...rawItems].sort((a, b) => Number(!!choice(a).lock) - Number(!!choice(b).lock))

  return <div className={styles.pickerPanel} ref={panel} tabIndex={-1} role="dialog" aria-label="ブロックを えらぶ"
    onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    {page === 'sets' ? <QuickSets {...props} /> : page === 'build' ? <BuildingTools {...props} /> : <>
    <p className={styles.craftTitle}>📦 ブロックを えらぼう！</p>
    <div className={styles.pickerTabs} role="tablist" aria-label="ブロックの なかま">
      <button type="button" role="tab" aria-selected={tab === 'all'} onClick={() => { setTab('all'); setHint(null); onSelect() }}>
        <span aria-hidden="true">📦</span>ぜんぶ
      </button>
      {BLOCK_CATEGORIES.map(category => <button key={category.id} type="button" role="tab"
        aria-selected={tab === category.id} onClick={() => { setTab(category.id); setHint(null); onSelect() }}>
        <span aria-hidden="true">{category.emoji}</span>{category.label}
      </button>)}
    </div>
    {hint && <p className={styles.pickerNotice} role="status">{hint}</p>}
    <div className={styles.pickerGrid} role="tabpanel" aria-label={tab === 'all' ? 'ぜんぶの ブロック' : `${BLOCK_CATEGORIES.find(c => c.id === tab)!.label}の ブロック`}>
      {items.map(id => {
        const item = materialDef(id)
        const { label, lock } = choice(id)
        return <button key={id} type="button" aria-disabled={lock ? true : undefined} data-locked={lock ? true : undefined} aria-pressed={!lock && selected === id}
          aria-label={lock}
          onClick={() => {
            if (lock) { setHint(`🔒 ${lock}よ！`); onSelect(); return }
            onPick(id)
          }}>
          <span className={styles.swatch} style={{ background: lock ? '#e7e3d8' : item.color }} aria-hidden="true">{lock ? '❓' : item.emoji}</span>
          {lock ? '？' : label}
        </button>
      })}
    </div>
    </>}
    <div className={styles.pickerActions}>
      <button type="button" onClick={() => { setPage(page === 'sets' ? 'blocks' : 'sets'); onSelect() }}>
        {page === 'sets' ? '📦 いちらん' : '⭐ セット'}
      </button>
      {props.onBuild && <button type="button" onClick={() => { setPage(page === 'build' ? 'blocks' : 'build'); onSelect() }}>
        {page === 'build' ? '📦 いちらん' : '📐 けんちく'}
      </button>}
      <button type="button" onClick={onClose}>とじる</button>
    </div>
  </div>
}
