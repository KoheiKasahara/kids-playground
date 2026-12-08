import { useEffect, useRef, useState } from 'react'
import { MOTIFS, bannerId, type Motif } from './banners'
import { FLEECE, type WoolColor } from './textiles'
import { blockPixels, TEXTURE_SIZE } from './textures'
import styles from './BlockCraftPlay.module.css'

type Props = { wool: readonly WoolColor[]; initial?: WoolColor; motif?: Motif; onWeave: (color: WoolColor, pattern: Motif) => void; onClose: () => void }
export default function LoomPanel({ wool, initial, motif, onWeave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), preview = useRef<HTMLCanvasElement>(null)
  const [color, setColor] = useState(initial && wool.includes(initial) ? initial : wool[0])
  const [pattern, setPattern] = useState<Motif>(motif ?? 'plain')
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => {
    const ctx = preview.current?.getContext('2d')
    if (!ctx) return
    const pixels = blockPixels(bannerId({ color: color ?? 'white', motif: pattern, axis: 'z' }))
    const image = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE)
    const stride = TEXTURE_SIZE * 4
    for (let y = 0; y < TEXTURE_SIZE; y++) image.data.set(pixels.subarray(y * stride, (y + 1) * stride), (TEXTURE_SIZE - 1 - y) * stride)
    ctx.putImageData(image, 0, 0)
  }, [color, pattern])
  return <dialog className={styles.loomPanel} ref={dialog} aria-labelledby="loom-title" onCancel={onClose}>
    <h2 id="loom-title">🧵 はたおりき</h2>
    <div className={styles.loomBody}>
      <canvas ref={preview} width={TEXTURE_SIZE} height={TEXTURE_SIZE} role="img" aria-label="はたの みほん" />
      <fieldset className={styles.loomColors}><legend>けいとの いろ</legend>
        {color && <p>{FLEECE.find(f => f.id === color)?.label}</p>}
        {!wool.length && <p>ひつじの けを とると、その いろで おれるよ</p>}
        <div>{FLEECE.filter(f => wool.includes(f.id)).map(f => <button key={f.id} aria-label={f.label} title={f.label} aria-pressed={color === f.id} onClick={() => setColor(f.id)}>
          <i aria-hidden="true" style={{ backgroundColor: f.tint }} />
        </button>)}</div>
      </fieldset>
      <fieldset className={styles.loomMotifs}><legend>もよう</legend>
        {MOTIFS.map(m => <button key={m.id} aria-pressed={pattern === m.id} onClick={() => setPattern(m.id)}>
          <span aria-hidden="true">{m.symbol} </span>{m.label}
        </button>)}
      </fieldset>
    </div>
    <footer><button onClick={onClose}>とじる</button><button disabled={!color} onClick={() => color && onWeave(color, pattern)}>🚩 はたを おる</button></footer>
  </dialog>
}
