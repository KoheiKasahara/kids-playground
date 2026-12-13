import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import GameBackButton from '../../components/GameBackButton'
import GamePlaySurface from '../../components/GamePlaySurface'
import { useGameIntroPlaying } from '../../components/gameIntroState'
import { primeAudio } from '../../audio/sound'
import {
  FOODS, GRID, MAX_ANIMALS, MAX_OBJECTS, OBJECTS, SPECIES, foodName, objectDef, speciesDef,
  type FoodKind, type ObjectKind, type SpeciesId,
} from './data'
import {
  MEDAKA_SCATTER_SECONDS, WHEEL_SPIN_SECONDS, wheelFrame, addAnimal, addObject, animalAt, checkAnimal, checkFood, checkObject, cleanPoop, countKind, countSpecies, counter, dayPhase,
  drainEvents, dropFood, inviteToPerch, nearHabitat, isAirborne, objectAt, offerFood, pokeAnimal, poopAt, removeAnimal, removeAt, removeObject, stepWorld, zooRating, createWorld, setWorldClock, type Animal, type World,
} from './sim'
import { ZooRenderer, type Ghost, type Hover, type View } from './render'
import { clearZoo, readMusic, readZoo, starterZoo, writeMusic, writeZoo } from './save'
import {
  playWhiteEyeSong, playKatydidCall, playCicadaCall, playSparrowChirp, playWoodpeckerDrum, playCleanSound, playCricketChirp, playCry, playDropSound, playFlapSound, playHappySound, playMunchSound, playNoSound, playPlaceSound, playPoopSound,
  playRemoveSound, playSpinSound, playTapSound, playTimeSound, startBgm,
} from './sounds'
import styles from './DotZooPlay.module.css'

const traitFilters = [
  { key: 'nocturnal', label: 'よるの どうぶつ' },
  { key: 'swims', label: 'およぐ どうぶつ' },
  { key: 'flies', label: 'そらを とぶ どうぶつ' },
] as const
const allSpecies = { nocturnal: false, swims: false, flies: false }

const TITLE = 'ドットの どうぶつえん'
/** スマホを たてに もっている とき（よこむきに してもらう）。 */
const PORTRAIT_QUERY = '(orientation: portrait) and (pointer: coarse)'

type Tab = 'animal' | 'object' | 'food' | 'remove'
type Pick = { tab: 'animal'; id: SpeciesId } | { tab: 'object'; id: ObjectKind; forAnimal?: SpeciesId } | { tab: 'food'; id: FoodKind } | null

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function usePortraitPhone() {
  const query = () => typeof window !== 'undefined' && window.matchMedia?.(PORTRAIT_QUERY).matches === true
  const [portrait, setPortrait] = useState(query)
  useEffect(() => {
    const mq = window.matchMedia?.(PORTRAIT_QUERY)
    if (!mq) return undefined
    const update = () => setPortrait(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return portrait
}

/** 画面の 大きさから ドットの 大きさ（せいすうばい）を きめる。 */
function viewSize(cssW: number, cssH: number, dpr: number, zoom: number) {
  const dw = Math.max(1, Math.round(cssW * dpr)), dh = Math.max(1, Math.round(cssH * dpr))
  const base = Math.max(1, Math.floor(Math.min(dw / 470, dh / 285)))
  const scale = zoom ? base * 2 : base
  return { w: Math.ceil(dw / scale), h: Math.ceil(dh / scale), scale, dw, dh }
}

function fitCanvas(canvas: HTMLCanvasElement, zoom: number) {
  const box = canvas.getBoundingClientRect()
  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const view = viewSize(box.width || 640, box.height || 360, dpr, zoom)
  if (canvas.width !== view.dw) canvas.width = view.dw
  if (canvas.height !== view.dh) canvas.height = view.dh
  return { ...view, dpr }
}

const PHASE_CLOCK = { morning: .97, day: .3, evening: .6, night: .72 } as const
const PHASE_LABEL = { morning: 'あさ', day: 'ひる', evening: 'ゆうがた', night: 'よる' } as const
const PHASE_ICON = { morning: '☀', day: '☀', evening: '☀', night: '☾' } as const

type Hud = { hungry: number[]; animals: number; objects: number; stars: number; phase: keyof typeof PHASE_LABEL; counts: Record<string, number> }

function hudOf(world: World): Hud {
  const counts: Record<string, number> = {}
  for (const s of SPECIES) counts[s.id] = countSpecies(world, s.id)
  for (const o of OBJECTS) counts[o.kind] = countKind(world, o.kind)
  const hungry = world.animals.filter(a => a.hunger > .7).map(a => a.id)
  return { hungry, animals: world.animals.length, objects: world.objects.length, stars: zooRating(world), phase: dayPhase(world.clock), counts }
}

function sameHud(a: Hud, b: Hud) {
  return a.animals === b.animals && a.objects === b.objects && a.stars === b.stars && a.phase === b.phase
    && a.hungry.length === b.hungry.length && a.hungry.every((id, i) => id === b.hungry[i])
    && Object.keys(a.counts).every(k => a.counts[k] === b.counts[k])
}

function activityLabel(animal: Animal) {
  switch (animal.state) {
    case 'listen': return 'なかまの こえを きいているよ'
    case 'eat': return 'もぐもぐ'
    case 'sleep': return 'すやすや'
    case 'fly': return 'とんでいるよ'
    case 'toFood': return 'えさを みつけたよ'
    case 'act':
    case 'react': return speciesDef(animal.species).act
    default:
      if (animal.pose === 'swim') return 'すいすい'
      if (animal.perch !== null) return 'とまっているよ'
      return animal.state === 'walk' ? 'おさんぽ' : 'ひとやすみ'
  }
}

type Info = { wakePhase?: 'morning' | 'night'; playHint?: string; pendingFood: string; nearbyFavorites: string; id: number; flies: boolean; name: string; eats: readonly FoodKind[]; likes: readonly ObjectKind[]; hunger: number; mood: number; activity: string }

function searchableName(value: string) {
  return value.normalize('NFKC').trim().toLowerCase()
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60))
}

function matchesAnimalSearch(terms: string[], species: ReturnType<typeof speciesDef>, name = species.name, activity = '') {
  if (!terms.length) return true
  const labels = [name, activity, species.act, ...species.eats.map(foodName), ...species.likes.map(kind => objectDef(kind).name)].map(searchableName)
  return terms.every(term => labels.some(label => label.includes(term)))
}

function individualName(world: World, animal: Animal) {
  const name = speciesDef(animal.species).name
  if (animal.nickname) return `${animal.nickname}（${name}）`
  const peers = world.animals.filter(a => a.species === animal.species)
  return peers.length > 1 ? `${name}（${peers.indexOf(animal) + 1}ばん）` : name
}

function foodSummary(foods: World['foods']) {
  const portions = new Map<FoodKind, number>()
  for (const food of foods) portions.set(food.kind, (portions.get(food.kind) ?? 0) + 1)
  return [...portions].map(([kind, count]) => `${foodName(kind)} × ${count}`).join('・')
}

function animalInfo(world: World, animal: Animal): Info {
  const { eats, likes, playHint } = speciesDef(animal.species)
  const nearbyFavorites = likes.filter(kind => world.objects.some(o => o.kind === kind && nearHabitat(animal, o)))
    .map(kind => objectDef(kind).name).join('・')
  const pendingFood = foodSummary(world.foods.filter(f => f.recipient === animal.id))
  const wakePhase = animal.state === 'sleep' ? (speciesDef(animal.species).nocturnal ? 'night' : 'morning') : undefined
  return { wakePhase, playHint, pendingFood, nearbyFavorites, id: animal.id, flies: !!speciesDef(animal.species).flies, name: individualName(world, animal), eats, likes, hunger: animal.hunger, mood: animal.mood, activity: activityLabel(animal) }
}

// ---------------- プレイ画面 ----------------

function Zoo({ initial, music, onMusic, onExit }: { initial: World; music: boolean; onMusic: () => void; onExit: () => void }) {
  useGameIntroPlaying(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<World>(initial)
  const renderer = useMemo(() => new ZooRenderer(), [])
  const viewRef = useRef<View>({ w: 480, h: 270, rot: 0, panX: 0, panY: 0, time: 0, squash: 1, still: reducedMotion() })
  const scaleRef = useRef(1)
  const hoverRef = useRef<Hover | null>(null)
  const pickRef = useRef<Pick>(null)
  const tabRef = useRef<Tab | null>(null)
  const spinRef = useRef<{ t: number; dir: 1 | -1; switched: boolean } | null>(null)
  const pointer = useRef<{ id: number | null; x: number; y: number; moved: boolean; panX: number; panY: number; touch: boolean }>({ id: null, x: 0, y: 0, moved: false, panX: 0, panY: 0, touch: false })
  const [tab, setTab] = useState<Tab | null>(null)
  const [pick, setPick] = useState<Pick>(null)
  const [zoom, setZoom] = useState(0)
  const zoomRef = useRef(0)
  const [hidden, setHidden] = useState(false)
  const [hud, setHud] = useState<Hud>(() => hudOf(initial))
  const [message, setMessage] = useState<{ id: number; text: string; bad?: boolean } | null>(null)
  const [hasFavoriteOnly, setHasFavoriteOnly] = useState(false)
  const [newSpeciesOnly, setNewSpeciesOnly] = useState(false)
  const [traits, setTraits] = useState(allSpecies)
  const [speciesQuery, setSpeciesQuery] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [edibleOnly, setEdibleOnly] = useState(false)
  const [rosterQuery, setRosterQuery] = useState('')
  const [awakeOnly, setAwakeOnly] = useState(false)
  const [hungryOnly, setHungryOnly] = useState(false)
  const [info, setInfo] = useState<Info | null>(null)
  const infoHeadingRef = useRef<HTMLHeadingElement>(null)
  const [arrivalId, setArrivalId] = useState<number | null>(null)
  const infoIdRef = useRef<number | null>(null)
  const [icons, setIcons] = useState<Record<string, string>>({})
  const messageId = useRef(0)
  const toldPoop = useRef(false)
  const [night, setNight] = useState(initial.night)

  useEffect(() => { pickRef.current = pick }, [pick])
  useEffect(() => { tabRef.current = tab }, [tab])
  useEffect(() => { zoomRef.current = zoom }, [zoom])

  const say = useCallback((text: string, bad = false) => setMessage({ id: messageId.current++, text, bad }), [])
  useEffect(() => {
    if (!message) return undefined
    const timer = setTimeout(() => setMessage(m => (m?.id === message.id ? null : m)), message.bad ? 3200 : 2600)
    return () => clearTimeout(timer)
  }, [message])

  // BGM は ひる と よるで かえる。
  useEffect(() => {
    if (!music) return undefined
    return startBgm(night ? 'night' : 'day')
  }, [music, night])

  // トレイの え（すこしずつ つくる）。
  useEffect(() => {
    let cancelled = false
    const list: ['animal' | 'object' | 'food', string][] = [
      ...SPECIES.map(s => ['animal', s.id] as ['animal', string]),
      ...OBJECTS.map(o => ['object', o.kind] as ['object', string]),
      ...FOODS.map(f => ['food', f.kind] as ['food', string]),
    ]
    let i = 0
    const timer = setInterval(() => {
      if (cancelled) return
      const batch: Record<string, string> = {}
      for (let k = 0; k < 4 && i < list.length; k++, i++) {
        const [kind, id] = list[i]
        const url = renderer.iconUrl(kind, id)
        if (url) batch[`${kind}:${id}`] = url
      }
      if (Object.keys(batch).length) setIcons(prev => ({ ...prev, ...batch }))
      if (i >= list.length) clearInterval(timer)
    }, 30)
    return () => { cancelled = true; clearInterval(timer) }
  }, [renderer])

  useEffect(() => {
    const world = worldRef.current
    if (import.meta.env.DEV) (window as unknown as { __dotZoo?: World }).__dotZoo = world
    const canvas = canvasRef.current
    let ctx: CanvasRenderingContext2D | null = null
    try { ctx = canvas?.getContext('2d') ?? null } catch { ctx = null }
    const view = viewRef.current
    let size = canvas ? fitCanvas(canvas, zoomRef.current) : null
    const measure = () => {
      if (!canvas) return
      size = fitCanvas(canvas, zoomRef.current)
      scaleRef.current = size.scale
      view.w = size.w
      view.h = size.h
    }
    measure()
    const observer = typeof ResizeObserver === 'function' && canvas ? new ResizeObserver(measure) : null
    if (canvas) observer?.observe(canvas)
    window.addEventListener('resize', measure)
    const zoomListener = () => measure()
    window.addEventListener('dotzoo:zoom', zoomListener)

    let frame = 0, previous = 0, saveTimer = 0, hudTimer = 0, lastCry = 0
    const handleEvents = () => {
      for (const e of drainEvents(world)) {
        if (e.type === 'eat') {
          playMunchSound()
          renderer.burst('crumb', e.animal.x, .2, e.animal.z, 6, e.food === 'grass' || e.food === 'seaweed' ? '#7cc050' : e.food === 'meat' ? '#c04040' : e.food === 'fish' ? '#a0d0f0' : e.food === 'cricket' || e.food === 'twig' || e.food === 'acorn' ? '#ae8756' : '#f0c040')
        } else if (e.type === 'ate') {
          if (e.offeredFood) say(`${individualName(world, e.animal)}が ${foodName(e.offeredFood)}を たべたよ`)
          playHappySound()
          renderer.burst('heart', e.animal.x, 1 + e.animal.alt, e.animal.z, 3)
        } else if (e.type === 'act') {
          if (view.time - lastCry > 5) { lastCry = view.time; playCry(e.animal.species) }
          if (e.animal.species === 'elephant') renderer.burst('drop', e.animal.x + Math.cos(e.animal.facing) * .9, 1.2, e.animal.z - Math.sin(e.animal.facing) * .9, 14)
          if (e.animal.species === 'rabbit' || e.animal.species === 'monkey' || e.animal.species === 'kangaroo') e.animal.hop = 1
          if (e.animal.species === 'eagle') renderer.burst('spark', e.animal.x, .8 + e.animal.alt, e.animal.z, 3)
        } else if (e.type === 'woke' || e.type === 'fellAsleep') {
          setHud(hudOf(world))
          if (infoIdRef.current === e.animal.id) {
            setInfo(animalInfo(world, e.animal))
            const name = individualName(world, e.animal)
            if (e.type === 'woke') say(`${name}が おきたよ。えさを あげられるよ`)
            else say(`${name}が ねむったよ。おやすみ`)
          }
        } else if (e.type === 'react') {
          playCry(e.animal.species)
          renderer.burst('note', e.animal.x, 1 + e.animal.alt, e.animal.z, 2)
        } else if (e.type === 'splash') {
          renderer.burst('drop', e.x, .16, e.z, 6)
        } else if (e.type === 'poop') {
          playPoopSound()
          renderer.burst('dust', e.x, .1, e.z, 4, '#b8a070')
          if (!toldPoop.current) { toldPoop.current = true; say('うんちを タップして おそうじ しよう') }
        } else if (e.type === 'arrivedAtPerch') {
          say(`${individualName(world, e.animal)}が とまりぎに ついたよ`)
        } else if (e.type === 'takeoff') {
          playFlapSound()
          // きから とびたつと はっぱが ひらひら。
          if (e.from === 'tree' || e.from === 'palm') renderer.burst('leaf', e.animal.x, e.animal.alt + .3, e.animal.z, 6)
          else renderer.burst('dust', e.animal.x, .1 + e.animal.alt, e.animal.z, 5)
        } else if (e.type === 'friends') renderer.burst('heart', e.x, .9, e.z, 2)
        else if (e.type === 'night' || e.type === 'morning') {
          const night = e.type === 'night'
          const awakeAtNight = world.animals.find(a => speciesDef(a.species).nocturnal)
          const name = awakeAtNight && speciesDef(awakeAtNight.species).name
          playTimeSound(night)
          setNight(night)
          if (night) say(name ? `よるだよ。${name}を さがしてみよう` : 'よるに なったよ。どうぶつの ようすを みてみよう')
          else say(name ? `あさだよ。${name}は そろそろ おやすみ` : 'あさだよ！ おひさまが のぼったよ')
        }
      }
    }
    const tick = (now: number) => {
      const dt = previous ? Math.min(.1, (now - previous) / 1000) : 0
      previous = now
      frame = requestAnimationFrame(tick)
      if (document.hidden) return
      view.time += dt
      // かいてんの アニメ（よこに つぶれて もどる）。
      const spin = spinRef.current
      if (spin) {
        spin.t += dt / .34
        if (spin.t >= .5 && !spin.switched) { spin.switched = true; view.rot = (view.rot + spin.dir + 4) % 4 }
        view.squash = Math.max(.02, Math.abs(Math.cos(Math.min(1, spin.t) * Math.PI)))
        if (spin.t >= 1) { spinRef.current = null; view.squash = 1 }
      }
      let left = dt
      while (left > 0) { const s = Math.min(.05, left); stepWorld(world, s); left -= s }
      handleEvents()
      if (ctx && size) renderer.draw(ctx, world, view, hoverRef.current, dt, size.scale, infoIdRef.current)
      hudTimer += dt
      if (hudTimer > .4) {
        hudTimer = 0
        const next = hudOf(world)
        setHud(prev => (sameHud(prev, next) ? prev : next))
        const id = infoIdRef.current
        if (id !== null) {
          const a = world.animals.find(x => x.id === id)
          const current = a && animalInfo(world, a)
          setInfo(prev => {
            if (!current) return null
            if (prev && prev.id === current.id && prev.name === current.name && prev.activity === current.activity
              && prev.pendingFood === current.pendingFood && prev.nearbyFavorites === current.nearbyFavorites && Math.abs(prev.hunger - current.hunger) < .02
              && Math.abs(prev.mood - current.mood) < .02) return prev
            return current
          })
        }
      }
      saveTimer += dt
      if (saveTimer > 5) { saveTimer = 0; writeZoo(world) }
    }
    frame = requestAnimationFrame(tick)
    const keyDown = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('button, input, select, textarea, a')) return
      const step = 24
      if (e.key === 'ArrowLeft') view.panX += step
      else if (e.key === 'ArrowRight') view.panX -= step
      else if (e.key === 'ArrowUp') view.panY += step
      else if (e.key === 'ArrowDown') view.panY -= step
      else return
      e.preventDefault()
      clampPan(view)
    }
    window.addEventListener('keydown', keyDown)
    const flush = () => writeZoo(world)
    window.addEventListener('pagehide', flush)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('dotzoo:zoom', zoomListener)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('pagehide', flush)
      writeZoo(world)
    }
  }, [renderer, say])

  // ズームが かわったら 大きさを はかりなおす。
  useEffect(() => { window.dispatchEvent(new Event('dotzoo:zoom')) }, [zoom])

  function clampPan(view: View) {
    const lim = zoomRef.current ? 200 : 60
    view.panX = Math.max(-lim, Math.min(lim, view.panX))
    view.panY = Math.max(-lim * .7, Math.min(lim * .7, view.panY))
  }

  function logical(event: PointerEvent<HTMLCanvasElement>): [number, number] {
    const box = event.currentTarget.getBoundingClientRect()
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const s = scaleRef.current
    return [(event.clientX - box.left) * dpr / s, (event.clientY - box.top) * dpr / s]
  }

  function ghostOf(p: Pick, t: Tab | null): Ghost | null {
    if (t === 'remove') return { kind: 'remove' }
    if (!p) return null
    return p.tab === 'animal' ? { kind: 'animal', species: p.id } : p.tab === 'object' ? { kind: 'object', object: p.id } : { kind: 'food', food: p.id }
  }

  function updateHover(px: number, py: number) {
    const p = pickRef.current, t = tabRef.current
    const ghost = ghostOf(p, t)
    if (!ghost) { hoverRef.current = null; return }
    const world = worldRef.current
    const [gx, gz] = renderer.pick(viewRef.current, px, py)
    let tx = Math.floor(gx), tz = Math.floor(gz)
    let ok: boolean
    if (ghost.kind === 'object') { const sz = objectDef(ghost.object).size; tx = Math.round(gx - sz / 2); tz = Math.round(gz - sz / 2) }
    if (ghost.kind === 'animal') ok = checkAnimal(world, ghost.species, tx, tz).ok
    else if (ghost.kind === 'object') ok = checkObject(world, ghost.object, tx, tz).ok
    else if (ghost.kind === 'food') ok = checkFood(world, ghost.food, gx, gz).ok
    else ok = !!(removeTarget(px, py))
    if (tx < -1 || tz < -1 || tx > GRID || tz > GRID) { hoverRef.current = null; return }
    hoverRef.current = { x: tx, z: tz, ok, ghost }
  }

  function removeTarget(px: number, py: number) {
    const world = worldRef.current
    const hit = renderer.hitAt(px, py, 'poop') ?? renderer.hitAt(px, py, 'animal') ?? renderer.hitAt(px, py, 'object')
    if (hit) return true
    const [gx, gz] = renderer.pick(viewRef.current, px, py)
    if (poopAt(world, gx, gz)) return true
    return animalAt(world, gx, gz) ?? (world.objects.some(o => {
      const s = objectDef(o.kind).size
      return gx >= o.x && gx < o.x + s && gz >= o.z && gz < o.z + s
    }) ? true : null)
  }

  function tappedAnimal(px: number, py: number, gx: number, gz: number) {
    const world = worldRef.current
    const hit = renderer.hitAt(px, py, 'animal')
    return hit ? world.animals.find(a => a.id === hit.id) : animalAt(world, gx, gz)
  }

  function act(px: number, py: number) {
    const world = worldRef.current
    const view = viewRef.current
    const [gx, gz] = renderer.pick(view, px, py)
    if (hidden) {
      const hit = renderer.hitAt(px, py)
      const animal = hit?.kind === 'object' ? undefined : tappedAnimal(px, py, gx, gz)
      if (animal) {
        const perch = world.objects.find(o => o.id === animal.perch)
        const location = perch ? objectDef(perch.kind).name + 'の うえ：' : ''
        say(`${location}${individualName(world, animal)} ${activityLabel(animal)}`)
        return
      }
      const placed = hit?.kind === 'object' ? world.objects.find(o => o.id === hit.id) : objectAt(world, Math.floor(gx), Math.floor(gz))
      if (placed?.kind === 'pond') {
        const swimmers = world.animals.filter(a => !isAirborne(a) && speciesDef(a.species).swims
          && objectAt(world, Math.floor(a.x), Math.floor(a.z)) === placed)
        const observations: string[] = []
        if (swimmers.length) {
          const counts = new Map<SpeciesId, number>()
          for (const a of swimmers) counts.set(a.species, (counts.get(a.species) ?? 0) + 1)
          const names = [...counts].map(([id, n]) => `${speciesDef(id).name} × ${n}`)
          observations.push(`この いけの なかま ${names.join('・')}`)
        }
        const floating = foodSummary(world.foods.filter(f => objectAt(world, Math.floor(f.x), Math.floor(f.z)) === placed))
        if (floating) observations.push(`うかんでいる えさ ${floating}`)
        observations.push(world.night ? 'みずべで ホタルが ぴかぴか' : 'あおい トンボが みずの うえを すいすい')
        if (dayPhase(world.clock) === 'day') observations.push('みずの なかで オタマジャクシが しっぽを ふりふり')
        if (dayPhase(world.clock) === 'morning') observations.push('アメンボが みずの うえを すべっているよ')
        if (dayPhase(world.clock) === 'evening') {
          if (viewRef.current.still) observations.push('メダカが ならんで およいでいるよ')
          else if (placed.medakaStartledAt !== undefined && world.time < placed.medakaStartledAt + MEDAKA_SCATTER_SECONDS) {
            observations.push('メダカの むれを そっと みてみよう')
          } else {
            placed.medakaStartledAt = world.time
            observations.push('メダカが さっと ひろがった！')
          }
        }
        say(observations.join('。'))
      } else if (placed?.kind === 'sunflower') {
        const x = placed.x + .5, z = placed.z + .5
        const ants = dayPhase(world.clock) === 'morning' ? 'ひまわりの あしもとで アリが ぎょうれつ！' : ''
        const check = checkFood(world, 'sunflowerSeed', x, z)
        if (world.night && !check.ok) say('しろい ガが ひまわりの そばを ひらひら')
        else if (!world.animals.some(a => speciesDef(a.species).eats.includes('sunflowerSeed'))) {
          say(ants || 'ミツバチが ひまわりの みつを あつめているよ')
        } else if (!check.ok) say(check.reason)
        else if (world.foods.some(f => f.kind === 'sunflowerSeed' && f.x === x && f.z === z)) say(['たねが おちているよ', ants].filter(Boolean).join('。'))
        else {
          dropFood(world, 'sunflowerSeed', x, z)
          say(['ひまわりから たねが ぽろり！', ants].filter(Boolean).join(' '))
        }
      } else if (placed?.kind === 'flowers') {
        if (world.night) {
          const fans = objectFans('flowers')
          const lights = 'はなばたけの ホタルが ついたり きえたり'
          say(fans ? `${lights}。はなばたけが すきな なかま：${fans}` : lights)
        } else if (dayPhase(world.clock) === 'evening') {
          say('カタツムリが はなの あいだを ゆっくり はっているよ')
        } else {
          const color = placed.id % 2 ? 'きいろい' : 'しろい'
          say(`${color} チョウが はなの うえを ひらひら。あしもとには テントウムシが いるよ`)
        }
      } else if (placed?.kind === 'bush') {
        const nearby = world.animals.filter(a => !isAirborne(a) && speciesDef(a.species).likes.includes('bush')
          && Math.hypot(a.x - placed.x - .5, a.z - placed.z - .5) <= 1.5)
        const observations = nearby.map(a => individualName(world, a) + ' ' + activityLabel(a))
        if (dayPhase(world.clock) === 'evening') {
          playCricketChirp()
          observations.push('コオロギが コロコロ ないているよ')
        }
        say(observations.length ? `しげみの そば：${observations.join('・')}` : 'いまは しずかだよ。あとで また のぞいてみよう')
      } else if (placed?.kind === 'lamp') {
        if (!world.night) say('よるに あかりを タップして、そばの こを みてみよう')
        else {
          const distance = (a: Animal) => Math.hypot(a.x - placed.x - .5, a.z - placed.z - .5, a.alt)
          const nearby = world.animals.filter(a => distance(a) <= 3).sort((a, b) => distance(a) - distance(b))
          const nearest = nearby[0]
          say(nearest ? `あかりの そば：${individualName(world, nearest)} ${activityLabel(nearest)}` : 'いま あかりの そばには だれも いないよ')
        }
      } else if (placed) {
        const name = objectDef(placed.kind).name
        const perched = world.animals.find(a => a.perch === placed.id)
        const arriving = world.animals.find(a => a.fly?.perch === placed.id)
        if (perched) say(`${name}の うえ：${individualName(world, perched)} ${activityLabel(perched)}`)
        else if (arriving) say(`${individualName(world, arriving)}が ${name}に むかっているよ`)
        else if (placed.kind === 'perch') say('この とまりぎは あいているよ')
        else {
          const fans = objectFans(placed.kind)
          const description = fans ? `${name}が すきな なかま：${fans}` : `${name}だよ`
          if (placed.kind === 'tree' && dayPhase(world.clock) === 'morning') {
            playWoodpeckerDrum()
            if (!viewRef.current.still) renderer.burst('note', placed.x + .5, 1.1, placed.z + .5, 2)
            say(`キツツキが きを ココココン！ ${description}`)
          } else if (placed.kind === 'tree' && dayPhase(world.clock) === 'evening') {
            say(`クワガタが きの みきを ゆっくり のぼっているよ。 ${description}`)
          } else if (placed.kind === 'palm' && dayPhase(world.clock) === 'morning') {
            playWhiteEyeSong()
            say(`ヤシの はに メジロが ちょこん。めの まわりが しろいよ。 ${description}`)
          } else if (placed.kind === 'palm' && dayPhase(world.clock) === 'day') {
            playCicadaCall()
            say(`ヤシの みきで セミが ミンミン。 ${description}`)
          } else if (placed.kind === 'palm' && dayPhase(world.clock) === 'evening') {
            say(`ヤシガニが おおきな はさみで みきを よじのぼるよ。 ${description}`)
          } else if (placed.kind === 'palm' && dayPhase(world.clock) === 'night') {
            say(`ヤモリが ヤシの みきを ぺたぺた。 ${description}`)
          } else if (placed.kind === 'bamboo' && dayPhase(world.clock) === 'morning') {
            playSparrowChirp()
            say(`たけの そばで スズメが チュンチュン。 ${description}`)
          } else if (placed.kind === 'bamboo' && dayPhase(world.clock) === 'day') {
            say(`えだに そっくり！ ナナフシが ゆらゆら。 ${description}`)
          } else if (placed.kind === 'bamboo' && dayPhase(world.clock) === 'evening') {
            playKatydidCall()
            say(`たけの はで ササキリが ジッ、ジッ、ジッ。 ${description}`)
          } else if (placed.kind === 'bamboo' && world.night) {
            playFlapSound()
            say(`たけの まわりを コウモリが ぱたぱた。 ${description}`)
          } else if (placed.kind === 'wheel') {
            if (placed.wheelStartedAt !== undefined && world.time < placed.wheelStartedAt + WHEEL_SPIN_SECONDS) {
              placed.wheelStartFrame = wheelFrame(placed, world.time, viewRef.current.still)
              delete placed.wheelStartedAt
              writeZoo(world)
              say('まわしぐるまが とまったよ')
              return
            }
            placed.wheelStartedAt = world.time
            say(`まわしぐるまが くるくる！ ${description}`)
          } else if (placed.kind === 'rock') {
            const previous = placed.pillbugRest
            const remaining = Math.max(0, (previous?.until ?? 0) - world.time)
            if (remaining > 0) {
              say('まだ まるまっているよ。そっと みてみよう')
              return
            }
            if (previous && world.time < previous.until + 2) {
              say('ダンゴムシが からだを のばして また あるきだしたよ')
              return
            }
            const walkingTime = world.time - (previous?.paused ?? 0)
            const phase = placed.seed + (viewRef.current.still ? 0 : walkingTime * .55)
            const x = placed.x + .5 + .43 * Math.cos(phase)
            const z = placed.z + .5 + .43 * Math.sin(phase)
            if (!viewRef.current.still) renderer.burst('spark', x, .18, z, 3, '#efdfad')
            placed.pillbugRest = { until: world.time + 2, paused: (previous?.paused ?? 0) + 2 }
            say(`ダンゴムシが くるんと まるまった！ ${description}`)
          } else say(description)
        }
      }
      return
    }
    // うんちは いつでも（かたづけモードでも）おそうじ できる。
    const poopHit = renderer.hitAt(px, py, 'poop')
    const poop = poopHit ? world.poops.find(p => p.id === poopHit.id) : poopAt(world, gx, gz)
    if (poop) {
      cleanPoop(world, poop)
      playCleanSound()
      renderer.burst('spark', poop.x, .2, poop.z, 4)
      say('ピカピカに なった！')
      return
    }
    const t = tabRef.current, p = pickRef.current
    if (t === 'remove') {
      const hit = renderer.hitAt(px, py, 'animal') ?? renderer.hitAt(px, py, 'object')
      const target = hit?.kind === 'animal' ? world.animals.find(a => a.id === hit.id) : null
      const obj = hit?.kind === 'object' ? world.objects.find(o => o.id === hit.id) : null
      let res: ReturnType<typeof removeAt> = target ? removeAnimal(world, target) : null
      if (!res && obj) { removeObject(world, obj); res = { kind: 'object', object: obj.kind } }
      if (!res) res = removeAt(world, gx, gz)
      if (!res) { playNoSound(); say('かたづけたい ものを タップしてね', true); return }
      playRemoveSound()
      renderer.burst('dust', gx, .2, gz, 8)
      say(res.kind === 'animal' ? `${speciesDef(res.species).name}を おうちに かえしたよ` : `${objectDef(res.object).name}を かたづけたよ`)
      if (target && infoIdRef.current === target.id) { infoIdRef.current = null; setInfo(null) }
      setHud(hudOf(world))
      writeZoo(world)
      return
    }
    if (p?.tab === 'animal') {
      const tx = Math.floor(gx), tz = Math.floor(gz)
      const check = checkAnimal(world, p.id, tx, tz)
      if (!check.ok) { playNoSound(); say(check.reason, true); return }
      const a = addAnimal(world, p.id, tx, tz)
      setArrivalId(a.id)
      playPlaceSound()
      playCry(p.id)
      renderer.burst('dust', a.x, .1, a.z, 8)
      const def = speciesDef(p.id)
      say(`${def.name}が きたよ！ すきな たべものは ${def.eats.map(foodName).join('と ')}。🐾で おせわできるよ`)
      setHud(hudOf(world))
      writeZoo(world)
      if (newSpeciesOnly || countSpecies(world, p.id) >= def.limit) setPick(null)
      return
    }
    if (p?.tab === 'object') {
      const size = objectDef(p.id).size
      const tx = Math.round(gx - size / 2), tz = Math.round(gz - size / 2)
      const check = checkObject(world, p.id, tx, tz)
      if (!check.ok) { playNoSound(); say(check.reason, true); return }
      const placed = addObject(world, p.id, tx, tz)
      for (const animal of world.animals) {
        if (speciesDef(animal.species).likes.includes(p.id) && nearHabitat(animal, placed)) {
          renderer.burst('heart', animal.x, .8 + animal.alt, animal.z, 2)
        }
      }
      playPlaceSound()
      renderer.burst('dust', tx + size / 2, .1, tz + size / 2, 10)
      const fans = SPECIES.filter(s => s.likes.includes(p.id) && (hud.counts[s.id] ?? 0) > 0).map(s => s.name)
      say(fans.length ? `${objectDef(p.id).name}を おいたよ。${fans.slice(0, 2).join('と ')}が よろこぶよ` : `${objectDef(p.id).name}を おいたよ`)
      setHud(hudOf(world))
      writeZoo(world)
      if (p.forAnimal) {
        setTab('animal')
        setPick({ tab: 'animal', id: p.forAnimal })
        hoverRef.current = null
        say(`${objectDef(p.id).name}が できたよ！ ${speciesDef(p.forAnimal).name}を おきたい ところを タップしてね`)
      } else if (countKind(world, p.id) >= objectDef(p.id).limit) setPick(null)
      return
    }
    if (p?.tab === 'food') {
      const check = checkFood(world, p.id, gx, gz)
      if (!check.ok) { playNoSound(); say(check.reason, true); return }
      dropFood(world, p.id, gx, gz)
      playDropSound()
      const fans = world.animals.filter(a => speciesDef(a.species).eats.includes(p.id) && a.state !== 'sleep')
      if (fans.length) say(`${foodName(p.id)}だ！ ${[...new Set(fans.map(a => speciesDef(a.species).name))].slice(0, 2).join('と ')}が くるよ`)
      return
    }
    // なにも えらんで いない ときは どうぶつを さわる。
    const a = tappedAnimal(px, py, gx, gz)
    if (a) {
      const watchingMeal = a.state === 'eat' || a.state === 'toFood'
      if (!watchingMeal) pokeAnimal(world, a)
      setArrivalId(null)
      infoIdRef.current = a.id
      const def = speciesDef(a.species)
      setInfo(animalInfo(world, a))
      if (watchingMeal) say(`${def.name}は ${activityLabel(a)}`)
      else if (a.state === 'sleep') say(`${def.name}は ねているよ。しーっ`)
      else say(`${def.name}「${def.act}」`)
    } else {
      infoIdRef.current = null
      setInfo(null)
    }
  }

  function visitNextAnimal() {
    const animals = worldRef.current.animals
    if (!animals.length) return
    const current = animals.findIndex(a => a.id === infoIdRef.current)
    visitAnimal(animals[(current + 1) % animals.length])
  }

  function visitHungryAnimal() {
    const world = worldRef.current
    const waiting = world.animals.filter(a => a.hunger > .7 && a.state !== 'sleep' && a.state !== 'eat' && a.state !== 'toFood'
      && !world.foods.some(f => f.recipient === a.id || f.eater === a.id))
    const hungriest = waiting.sort((a, b) => b.hunger - a.hunger)[0]
    if (!hungriest) {
      say('いま えさを まっている こは いないよ')
      return
    }
    visitAnimal(hungriest)
    infoHeadingRef.current?.focus()
  }

  function visitAnimal(next: Animal) {
    setArrivalId(null)
    playTapSound()
    setTab(null)
    setPick(null)
    hoverRef.current = null
    infoIdRef.current = next.id
    setInfo(animalInfo(worldRef.current, next))
  }

  function callBird() {
    const world = worldRef.current
    const bird = world.animals.find(a => a.id === infoIdRef.current)
    if (!bird) return
    const result = inviteToPerch(world, bird)
    if (!result.ok) { playNoSound(); say(result.reason, true); return }
    playTapSound()
    setInfo(animalInfo(world, bird))
    say('とまりぎへ とんでいくよ')
    writeZoo(world)
  }

  function feedAnimal(animal: Animal, food: FoodKind) {
    const world = worldRef.current
    const result = offerFood(world, animal.id, food)
    if (!result.ok) { playNoSound(); say(result.reason, true); return }
    playDropSound()
    if (infoIdRef.current === animal.id) setInfo(animalInfo(world, animal))
    say(`${individualName(world, animal)}の そばに ${foodName(food)}を おいたよ`)
    writeZoo(world)
  }

  function care(food?: FoodKind) {
    primeAudio()
    const world = worldRef.current
    const animal = world.animals.find(a => a.id === infoIdRef.current)
    if (!animal) { infoIdRef.current = null; setInfo(null); return }
    const def = speciesDef(animal.species)
    if (food) {
      feedAnimal(animal, food)
      return
    } else {
      pokeAnimal(world, animal)
      playTapSound()
      if (animal.state !== 'sleep') renderer.burst('heart', animal.x, 1 + animal.alt, animal.z, 3)
      say(animal.state === 'sleep' ? `${def.name}は ねているよ。しーっ` : `${def.name}「${def.act}」`)
    }
    setInfo(current => current ? { ...current, mood: animal.mood, hunger: animal.hunger, activity: activityLabel(animal) } : null)
    writeZoo(world)
  }

  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()
    primeAudio()
    const [px, py] = logical(event)
    const view = viewRef.current
    pointer.current = { id: event.pointerId, x: px, y: py, moved: false, panX: view.panX, panY: view.panY, touch: event.pointerType !== 'mouse' }
    updateHover(px, py)
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const [px, py] = logical(event)
    const ptr = pointer.current
    if (ptr.id !== event.pointerId) {
      if (event.pointerType === 'mouse') updateHover(px, py)
      return
    }
    const dist = Math.hypot(px - ptr.x, py - ptr.y) * scaleRef.current / Math.min(3, window.devicePixelRatio || 1)
    const placing = !!pickRef.current || tabRef.current === 'remove'
    if (dist > 10) ptr.moved = true
    if (placing) { updateHover(px, py); return }
    if (ptr.moved) {
      const view = viewRef.current
      view.panX = ptr.panX + (px - ptr.x)
      view.panY = ptr.panY + (py - ptr.y)
      clampPan(view)
    }
  }

  function up(event: PointerEvent<HTMLCanvasElement>) {
    const ptr = pointer.current
    if (ptr.id !== event.pointerId) return
    ptr.id = null
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    const [px, py] = logical(event)
    const placing = !!pickRef.current || tabRef.current === 'remove'
    if (!ptr.moved || placing) act(px, py)
    if (ptr.touch) hoverRef.current = null
    else updateHover(px, py)
  }

  function cancel(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current.id !== event.pointerId) return
    pointer.current.id = null
    hoverRef.current = null
  }

  function chooseTab(next: Tab, missingSpecies = false) {
    playTapSound()
    setSpeciesQuery('')
    setHasFavoriteOnly(false)
    setTraits(allSpecies)
    setNewSpeciesOnly(missingSpecies)
    const same = tab === next && !missingSpecies
    setTab(same ? null : next)
    setPick(null)
    hoverRef.current = null
    if (!same && next === 'remove') say('かたづけたい どうぶつや ものを タップしてね')
    if (!same && next === 'food') say('えさを えらんで、なげたい ところを タップしてね')
  }

  function objectLimitMessage(kind: ObjectKind) {
    const def = objectDef(kind)
    if ((hud.counts[kind] ?? 0) >= def.limit) return `${def.name}は ${def.limit}こ までだよ`
    return hud.objects >= MAX_OBJECTS ? `ものは ぜんぶで ${MAX_OBJECTS}こ までだよ` : null
  }

  function chooseFavoriteObject(kind: ObjectKind, forAnimal?: SpeciesId) {
    primeAudio()
    const full = objectLimitMessage(kind)
    if (full) { playNoSound(); say(full, true); return }
    playTapSound()
    infoIdRef.current = null
    setInfo(null)
    hoverRef.current = null
    if (!objectFans(kind)) setFavoritesOnly(false)
    setTab('object')
    setPick({ tab: 'object', id: kind, forAnimal })
    say(forAnimal ? `${objectDef(kind).name}を おきたい ところを タップしてね` : `${objectDef(kind).name}を どうぶつの そば（2マス いない）に おくと もっと よろこぶよ`)
  }

  function objectFans(kind: ObjectKind) {
    return SPECIES.filter(s => s.likes.includes(kind) && hud.counts[s.id] > 0).map(s => s.name).join('・')
  }

  function choose(p: Exclude<Pick, null>, full: string | null) {
    primeAudio()
    if (full) { playNoSound(); say(full, true); return }
    playTapSound()
    const same = pick && pick.tab === p.tab && pick.id === p.id
    setPick(same ? null : p)
    if (!same) {
      if (p.tab === 'animal') {
        const def = speciesDef(p.id)
        say(def.needsPond && !countKind(worldRef.current, 'pond') ? `${def.name}には いけが いるよ。さきに いけを つくってね` : `${def.name}を おきたい ところを タップしてね`)
      } else if (p.tab === 'object') {
        const fans = objectFans(p.id)
        const name = objectDef(p.id).name
        say(fans ? `${name}が すきな なかま：${fans}。そばに おいてみてね` : `${name}を おきたい ところを タップしてね`)
      } else {
        const fans = SPECIES.filter(s => s.eats.includes(p.id) && (hud.counts[s.id] ?? 0) > 0)
        const names = fans.slice(0, 2).map(s => s.name).join('と ')
        say(names ? `${foodName(p.id)}は ${names}の こうぶつ！ なげたい ところを タップしてね` : `${foodName(p.id)}を たべる どうぶつは まだ いないよ`)
      }
    }
  }

  function rotate(dir: 1 | -1) {
    if (spinRef.current) return
    playSpinSound()
    hoverRef.current = null
    if (viewRef.current.still) viewRef.current.rot = (viewRef.current.rot + dir + 4) % 4
    else spinRef.current = { t: 0, dir, switched: false }
  }

  function toggleZoom() {
    playTapSound()
    const view = viewRef.current
    // ズームの 中心を たもつ。
    view.panX = zoom ? view.panX / 2 : view.panX * 2
    view.panY = zoom ? view.panY / 2 : view.panY * 2
    setZoom(z => (z ? 0 : 1))
  }

  function chooseTime(phase: keyof typeof PHASE_LABEL) {
    playTapSound()
    const world = worldRef.current
    setWorldClock(world, PHASE_CLOCK[phase])
    setHud(hudOf(world))
    writeZoo(world)
  }

  const world = worldRef.current
  const speciesCount = SPECIES.filter(s => hud.counts[s.id] > 0).length
  const searchTerms = searchableName(rosterQuery).split(/\s+/).filter(Boolean)
  const rosterAnimals = world.animals.filter(a => {
    if (awakeOnly && a.state === 'sleep') return false
    if (hungryOnly && !hud.hungry.includes(a.id)) return false
    return matchesAnimalSearch(searchTerms, speciesDef(a.species), individualName(world, a), activityLabel(a))
  })
  const arrival = world.animals.find(a => a.id === arrivalId)
  const foodRecipients = pick?.tab === 'food'
    ? world.animals.filter(a => speciesDef(a.species).eats.includes(pick.id))
      .sort((a, b) => Number(a.state === 'sleep') - Number(b.state === 'sleep')
        || Number(hud.hungry.includes(b.id)) - Number(hud.hungry.includes(a.id)))
    : []
  const preparingFor = pick?.tab === 'object' ? pick.forAnimal : undefined
  const preview = pick?.tab === 'animal' ? speciesDef(pick.id) : null
  const speciesTerms = searchableName(speciesQuery).split(/\s+/).filter(Boolean)
  const hasFavorite = (s: ReturnType<typeof speciesDef>) => s.likes.some(kind => hud.counts[kind] > 0)
  const trayItems = tab === 'animal' ? SPECIES.filter(s => {
    if (hasFavoriteOnly && !hasFavorite(s)) return false
    if (newSpeciesOnly && hud.counts[s.id]) return false
    if (!traitFilters.every(({ key }) => !traits[key] || s[key])) return false
    return matchesAnimalSearch(speciesTerms, s)
  }).map(s => {
    const n = hud.counts[s.id] ?? 0
    const full = n >= s.limit ? `${s.name}は ${s.limit}${counter(s.id)} までだよ` : hud.animals >= MAX_ANIMALS ? `どうぶつは ぜんぶで ${MAX_ANIMALS}とう までだよ` : null
    return { key: s.id, name: s.name, icon: icons[`animal:${s.id}`], badge: `${n}/${s.limit}`, full, active: pick?.tab === 'animal' && pick.id === s.id, onClick: () => choose({ tab: 'animal', id: s.id }, full), note: s.needsPond ? 'いけ' : null }
  }) : tab === 'object' ? OBJECTS.map(o => {
    const n = hud.counts[o.kind] ?? 0
    const full = objectLimitMessage(o.kind)
    const fans = objectFans(o.kind)
    return { key: o.kind, name: o.name, icon: icons[`object:${o.kind}`], badge: `${n}/${o.limit}`, full, active: pick?.tab === 'object' && pick.id === o.kind, onClick: () => choose({ tab: 'object', id: o.kind }, full), note: fans ? `${fans}が すき` : null }
  }).filter(item => !favoritesOnly || item.note) : tab === 'food' ? FOODS.map(f => ({
    key: f.kind, name: f.name, icon: icons[`food:${f.kind}`], badge: null, full: null, active: pick?.tab === 'food' && pick.id === f.kind,
    onClick: () => choose({ tab: 'food', id: f.kind }, null), note: world.animals.some(a => speciesDef(a.species).eats.includes(f.kind)) ? 'たべるこ あり' : null,
  })).filter(item => !edibleOnly || item.note) : []

  const tabs: { id: Tab; label: string; mark: string }[] = [
    { id: 'animal', label: 'どうぶつ', mark: '🐾' },
    { id: 'object', label: 'もの', mark: '🌳' },
    { id: 'food', label: 'えさ', mark: '🍖' },
    { id: 'remove', label: 'かたづけ', mark: '🧹' },
  ]

  return <GamePlaySurface><main className={styles.play} data-night={night || undefined}>
    <h1 className={styles.srOnly}>{TITLE}</h1>
    <canvas ref={canvasRef} className={styles.canvas} tabIndex={0} data-tool={tab ?? 'look'}
      aria-label={hidden ? 'どうぶつえん。どうぶつや ものを タップして、ようすを みてみよう' : 'どうぶつえん。したの ボタンで どうぶつや ものを えらんで、おきたい ところを タップしてね。どうぶつを タップすると ようすが わかるよ'}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}
      onPointerLeave={e => { if (e.pointerType === 'mouse' && pointer.current.id === null) hoverRef.current = null }}
      onWheel={e => { if ((e.deltaY < 0 && !zoom) || (e.deltaY > 0 && zoom)) toggleZoom() }} />
    <GameBackButton onBack={() => { writeZoo(world); onExit() }} />

    {!hidden && <div className={`${styles.window} ${styles.status}`}>
      <span className={styles.stars} aria-label={`にんき ほし ${hud.stars}`}>
        {Array.from({ length: 5 }, (_, i) => <span key={i} className={i < hud.stars ? styles.starOn : styles.starOff} aria-hidden="true">★</span>)}
      </span>
      <button type="button" className={styles.visit} disabled={!hud.animals} onClick={() => arrival ? visitAnimal(arrival) : visitNextAnimal()}
        aria-description={arrival ? `あたらしい なかま：${individualName(world, arrival)}` : undefined}
        aria-label={`どうぶつの ようすを みる（${hud.animals} / ${MAX_ANIMALS}）`}>🐾{hud.animals}<small>/{MAX_ANIMALS}</small></button>
      <button type="button" className={styles.visit} onClick={() => {
        infoIdRef.current = null
        setInfo(null)
        chooseTab('animal', true)
      }} aria-label={`いまは ${speciesCount}しゅるい。まだ いない しゅるいを さがす`}>
        {speciesCount}<small>しゅるい</small>
      </button>
      <span aria-label={`もの ${hud.objects} / ${MAX_OBJECTS}`}>🌳{hud.objects}<small>/{MAX_OBJECTS}</small></span>
    </div>}

    <div className={styles.corner}>
      <button type="button" className={`${styles.window} ${styles.iconButton}`} onClick={() => chooseTime(world.night ? 'morning' : 'night')} aria-label={`いまは ${PHASE_LABEL[hud.phase]}。${hud.phase === 'night' ? 'あさ' : 'よる'}に する`}>
        <span aria-hidden="true" className={hud.phase === 'night' ? styles.moon : styles.sun}>{PHASE_ICON[hud.phase]}</span>
        <small>{PHASE_LABEL[hud.phase]}</small>
      </button>
      <button type="button" className={`${styles.window} ${styles.iconButton}`} onClick={() => rotate(1)} aria-label="まわす">
        <span aria-hidden="true">↻</span><small>まわす</small>
      </button>
      <button type="button" className={`${styles.window} ${styles.iconButton}`} onClick={toggleZoom} aria-pressed={zoom === 1} aria-label={zoom ? 'ひく' : 'ちかく'}>
        <span aria-hidden="true">{zoom ? '－' : '＋'}</span><small>{zoom ? 'ひく' : 'ちかく'}</small>
      </button>
      <button type="button" className={`${styles.window} ${styles.iconButton}`} onClick={onMusic} aria-pressed={music} aria-label={music ? 'おんがくを けす' : 'おんがくを ながす'}>
        <span aria-hidden="true">{music ? '♪' : '×'}</span><small>おと</small>
      </button>
      <button type="button" className={`${styles.window} ${styles.iconButton}`} onClick={() => { setHidden(h => !h); infoIdRef.current = null; setInfo(null); setTab(null); setPick(null); hoverRef.current = null }} aria-pressed={hidden} aria-label={hidden ? 'ボタンを だす' : 'ながめる'}>
        <span aria-hidden="true">{hidden ? '◎' : '◉'}</span><small>{hidden ? 'もどす' : 'みるだけ'}</small>
      </button>
    </div>

    {hidden && <label className={`${styles.window} ${styles.observationTime}`}>かんさつする じかん
      <select value={hud.phase} onChange={event => chooseTime(event.target.value as keyof typeof PHASE_LABEL)}>
        {Object.entries(PHASE_LABEL).map(([phase, label]) => <option key={phase} value={phase}>{label}</option>)}
      </select>
    </label>}
    {!hidden && <nav className={styles.dock} aria-label="どうぐ">
      {pick?.tab === 'food' && foodRecipients.length > 0 &&
        <select className={styles.recipient} aria-label={`${foodName(pick.id)}を あげる どうぶつ`} value="" onChange={event => {
          const animal = world.animals.find(a => a.id === Number(event.target.value))
          if (animal) { primeAudio(); feedAnimal(animal, pick.id) }
        }}>
          <option value="" disabled>だれに あげる？</option>
          {foodRecipients.map(a =>
            <option key={a.id} value={a.id} disabled={a.state === 'sleep'}>
              {individualName(world, a)}{a.state === 'sleep' ? '（すやすや）' : hud.hungry.includes(a.id) ? '（ぺこぺこ）' : ''}
            </option>)}
        </select>}
      {preparingFor && <div className={`${styles.window} ${styles.animalPreview}`}>
        <button type="button" onClick={() => {
          setTab('animal')
          hoverRef.current = null
          choose({ tab: 'animal', id: preparingFor }, null)
        }}>{speciesDef(preparingFor).name}に もどる</button>
      </div>}
      {preview && <div className={`${styles.window} ${styles.animalPreview}`} aria-label={`${preview.name}の すきなもの`}>
        <span>しぐさ {preview.act}</span>
        <button type="button" onClick={() => {
          primeAudio()
          playCry(preview.id)
        }}>こえを きく</button>
        <span>えさ {preview.eats.map(foodName).join('・')}</span>
        <span>すきなもの {preview.likes.map(kind => objectDef(kind).name + (hud.counts[kind] > 0 ? '（えんに あるよ）' : '')).join('・')}</span>
        {(!preview.needsPond || hud.counts.pond > 0) && preview.likes.some(kind => !hud.counts[kind]) &&
          <select aria-label="すきなものを さきに おく" value="" onChange={event => {
            const kind = preview.likes.find(kind => kind === event.target.value)
            if (kind) chooseFavoriteObject(kind, preview.id)
          }}>
            <option value="">すきなものを さきに おく</option>
            {preview.likes.filter(kind => !hud.counts[kind]).map(kind =>
              <option key={kind} value={kind}>{objectDef(kind).name}</option>)}
          </select>}
        {preview.nocturnal && <span>ひるは すやすや。よるに おきるよ</span>}
        {Boolean(preview.nocturnal) !== world.night && <button type="button" onClick={() => chooseTime(preview.nocturnal ? 'night' : 'morning')}>
          {preview.nocturnal ? 'よる' : 'あさ'}に むかえる じゅんび
        </button>}
        {preview.needsPond && !hud.counts.pond && <button type="button" onClick={() => chooseFavoriteObject('pond', preview.id)}>いけを つくる</button>}
      </div>}
      {tab && tab !== 'remove' && <div className={`${styles.window} ${styles.tray}`} role="group" aria-label={tabs.find(t => t.id === tab)?.label}>
        {tab === 'animal' && <input className={styles.speciesSearch} type="search" aria-label="むかえる どうぶつを さがす" aria-description="なまえや えさ、すきな もの、しぐさを スペースで くぎって さがせるよ" placeholder="なまえ・えさ・もの・しぐさ" value={speciesQuery}
          onChange={event => { setSpeciesQuery(event.target.value); setPick(null); hoverRef.current = null }} />}
        {tab === 'animal' && <label className={styles.traitFilter}>
          <input type="checkbox" checked={newSpeciesOnly} onChange={event => {
            setNewSpeciesOnly(event.target.checked)
            if (event.target.checked && pick?.tab === 'animal' && hud.counts[pick.id]) {
              setPick(null)
              hoverRef.current = null
            }
          }} />まだ いない しゅるい
        </label>}
        {tab === 'animal' && <label className={styles.traitFilter}>
          <input type="checkbox" checked={hasFavoriteOnly} onChange={event => {
            setHasFavoriteOnly(event.target.checked)
            if (event.target.checked && preview && !hasFavorite(preview)) {
              setPick(null)
              hoverRef.current = null
            }
          }} />すきな ものが えんに ある こ
        </label>}
        {tab === 'animal' && traitFilters.map(({ key: trait, label }) =>
          <label key={trait} className={styles.traitFilter}>
            <input type="checkbox" checked={traits[trait]} onChange={event => {
              const checked = event.target.checked
              setTraits(previous => ({ ...previous, [trait]: checked }))
              if (checked && pick?.tab === 'animal' && !speciesDef(pick.id)[trait]) {
                setPick(null)
                hoverRef.current = null
              }
            }} />{label}
          </label>)}
        {tab === 'object' && <label className={styles.traitFilter}>
          <input type="checkbox" checked={favoritesOnly} onChange={event => {
            setFavoritesOnly(event.target.checked)
            if (event.target.checked && pick?.tab === 'object' && !objectFans(pick.id)) {
              setPick(null)
              hoverRef.current = null
            }
          }} />すきな こが いる ものだけ
        </label>}
        {tab === 'food' && <label className={styles.traitFilter}>
          <input type="checkbox" checked={edibleOnly} onChange={event => {
            setEdibleOnly(event.target.checked)
            if (event.target.checked && pick?.tab === 'food' && !foodRecipients.length) {
              setPick(null)
              hoverRef.current = null
            }
          }} />たべる こが いる えさだけ
        </label>}
        {!trayItems.length && <span>みつからなかったよ</span>}
        {trayItems.map(item => <button key={item.key} type="button" className={styles.item} data-active={item.active || undefined} data-full={item.full ? true : undefined}
          aria-pressed={item.active} aria-description={item.note ?? undefined} aria-label={`${item.name}${item.badge ? ` ${item.badge}` : ''}${item.full ? ' いっぱい' : ''}`} onClick={item.onClick}>
          <span className={styles.itemIcon}>{item.icon ? <img src={item.icon} alt="" /> : <span aria-hidden="true">{item.name.slice(0, 1)}</span>}</span>
          <span className={styles.itemName}>{item.name}</span>
          {item.badge && <span className={styles.badge}>{item.badge}</span>}
          {item.note && <span className={styles.note} aria-hidden="true">{tab === 'animal' ? '💧' : 'すき'}</span>}
        </button>)}
      </div>}
      <div className={styles.tabs}>
        {tabs.map(t => <button key={t.id} type="button" className={`${styles.window} ${styles.tab}`} data-active={tab === t.id || undefined} aria-pressed={tab === t.id} onClick={() => chooseTab(t.id)}>
          <span aria-hidden="true">{t.mark}</span>{t.label}
        </button>)}
      </div>
    </nav>}

    {message && <div key={message.id} className={`${styles.window} ${styles.message}`} data-bad={message.bad || undefined} role="status">{message.text}</div>}

    {info && !hidden && <aside className={`${styles.window} ${styles.info}`} aria-label={`${info.name}の ようす`}>
      <button type="button" className={styles.close} aria-label="とじる" onClick={() => { infoIdRef.current = null; setInfo(null) }}>×</button>
      <h2 ref={infoHeadingRef} tabIndex={-1}>{info.name} <small>{info.activity}</small></h2>
      <dl>
        <dt>{info.wakePhase ? 'おきたら あげる えさ' : 'えさを あげる'}</dt>
        <dd className={styles.chips}>{info.eats.map(f => <button type="button" key={f} disabled={!!info.wakePhase} onClick={() => care(f)} aria-label={`${foodName(f)}を あげる`}>{icons[`food:${f}`] && <img src={icons[`food:${f}`]} alt="" />}{foodName(f)}</button>)}</dd>
        {info.pendingFood && <><dt>とどけた えさ</dt><dd>{info.pendingFood}</dd></>}
        <dt>すきな もの</dt>
        <dd className={styles.chips}>{info.likes.map(o => <button type="button" key={o} onClick={() => chooseFavoriteObject(o)} aria-label={`${objectDef(o).name}を おく`}>{icons[`object:${o}`] && <img src={icons[`object:${o}`]} alt="" />}{objectDef(o).name}</button>)}</dd>
        <dt>そばに ある すきなもの</dt>
        <dd>{info.nearbyFavorites || 'いまは ないよ'}</dd>
        <dt>おなか</dt>
        <dd>{info.hunger > .7 ? 'ぺこぺこ' : info.hunger > .4 ? 'ふつう' : 'いっぱい'}<span className={styles.meter} aria-hidden="true"><i style={{ width: `${Math.round((1 - info.hunger) * 100)}%` }} data-low={info.hunger > .7 || undefined} /></span></dd>
        <dt>ごきげん</dt>
        <dd className={styles.hearts} aria-label={`ごきげん ${Math.round(info.mood * 5)} / 5`}>{Array.from({ length: 5 }, (_, i) => <span key={i} data-on={i < Math.round(info.mood * 5) || undefined} aria-hidden="true">♥</span>)}</dd>
      </dl>
      <div className={styles.care}>
        <button type="button" onClick={() => care()}>♡ なでる</button>
        {info.wakePhase && (info.wakePhase === 'night') !== world.night &&
          <button type="button" onClick={() => chooseTime(info.wakePhase!)}>{PHASE_LABEL[info.wakePhase]}に あいにいく</button>}
        {info.flies && <button type="button" disabled={!!info.wakePhase} onClick={callBird}>とまりぎに よぶ</button>}
        {hud.animals > 1 && <button type="button" onClick={visitHungryAnimal}>ぺこぺこの こを さがす</button>}
        {hud.animals > 1 && <button type="button" onClick={visitNextAnimal}>つぎの どうぶつ →</button>}
      </div>
      {info.playHint && <details key={`hint-${info.id}`} className={styles.roster}>
        <summary>あそびの ヒント</summary>
        <p>{info.playHint}</p>
      </details>}
      <details key={info.id} className={styles.roster}>
        <summary>なまえを つける</summary>
        <form className={styles.naming} onSubmit={event => {
          event.preventDefault()
          const animal = world.animals.find(a => a.id === info.id)
          if (!animal) return
          const input = event.currentTarget.elements.namedItem('nickname') as HTMLInputElement
          animal.nickname = input.value.trim() || undefined
          input.value = animal.nickname ?? ''
          setInfo(animalInfo(world, animal))
          writeZoo(world)
          const details = event.currentTarget.closest('details')
          if (details) details.open = false
          infoHeadingRef.current?.focus()
        }}>
          <input name="nickname" aria-label="どうぶつの なまえ" maxLength={16} defaultValue={world.animals.find(a => a.id === info.id)?.nickname ?? ''} />
          <button type="submit">きめる</button>
        </form>
      </details>
      {hud.animals > 1 && <details className={styles.roster} onToggle={event => {
        if (!event.currentTarget.open) {
          setRosterQuery('')
          setHungryOnly(false)
          setAwakeOnly(false)
        }
      }}>
        <summary>えんの なかま（{speciesCount}しゅるい）</summary>
        <label className={styles.rosterSearch}>なまえ・えさ・もの・しぐさで さがす
          <input type="search" placeholder="れい：もこ もぐもぐ" value={rosterQuery} onChange={event => setRosterQuery(event.target.value)} />
        </label>
        <label><input type="checkbox" checked={awakeOnly} onChange={event => setAwakeOnly(event.target.checked)} />おきている こだけ</label>
        <label><input type="checkbox" checked={hungryOnly} onChange={event => setHungryOnly(event.target.checked)} />ぺこぺこの こだけ</label>
        {!rosterAnimals.length && <p>{hungryOnly && !hud.hungry.length ? 'ぺこぺこの こは いないよ' : 'みつからなかったよ'}</p>}
        <div className={styles.chips}>
          {rosterAnimals.map(animal => <button key={animal.id} type="button" aria-pressed={animal.id === info.id}
            aria-description={animal.state === 'sleep' ? undefined : activityLabel(animal)}
            onClick={event => {
              visitAnimal(animal)
              const roster = event.currentTarget.closest('details')
              if (roster) roster.open = false
              infoHeadingRef.current?.focus()
            }}>
            {icons[`animal:${animal.species}`] && <img src={icons[`animal:${animal.species}`]} alt="" />}
            {individualName(world, animal)}<small aria-hidden={animal.state !== 'sleep'}>{activityLabel(animal)}</small>{hud.hungry.includes(animal.id) && <small>ぺこぺこ</small>}
          </button>)}
        </div>
      </details>}
    </aside>}
  </main></GamePlaySurface>
}

// ---------------- タイトル ----------------

function TitleScreen({ hasSave, music, onMusic, onStart }: { hasSave: boolean; music: boolean; onMusic: () => void; onStart: (mode: 'continue' | 'starter' | 'empty') => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [confirmNew, setConfirmNew] = useState<null | 'starter' | 'empty'>(null)

  // うしろで どうぶつえんが ゆっくり まわる。
  useEffect(() => {
    const canvas = canvasRef.current
    let ctx: CanvasRenderingContext2D | null = null
    try { ctx = canvas?.getContext('2d') ?? null } catch { ctx = null }
    if (!canvas || !ctx) return undefined
    const world = starterZoo()
    const renderer = new ZooRenderer()
    let size = fitCanvas(canvas, 0)
    const view: View = { w: size.w, h: size.h, rot: 0, panX: 0, panY: 22, time: 0, squash: 1, still: reducedMotion() }
    const measure = () => { size = fitCanvas(canvas, 0); view.w = size.w; view.h = size.h }
    window.addEventListener('resize', measure)
    let frame = 0, previous = 0
    const tick = (now: number) => {
      const dt = previous ? Math.min(.1, (now - previous) / 1000) : 0
      previous = now
      frame = requestAnimationFrame(tick)
      if (document.hidden) return
      view.time += dt
      stepWorld(world, dt)
      drainEvents(world)
      world.clock = .3
      renderer.draw(ctx!, world, view, null, dt, size.scale)
      if (view.still) cancelAnimationFrame(frame)
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', measure) }
  }, [])

  return <main className={styles.title}>
    <canvas ref={canvasRef} className={styles.titleCanvas} aria-hidden="true" />
    <GameBackButton to="/" />
    <button type="button" className={`${styles.window} ${styles.titleMusic}`} onClick={onMusic} aria-pressed={music} aria-label={music ? 'おんがくを けす' : 'おんがくを ながす'}>
      {music ? '♪ おんがく' : '× おんがく'}
    </button>
    <div className={styles.titleInner}>
      <header className={styles.logo}>
        <p className={styles.logoSub}>〜 じぶんだけの どうぶつえんを つくろう 〜</p>
        <h1>{TITLE}</h1>
      </header>
      {confirmNew ? <div className={`${styles.window} ${styles.menu}`} role="group" aria-label="はじめから つくる">
        <p className={styles.menuNote}>いまの どうぶつえんは きえちゃうけど いい？</p>
        <button type="button" className={styles.menuButton} autoFocus onClick={() => onStart(confirmNew)}>▶ はい、あたらしく つくる</button>
        <button type="button" className={styles.menuButton} onClick={() => setConfirmNew(null)}>▶ やめる</button>
      </div> : <div className={`${styles.window} ${styles.menu}`} role="group" aria-label="メニュー">
        {hasSave && <button type="button" className={styles.menuButton} autoFocus onClick={() => onStart('continue')}>▶ つづきから</button>}
        <button type="button" className={styles.menuButton} autoFocus={!hasSave} onClick={() => (hasSave ? setConfirmNew('starter') : onStart('starter'))}>▶ どうぶつと はじめる</button>
        <button type="button" className={styles.menuButton} onClick={() => (hasSave ? setConfirmNew('empty') : onStart('empty'))}>▶ まっさらから つくる</button>
      </div>}
    </div>
  </main>
}

function OrientationGuide() {
  return <main className={styles.rotate}>
    <GameBackButton to="/" />
    <section className={styles.rotateCard} aria-label="横向きであそぶ案内">
      <span className={styles.rotateIcon} aria-hidden="true">↻</span>
      <h1>{TITLE}</h1>
      <p className={styles.rotateLead}>よこにして あそんでね</p>
      <p>スマホを よこむきに すると<br />ひろい どうぶつえんを つくれるよ</p>
    </section>
  </main>
}

export default function DotZooPlay() {
  const portrait = usePortraitPhone()
  const [world, setWorld] = useState<World | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [music, setMusic] = useState(() => readMusic())
  const [hasSave, setHasSave] = useState(() => readZoo() !== null)
  const toggleMusic = () => setMusic(m => { writeMusic(!m); if (!m) primeAudio(); return !m })

  function start(mode: 'continue' | 'starter' | 'empty') {
    primeAudio()
    let next: World | null = null
    if (mode === 'continue') next = readZoo()
    if (!next && mode !== 'empty') { clearZoo(); next = starterZoo() }
    if (!next) { clearZoo(); next = createWorld(Date.now() & 0xffff) }
    writeZoo(next)
    setAttempt(a => a + 1)
    setWorld(next)
  }

  if (portrait) return <OrientationGuide />
  if (!world) return <TitleScreen hasSave={hasSave} music={music} onMusic={toggleMusic} onStart={start} />
  return <Zoo key={attempt} initial={world} music={music} onMusic={toggleMusic} onExit={() => { setHasSave(readZoo() !== null); setWorld(null) }} />
}
