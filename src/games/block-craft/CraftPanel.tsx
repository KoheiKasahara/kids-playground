import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { CRAFT_SLOTS, caneCost, shardCost, craftResult, craftSteps, INGREDIENTS, isCrafted, RECIPES, type CraftedMaterial } from './recipes'
import type { WoolColor } from './textiles'
import { isSherd, type Sherd } from './archaeology'
import { materialDef, type Material } from './world'
import styles from './BlockCraftPlay.module.css'

type Props = {
  /** もう つくった ブロック。 */
  crafted: readonly Material[]
  sherds?: readonly Sherd[]
  wool: readonly WoolColor[]
  /** steps は いっしょに つくる まだ つくっていない ざいりょう。 */
  onCraft: (result: CraftedMaterial, steps: readonly CraftedMaterial[]) => void
  shards: number
  canes: number
  kitchen: boolean
  wheat: number
  beets: number
  tableClear: boolean
  onCook: (dish: 'bread' | 'beetroot_soup') => void
  onClose: () => void
  /** ならべる・とりだす ときの おと。 */
  onSelect: () => void
}

/** ざいりょうを もっているか。make は まだ ないけれど いっしょに つくれる もの。 */
type Stock = 'have' | 'make' | 'missing'
const STOCK_MARK: Record<Stock, string> = { have: '✓', make: '🛠️', missing: '✕' }

function Swatch({ material, stock }: { material: Material; stock?: Stock }) {
  const def = materialDef(material)
  return <span className={styles.swatch} data-stock={stock} style={{ background: def.color }} aria-hidden="true">
    {def.emoji}{stock && <span className={styles.stockMark}>{STOCK_MARK[stock]}</span>}
  </span>
}

/** クラフトだい：ざいりょうを ならべると あたらしい ブロックが できる。レシピを タッチすると ならべて くれる。 */
export default function CraftPanel({ kitchen, crafted, sherds, wool, canes, shards, wheat, beets, tableClear, onCook, onCraft, onClose, onSelect }: Props) {
  const [slots, setSlots] = useState<Material[]>([])
  const [tab, setTab] = useState<'recipes' | 'ingredients'>('recipes')
  const statusId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const resultButton = useRef<HTMLButtonElement>(null)
  const recoverFocus = useRef(false)
  useEffect(() => { panel.current?.focus() }, [])
  useLayoutEffect(() => {
    const dialog = panel.current
    if (!dialog || !recoverFocus.current) return
    recoverFocus.current = false
    const active = dialog.ownerDocument.activeElement
    if (active && active !== dialog.ownerDocument.body &&
      (!dialog.contains(active) || !active.matches(':disabled'))) return
    // ざいりょうボタンが無効になったり、取り出した枠が消えたりしても、フォーカスを外へ逃がさない。
    const button = resultButton.current
    const nextFocus = button && !button.disabled ? button : dialog
    nextFocus.focus({ preventScroll: true })
  }, [slots])
  const result = craftResult(slots)
  const enoughStock = (made: Material) => crafted.includes(made) || (canes >= caneCost(made) && shards >= shardCost(made))
  const madeCount = RECIPES.filter(r => crafted.includes(r.result)).length
  const collected = (material: Material) => {
    const fiber = materialDef(material).wool
    if (fiber && !wool.includes(fiber)) return 'ひつじの けを とると つかえる'
    if (isSherd(material) && !sherds?.includes(material)) return 'はっくつすると つかえる'
    return null
  }
  const stepsFor = (ingredients: readonly Material[]) => craftSteps(ingredients, crafted, material => !collected(material))
  // まだ つくっていない ブロックも、その ばで つくれる ものは そのまま つかえる
  const needs = (material: Material) => collected(material) ??
    (isCrafted(material) && !crafted.includes(material) && !stepsFor([material]) ? 'クラフトだいで つくると つかえる' : null)
  const resultSteps = result && stepsFor(slots)
  /** かずの ある ざいりょうの のこり。ほかの ざいりょうは つかっても へらない。 */
  const countOf = (material: Material) => material === 'sugar_cane' ? canes : material === 'amethyst_shard' ? shards : Infinity
  const stockOf = (material: Material, ingredients: readonly Material[], index: number): Stock => {
    const used = ingredients.slice(0, index).filter(m => m === material).length
    if (used >= countOf(material) || needs(material)) return 'missing'
    return isCrafted(material) && !crafted.includes(material) ? 'make' : 'have'
  }
  /** たりない ざいりょうを どうすれば よいか。 */
  const missingHint = (ingredients: readonly Material[]) => {
    const missing = ingredients.find((m, i) => stockOf(m, ingredients, i) === 'missing')
    if (!missing) return ''
    const { label } = materialDef(missing), count = countOf(missing)
    if (count !== Infinity) return `${label} ${count}/${ingredients.filter(m => m === missing).length}`
    return collected(missing) ?? `さきに ${label}を つくろう`
  }
  const update = (next: Material[]) => {
    const dialog = panel.current
    recoverFocus.current = Boolean(dialog?.contains(dialog.ownerDocument.activeElement))
    setSlots(next)
    onSelect()
  }
  const dishes = <>
    <button disabled={wheat < 3 || !tableClear} onClick={() => onCook('bread')}>
      <span className={styles.recipeName}>🍞 パンを やく</span>
      <span className={styles.recipeStatus}>{tableClear ? `🌾 ${wheat}/3` : 'だいの うえを あけて'}</span>
    </button>
    {(kitchen || beets > 0) && <button disabled={beets < 3 || !tableClear} onClick={() => onCook('beetroot_soup')}>
      <span className={styles.recipeName}>🥣 ビートスープを つくる</span>
      <span className={styles.recipeStatus}>{tableClear ? `🫜 ${beets}/3` : 'だいの うえを あけて'}</span>
    </button>}
  </>
  if (kitchen) return <div className={`${styles.craftPanel} ${styles.kitchen}`} ref={panel} tabIndex={-1} role="dialog" aria-label="キッチン"
    onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <p className={styles.craftTitle}>🍳 キッチン</p>
    <div className={styles.recipes}>{dishes}</div>
    <div className={styles.craftActions}><button onClick={onClose}>とじる</button></div>
  </div>

  return <div className={styles.craftPanel} ref={panel} tabIndex={-1} role="dialog" aria-label="クラフトだい"
    onKeyDown={event => { if (event.key === 'Escape') onClose() }}>
    <div className={styles.craftBody}>
      <div className={styles.craftColumn}>
        <p className={styles.craftTitle}>{
          result === 'switch' ? '🔘 タッチか のって オン・オフ'
            : result === 'wire' ? '🔘 スイッチと でんきを つなごう'
              : result?.startsWith('bulb') ? '🔌 スイッチの となりに おこう'
                : '🛠️ ざいりょうを ならべて つくろう！'
        }</p>
        <div className={styles.craftTable}>
          {Array.from({ length: CRAFT_SLOTS }, (_, i) => {
            const material = slots[i]
            return material
              ? <button key={i} className={styles.slot} aria-label={`${materialDef(material).label}を とりだす`} onClick={() => update(slots.filter((_, j) => j !== i))}><Swatch material={material} /></button>
              : <span key={i} className={styles.slot} aria-hidden="true" />
          })}
          <span className={styles.arrow} aria-hidden="true">➡</span>
          <button ref={resultButton} className={styles.craftResult} disabled={!result || !resultSteps || !enoughStock(result)} onClick={() => result && resultSteps && onCraft(result, resultSteps)}
            aria-label={result ? `${materialDef(result).label}を つくる` : 'まだ できない'}>
            {result ? <><Swatch material={result} />{crafted.includes(result) ? 'つかう' : 'つくる！'}</> : <span className={styles.slotEmpty} aria-hidden="true">？</span>}
          </button>
        </div>
        <div className={styles.craftTabs} role="tablist" aria-label="みる もの">
          <button role="tab" aria-selected={tab === 'recipes'} onClick={() => { setTab('recipes'); onSelect() }}>📖 レシピ</button>
          <button role="tab" aria-selected={tab === 'ingredients'} onClick={() => { setTab('ingredients'); onSelect() }}>🧺 ざいりょう</button>
        </div>
      </div>
      {tab === 'ingredients' ? <div className={`${styles.craftColumn} ${styles.craftListColumn}`} role="tabpanel" aria-label="ざいりょうを えらぶ">
        <div className={styles.ingredients} role="group" aria-label="ざいりょう">
          {INGREDIENTS.map(material => {
            const locked = needs(material), { label } = materialDef(material), count = countOf(material)
            return <button key={material} disabled={!!locked || slots.length >= CRAFT_SLOTS} onClick={() => update([...slots, material])}
              data-missing={!!locked || count === 0}
              aria-label={locked ? `${label}（${locked}）` : `${label}を ならべる${count === Infinity ? '' : `（${count}こ）`}`}>
              <Swatch material={material} stock={stockOf(material, [material], 0)} />{label}{count !== Infinity && ` ×${count}`}
            </button>
          })}
        </div>
      </div> : <div className={`${styles.craftColumn} ${styles.craftListColumn}`} role="tabpanel" aria-label="レシピを えらぶ">
        <p className={styles.craftHint}>
          <span>✓ ある</span><span>🛠️ いっしょに つくる</span><span>✕ ない</span>
          {/* つくった かず。ぜんぶ つくると トロフィー */}
          <span className={styles.craftCount} aria-label={`つくった ブロック ${madeCount}こ（ぜんぶで ${RECIPES.length}こ）`}>
            {madeCount === RECIPES.length ? '🏆' : '✓'} {madeCount}/{RECIPES.length}
          </span>
        </p>
        <div className={styles.recipes} role="group" aria-label="レシピ">
          {dishes}
          {RECIPES.map(({ result: made, ingredients }) => {
            const done = crafted.includes(made)
            const ready = enoughStock(made) && !!stepsFor(ingredients)
            const status = `${statusId}-${made}`
            return <button key={made} disabled={!ready} data-state={!ready ? 'missing' : done ? 'done' : 'ready'} onClick={() => update([...ingredients])}
              aria-label={`${materialDef(made).label}の レシピ${done ? '（つくった）' : ''}`} aria-describedby={status}>
              <span className={styles.recipeName}><Swatch material={made} />{materialDef(made).label}</span>
              <span className={styles.recipeIngredients} aria-hidden="true">
                {/* もっている ブロックは ざいりょうが いらないので、しるしは つけない */}
                {ingredients.map((m, i) => <Fragment key={i}>{i > 0 && <span className={styles.sign}>+</span>}<Swatch material={m} stock={done && ready ? undefined : stockOf(m, ingredients, i)} /></Fragment>)}
              </span>
              <span className={styles.recipeStatus} id={status}>{!ready ? `✕ ${missingHint(ingredients)}` : done ? '✓ もってる' : '🛠️ つくれる'}</span>
            </button>
          })}
        </div>
      </div>}
    </div>
    <div className={styles.craftActions}>
      <button disabled={!slots.length} onClick={() => update([])}>けす</button>
      <button onClick={onClose}>とじる</button>
    </div>
  </div>
}
