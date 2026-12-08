import { useEffect, useRef, type FormEvent } from 'react'
import styles from './BlockCraftPlay.module.css'

type Props = { size: number; at: { x: number; z: number }; onGo: (x: number, z: number) => void; onBack: () => void }

export default function MapCoordinates({ size, at, onGo, onBack }: Props) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => { form.current?.focus() }, [])
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    const values = new FormData(event.currentTarget)
    onGo(Number(values.get('x')), Number(values.get('z')))
  }
  return <form ref={form} tabIndex={-1} aria-label="ざひょうで いどう" className={styles.coordinates} onSubmit={submit}>
    <fieldset>
      <legend>📍 いきたい ざひょう</legend>
      {(['x', 'z'] as const).map(axis => <label key={axis}>{axis.toUpperCase()}
        <input type="number" name={axis} required min={0} max={size - 1} step={1} inputMode="numeric" defaultValue={at[axis]} />
      </label>)}
    </fieldset>
    <small>0 から {size - 1} の すうじ</small>
    <div><button type="submit">ここへ いく</button><button type="button" onClick={onBack}>ちずへ もどる</button></div>
  </form>
}
