import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  wheat: number
  beets: number
  tableClear: boolean
  onCook: (dish: 'bread' | 'beetroot_soup') => void
  onClose: () => void
  /** ならべる・とりだす ときの おと。 */
  onSelect: () => void
}

function Swatch({ material, locked = false }: { material: Material; locked?: boolean }) {
  const def = materialDef(material)
  return <span className={styles.swatch} style={{ background: locked ? '#e7e3d8' : def.color }} aria-hidden="true">{locked ? '❓' : def.emoji}</span>
}

/** クラフトだい：ざいりょうを ならべると あたらしい ブロックが できる。レシピを タッチすると ならべて くれる。 */
export default function CraftPanel({ crafted, sherds, wool, canes, shards, wheat, beets, tableClear, onCook, onCraft, onClose, onSelect }: Props) {
  const [slots, setSlots] = useState<Material[]>([])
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
  const update = (next: Material[]) => {
    const dialog = panel.current
    recoverFocus.current = Boolean(dialog?.contains(dialog.ownerDocument.activeElement))
    setSlots(next)
    onSelect()
  }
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
        <div className={styles.ingredients} role="group" aria-label="ざいりょう">
          {INGREDIENTS.map(material => {
            const locked = needs(material)
            return <button key={material} disabled={!!locked || slots.length >= CRAFT_SLOTS} onClick={() => update([...slots, material])}
              aria-label={locked ?? `${materialDef(material).label}を ならべる`}>
              <Swatch material={material} locked={!!locked} />{locked ? '？' : material === 'sugar_cane' ? `サトウキビ ×${canes}` : material === 'amethyst_shard' ? `かけら ×${shards}` : materialDef(material).label}
            </button>
          })}
        </div>
      </div>
      <div className={`${styles.craftColumn} ${styles.craftRecipeColumn}`}>
        <p className={styles.craftHint}>
          📖 レシピ（タッチで ならべるよ）
          {/* つくった かず。ぜんぶ つくると トロフィー */}
          <span className={styles.craftCount} aria-label={`つくった ブロック ${madeCount}こ（ぜんぶで ${RECIPES.length}こ）`}>
            {madeCount === RECIPES.length ? '🏆' : '✓'} {madeCount}/{RECIPES.length}
          </span>
        </p>
        <div className={styles.recipes} role="group" aria-label="レシピ">
          <button disabled={wheat < 3 || !tableClear} onClick={() => onCook('bread')}>
            🍞 パンを やく<br />{tableClear ? `🌾 ${wheat}/3` : 'だいの うえを あけて'}
          </button>
          {beets > 0 && <button disabled={beets < 3 || !tableClear} onClick={() => onCook('beetroot_soup')}>
            🥣 ビートスープを つくる<br />{tableClear ? `🫜 ${beets}/3` : 'だいの うえを あけて'}
          </button>}
          {RECIPES.map(({ result: made, ingredients }) => {
            const done = crafted.includes(made)
            const ready = enoughStock(made) && !!stepsFor(ingredients)
            return <button key={made} disabled={!ready} onClick={() => update([...ingredients])}
              aria-label={`${materialDef(made).label}の レシピ${done ? '（つくった）' : ''}`}>
              {/* せまい がめんでも 3つの ざいりょうと できる ものが ならぶよう、きごうは ちいさく */}
              <span aria-hidden="true">
                {ingredients.map((m, i) => <Fragment key={i}>{i > 0 && <span className={styles.sign}>+</span>}{!needs(m) ? materialDef(m).emoji : '❓'}</Fragment>)}
                <span className={styles.sign}>=</span>{materialDef(made).emoji}
              </span>
              {done && <span className={styles.done} aria-hidden="true">✓</span>}
            </button>
          })}
        </div>
      </div>
    </div>
    <div className={styles.craftActions}>
      <button disabled={!slots.length} onClick={() => update([])}>けす</button>
      <button onClick={onClose}>とじる</button>
    </div>
  </div>
}
