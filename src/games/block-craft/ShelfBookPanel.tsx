import { useEffect, useRef, useState } from 'react'
import { BOOK_LENGTH } from './save'
import type { Position } from './world'
import styles from './BlockCraftPlay.module.css'

type Props = { position: Position; text: string; copy?: string; onCopy: (text: string) => void; onStore: (text: string) => void; onClose: () => void }

export default function ShelfBookPanel({ position, text, copy, onCopy, onStore, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState(text)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => { el.close() }
  }, [])
  useEffect(() => { if (editing) input.current?.focus() }, [editing])
  const locationLine = `X ${position.x} Y ${position.y} Z ${position.z}`
  const withLocation = draft + (draft && !draft.endsWith('\n') ? '\n' : '') + locationLine
  return <dialog ref={dialog} className={styles.bookPanel} aria-labelledby="book-title" onCancel={onClose}>
    <h2 id="book-title">📖 ほんだなの ノート</h2>
    {editing ? <>
      <textarea ref={input} aria-label="ほんの ぶんしょう" value={draft} maxLength={BOOK_LENGTH} onChange={e => setDraft(e.target.value)} />
      <div className={styles.bookTools}>
        <button disabled={withLocation.length > BOOK_LENGTH} onClick={() => { setDraft(withLocation); input.current?.focus() }}>📍 ほんだなの ばしょを かく</button>
        <small>{draft.length} / {BOOK_LENGTH}</small>
      </div>
      <div><button onClick={() => onStore(draft)}>ほんだなに しまう</button><button onClick={onClose}>やめる</button></div>
    </> : <>
      <p>{text || 'まだ なにも かいていないよ。'}</p>
      <div>
        <button onClick={() => setEditing(true)}>{text ? 'かきなおす' : 'かく'}</button>
        {text && <button disabled={copy === text} onClick={() => onCopy(text)}>{copy === text ? 'うつしを もっている' : 'うつしを とる'}</button>}
        {!text && copy && <button onClick={() => { setDraft(copy); setEditing(true) }}>うつしを つかう</button>}
        <button onClick={onClose}>とじる</button>
      </div>
    </>}
  </dialog>
}
