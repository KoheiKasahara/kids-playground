import { useEffect, useRef, useState } from 'react'
import { MAP_NAME_LENGTH } from './mapNames'
import type { Cell } from './animals'
import styles from './BlockCraftPlay.module.css'

export default function MapNamePanel({ at, subject, name, onSave, onClose }: {
  at: Cell; subject: string; name: string; onSave: (name: string) => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(name)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className={styles.mapNamePanel} aria-labelledby="map-name-title" onCancel={onClose}>
    <form onSubmit={event => { event.preventDefault(); onSave(draft.trim()) }}>
      <h2 id="map-name-title">{subject}に なまえを つける</h2>
      <p>X {at.x} Z {at.z}</p>
      <label>ちずに のせる なまえ<input maxLength={MAP_NAME_LENGTH} value={draft} onChange={e => setDraft(e.target.value)} /></label>
      <div><button type="button" onClick={onClose}>やめる</button><button type="submit">ちずに きろく</button></div>
    </form>
  </dialog>
}
