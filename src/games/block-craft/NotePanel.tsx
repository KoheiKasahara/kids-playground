import { useEffect, useRef, useState } from 'react'
import { noteLabel, noteName } from './notePitches'
import styles from './BlockCraftPlay.module.css'

export default function NotePanel({ current, natural, instrument, onListen, onSave, onClose }: {
  current: number; natural: number; instrument: string; onListen: (pitch: number) => void
  onSave: (pitch: number) => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pitch, setPitch] = useState(current)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  const listen = (next: number) => { setPitch(next); onListen(next) }
  const key = (n: number) => <button key={n} type="button" aria-label={noteLabel(n)} aria-pressed={pitch === n}
    onClick={() => listen(n)}>{noteName(n)}</button>
  return <dialog ref={dialog} className={styles.notePanel} aria-labelledby="note-title" onCancel={onClose}>
    <h2 id="note-title">🎵 おとを えらぶ</h2>
    <p>{instrument} · {noteLabel(pitch)}</p>
    {[0, 12].map(start => <fieldset key={start}>
      <legend>{start ? 'たかい おと' : 'ひくい おと'}</legend>
      <div className={styles.sharpKeys}>{[1, 3, 6, 8, 10].map(n => key(start + n))}</div>
      <div className={styles.noteKeys}>
        {[0, 2, 4, 5, 7, 9, 11, ...(start ? [12] : [])].map(n => key(start + n))}
      </div>
    </fieldset>)}
    <button type="button" onClick={() => listen(natural)}>ブロックの たかさの おと</button>
    <footer><button type="button" onClick={onClose}>やめる</button>
      <button type="button" onClick={() => onSave(pitch)}>この おとに する</button></footer>
  </dialog>
}
