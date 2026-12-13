import { useEffect, useRef } from 'react'
import { CRATE_CAPACITY, FREIGHT_GOODS, type Goods, type Stock } from './freight'
import { MAX_PRODUCE, type Basket } from './vegetables'
import styles from './BlockCraftPlay.module.css'

type Props = {
  stock: Stock; wheat: number; basket?: Basket; station?: boolean; canTransfer: boolean
  onMove: (crop: Goods, direction: 'in' | 'out') => void; onTransfer: () => void; onClose: () => void
}
export default function FreightPanel({ stock, wheat, basket, station, canTransfer, onMove, onTransfer, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const cart = stock.carrier === 'cart'
  const contents = FREIGHT_GOODS.find(g => g.id === stock.crop)
  return <dialog ref={dialog} className={styles.freightPanel} aria-labelledby="freight-title" onCancel={onClose}>
    <h2 id="freight-title">{cart ? '🛒 トロッコの にもつ' : `${contents?.emoji} ${contents?.label}の きばこ`}</h2>
    <p aria-live="polite">{stock.count ? `${contents?.label} ${stock.count} / ${CRATE_CAPACITY}こ` : `からっぽ 0 / ${CRATE_CAPACITY}こ`}</p>
    {FREIGHT_GOODS.filter(g => !stock.crop || stock.crop === g.id).map(g => {
      const held = g.id === 'wheat' ? wheat : basket?.[g.id] ?? 0
      return <fieldset key={g.id}><legend>{g.emoji} {g.label}・もちもの {held}こ</legend>
        <button disabled={!held || stock.count === CRATE_CAPACITY} onClick={() => onMove(g.id, 'in')}>1こ いれる</button>
        <button disabled={!stock.count || held >= MAX_PRODUCE} onClick={() => onMove(g.id, 'out')}>1こ とりだす</button>
      </fieldset>
    })}
    {station && <button disabled={!canTransfer} onClick={onTransfer}>📦 えきの きばこと つみおろし</button>}
    <button onClick={onClose}>とじる</button>
  </dialog>
}
