import { useState, type CSSProperties } from 'react'
import { primeAudio } from '../../audio/sound'
import { useSoundToggle } from '../../audio/useSoundToggle'
import GameBackButton from '../../components/GameBackButton'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { useGameInterval } from '../../utils/useGameInterval'
import meadow from './assets/meadow.webp'
import sunny from './assets/sunny.webp'
import sky from './assets/sky.webp'
import lily from './assets/lily.webp'
import PondIcon from './PondIcon'
import { playFrog, playPondTap } from './sounds'
import { scale, songs, type FrogVoice } from './music'
import styles from './FrogChorusGame.module.css'

const images: Record<FrogVoice, string> = {
  meadow, reed: meadow, sunny, lily: sunny, sky, dusk: sky, peach: sunny, dawn: meadow,
}
const noteNames = Object.fromEntries(scale.map(({ id, note }) => [id, note]))
const tempos = [
  { label: 'ゆっくり', ms: 780 },
  { label: 'ふつう', ms: 560 },
  { label: 'はやい', ms: 360 },
]
type Pattern = (FrogVoice | null)[]
const initialPattern: Pattern = ['meadow', null, null, 'sunny', null, 'sky', null, null]
const counters = ['ひき', 'ぴき', 'ひき', 'びき', 'ひき', 'ひき', 'ぴき', 'ひき', 'ひき']
const seats = initialPattern.map((_, index) => {
  const angle = (index - 2.5) * Math.PI / 4
  return { left: `${50 + 38 * Math.cos(angle)}%`, top: `${50 + 37 * Math.sin(angle)}%` }
})

export default function FrogChorusGame() {
  useGameIntroPlaying(true)
  const [sound, toggleSound] = useSoundToggle()
  const [pattern, setPattern] = useState<Pattern>(initialPattern)
  const [history, setHistory] = useState<Pattern[]>([])
  const [voice, setVoice] = useState<FrogVoice>('meadow')
  const [tempo, setTempo] = useState(1)
  const [beat, setBeat] = useState<number | null>(null)
  const playing = beat !== null
  const [songTitle, setSongTitle] = useState('')
  const song = songs.find(item => item.title === songTitle)
  const offset = song ? Math.floor((beat ?? 0) / seats.length) * seats.length : 0
  const visible = song ? song.notes.slice(offset, offset + seats.length).map(note => note.voice) : pattern
  const active = beat === null ? null : beat - offset
  const interval = tempos[tempo].ms * (song?.notes[beat ?? 0]?.beats ?? 1)
  const count = pattern.filter(Boolean).length

  function sing(index: number) {
    setBeat(index)
    const singer = song ? song.notes[index].voice : pattern[index]
    if (singer) playFrog(singer)
  }

  useGameInterval(() => {
    if (beat === null) return
    if (song && beat + 1 === song.notes.length) setBeat(null)
    else sing(song ? beat + 1 : (beat + 1) % pattern.length)
  }, playing ? interval : null)

  function togglePlayback() {
    if (playing) {
      setBeat(null)
      playPondTap()
    } else {
      primeAudio()
      sing(0)
    }
  }

  function editLeaf(index: number) {
    const singer = pattern[index] === voice ? null : voice
    setHistory(previous => [...previous.slice(-31), pattern])
    setPattern(pattern.map((frog, i) => i === index ? singer : frog))
    if (singer) playFrog(singer)
    else playPondTap()
  }

  function undoEdit() {
    const previous = history.at(-1)
    if (!previous) return
    setPattern(previous)
    setHistory(history.slice(0, -1))
    playPondTap()
  }

  return (
    <main className={styles.game}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <GameBackButton to="/" />
          <h1 className={styles.title}>
            <i aria-hidden="true" className={styles.titleNotes}>♫</i>
            かえるの <span>がっしょういけ</span>
            <i aria-hidden="true" className={styles.titleNotes}>♪</i>
          </h1>
          <button className={styles.sound} type="button" onClick={toggleSound} aria-label="おと" aria-pressed={sound}>
            <PondIcon name={sound ? 'sound' : 'mute'} /><span>おと</span>
          </button>
        </header>

        <div className={styles.layout}>
          <section className={styles.board} aria-label="かえるの いけ">
            <div className={styles.water}>
              <div className={styles.boardBar}>
                <span className={styles.count}><PondIcon name="music" />{song ? `${offset + 1}〜${offset + visible.length} / ${song.notes.length}おん` : `${count}${counters[count]}`}</span>
                {!song && <button className={styles.undo} type="button" onClick={undoEdit} disabled={!history.length} aria-label="ひとつ もどす" title="ひとつ もどす">
                  <PondIcon name="undo" />
                </button>}
              </div>
              <div className={styles.stage}>
                <div className={styles.orbit} aria-hidden="true" />
                {visible.map((frog, index) => (
                  <button key={index} type="button" className={styles.leaf} style={seats[index]}
                    aria-label={`${offset + index + 1}ばんの はっぱ、${frog ? noteNames[frog] + 'の かえる' : 'あいている'}`}
                    aria-current={index === active ? 'step' : undefined} onClick={() => song && frog ? playFrog(frog) : editLeaf(index)}>
                    <span className={styles.ripple} aria-hidden="true" />
                    <img className={styles.lily} src={lily} alt="" draggable={false} />
                    {frog
                      ? <img className={styles.singer} data-voice={frog} src={images[frog]} alt="" draggable={false} />
                      : <span aria-hidden="true" className={styles.plus}>+</span>}
                    <span className={styles.number} aria-hidden="true">{offset + index + 1}</span>
                  </button>
                ))}
                <div className={styles.firefly} data-playing={playing} aria-hidden="true"
                  style={{ ...(active === null ? { left: '50%', top: '44%' } : seats[active]), '--flight': `${tempos[tempo].ms * 0.52}ms` } as CSSProperties}>
                  <span className={styles.bug}><i /><b /></span>
                </div>
                {!playing && <p className={styles.hint}>{song ? 'えんそうして みよう！' : 'はっぱを タップ！'}</p>}
              </div>
            </div>
            <div className={styles.score} aria-label="いけの リズム">
              <strong><PondIcon name="music" />リズム</strong>
              <div className={styles.beats}>
                {visible.map((frog, i) => (
                  <span key={i} data-voice={frog ?? 'rest'} aria-current={i === active ? 'step' : undefined}
                    aria-label={`${offset + i + 1}ばんめ、${frog ? noteNames[frog] : 'おやすみ'}`}>{frog === 'dawn' ? 'ド↑' : frog ? noteNames[frog] : '–'}</span>
                ))}
              </div>
            </div>
          </section>

          <section className={styles.controls} aria-label="がっしょうの せってい">
            <label className={styles.song}>
              きょくを えらぶ
              <select value={songTitle} onChange={event => { setBeat(null); setSongTitle(event.target.value) }}>
                <option value="">じぶんの リズム</option>
                {songs.map(item => <option key={item.title}>{item.title}</option>)}
              </select>
            </label>
            {!song && <div className={styles.picker}>
              <h2>おとを えらぶ</h2>
              <div className={styles.voices}>
                {scale.map(({ id, note }) => (
                  <button key={id} type="button" className={styles.voice} data-voice={id} aria-pressed={id === voice}
                    aria-label={`${note}の かえる`} onClick={() => { setVoice(id); playFrog(id) }}>
                    <img src={images[id]} alt="" draggable={false} />
                    <span className={styles.voiceNote}>{note}</span>
                    {id === voice && <span className={styles.selected}><PondIcon name="check" /></span>}
                  </button>
                ))}
              </div>
            </div>}
            <div className={styles.transport}>
              <div className={styles.speed}>
                <h2><PondIcon name="tempo" />はやさ</h2>
                <div className={styles.tempos}>
                  {tempos.map(({ label }, index) => (
                    <button key={label} type="button" aria-pressed={tempo === index} onClick={() => { setTempo(index); playPondTap() }}>{label}</button>
                  ))}
                </div>
              </div>
              <button className={styles.play} type="button" onClick={togglePlayback}>
                <PondIcon name={playing ? 'stop' : 'play'} />{playing ? 'とめる' : 'えんそうする'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
