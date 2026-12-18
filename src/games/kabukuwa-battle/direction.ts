import { DT, type Battle, type BattleEvent, type Fighter } from './battle'
import { add, burst, type Fx } from './fx'
import { edgeRoom, groundHeight, hasGround } from './stages'

/** 停止とスローを順に消費する。同じ瞬間のカットインと大技は長い方だけを使う。 */
export class BattleClock {
  stop = 0
  slow = 0

  constructor(readonly calm: boolean) {}

  emphasize(stop: number, slow = 0, cutIn = false) {
    if (!this.calm || cutIn) this.stop = Math.max(this.stop, stop)
    if (!this.calm) this.slow = Math.max(this.slow, slow)
  }

  advance(dt: number) {
    const frozen = Math.min(dt, this.stop)
    this.stop -= frozen
    const moving = dt - frozen
    const slowed = Math.min(moving, this.slow)
    this.slow -= slowed
    return moving - slowed * .65
  }
}

export function atEdge(b: Battle, f: Fighter) {
  return f.state === 'clash' && edgeRoom(b.stage, f.u, f.v) < 16
}

export function pressure(b: Battle, f: Fighter) {
  return Math.max(-1, Math.min(1, b.pushRun * (f.side ? -4 : 4)))
}

type Mark = { u: number; v: number; z: number; du: number; dv: number; deep: boolean }
export type Cue = 'step' | 'snap' | 'creak' | 'pulse' | 'wings' | 'rustle'

/** 1試合だけの演出。戦闘と同じ固定ステップで足跡を刻み、戦闘用の乱数は使わない。 */
export class Direction {
  marks: Mark[] = []
  private peak = [0, 0]
  shake = 0
  recoil = 0
  scare = 0
  grass = 0
  private beat = 0
  private scrape = 0
  private lastTrail = [0, 0]
  private landed = false

  private mark(b: Battle, f: Fighter, deep: boolean) {
    const c = Math.cos(f.heading), s = Math.sin(f.heading)
    for (const side of [-1, 1]) {
      const offset = side * (deep ? 1.5 : b.stage === 'branch' ? 3 : f.rear * .54)
      const length = deep ? 8 : 4
      const u = f.u - s * offset, v = f.v + c * offset
      const du = c * length, dv = s * length
      if (!hasGround(b.stage, u, v) || !hasGround(b.stage, u + du, v + dv)) continue
      this.marks.push({ u, v, z: groundHeight(b.stage, v), du, dv, deep })
      if (this.marks.length > 96) this.marks.shift()
    }
  }

  impact(b: Battle, e: BattleEvent, fx: Fx, clock: BattleClock) {
    if (e.type === 'clash') clock.emphasize(.08)
    if (e.type === 'hit') {
      const target = b.f[1 - e.side]
      const toss = target.state === 'thrown' && (e.big || target.vz >= 110 || e.move === 'utchari' || e.move === 'toss')
      const hold = target.state === 'thrown' && b.f[e.side].sp.id === 'hercules'
      clock.emphasize(e.big || hold || e.move === 'utchari' ? .16 : 0, toss || hold ? .4 : 0)
    }
    const force = e.type === 'land' ? Math.min(1, .25 + this.peak[e.side] / 48) : 0
    if (e.type === 'land' || e.type === 'cling') this.peak[e.side] = 0
    if (fx.calm) return force
    if (e.type === 'clash' || e.type === 'hit' || e.type === 'land') {
      const power = e.type === 'land' ? force : e.type === 'clash' ? .52
        : e.big || b.f[e.side].sp.id === 'caucasus' ? 1 : .38
      this.shake = Math.max(this.shake, power)
      this.scare = 1
      if (e.type === 'clash') {
        this.recoil = 1
        for (const f of b.f) burst(fx, 'chip', f.u, f.v, f.z, 4, ['#c18a48', '#f5d68a'], 49, .34, 12)
      }
      if (e.type === 'hit') this.mark(b, b.f[1 - e.side], true)
      const z = groundHeight(b.stage, e.v)
      burst(fx, 'chip', e.u, e.v, z, Math.ceil(12 * power), ['#783d20', '#f9cd82', '#ad6531'], 64, .46, 27)
      if (e.type === 'clash') burst(fx, 'sap', e.u, e.v, z + 2, 5, ['#e07e17', '#ffba26'], 44, .48, 23)
      if (e.type === 'land' || (e.type === 'hit' && (e.move === 'charge' || power === 1))) {
        burst(fx, 'leaf', e.u, e.v, z, 5, ['#759833', '#a9c757', '#995327'], 80, .8, 15)
        add(fx, { kind: 'ring', u: e.u, v: e.v, z, vu: 0, vv: 0, vz: 0, life: .32, size: 26 * power, color: '#fff1bc' })
      }
    }
    if (e.type === 'edge' || e.type === 'fall') {
      const f = b.f[e.side]
      burst(fx, 'chip', f.u, f.v, f.z, 9, ['#63351e', '#a86538'], 32, .65, 6)
    }
    return force
  }

  step(b: Battle, fx: Fx, play: (cue: Cue, f: Fighter) => void) {
    this.shake = Math.max(0, this.shake - DT * 4)
    this.recoil = Math.max(0, this.recoil - DT * 6)
    this.scare = Math.max(0, this.scare - DT * .75)
    this.grass = Math.max(0, this.grass - DT * 1.6)
    this.beat -= DT
    this.scrape -= DT
    for (const f of b.f) {
      if (f.state === 'thrown') this.peak[f.side] = Math.max(this.peak[f.side], f.z)
      if (f.state === 'ready') {
        const t = b.stateT - f.side * .32
        if (t >= .51 && t < .51 + DT) play(f.sp.group === 'kabuto' ? 'step' : 'snap', f)
      }
      if (f.sp.id === 'caucasus' && f.state === 'approach' && f.t >= .08 && f.t < .08 + DT) {
        play('step', f)
        if (!fx.calm) this.shake = Math.max(this.shake, .35)
      }
      if (f.state === 'win' && f.t >= .14 && f.t < .14 + DT) play('wings', f)
      if (f.state === 'out' && !this.landed && b.stage !== 'branch') {
        this.landed = true
        if (!fx.calm) {
          this.grass = 1
          if (b.stage === 'log') burst(fx, 'leaf', f.u, f.v, f.z, 12, ['#779638', '#c99539'], 50, .9, 24)
        }
        play('rustle', f)
      }
      const slipping = b.state === 'fight' && f.state === 'clash' && pressure(b, f) < -.15
      if (!slipping) this.lastTrail[f.side] = b.time
      if (slipping && b.time - this.lastTrail[f.side] >= .14 && !fx.calm) {
        this.lastTrail[f.side] = b.time
        this.mark(b, f, false)
        burst(fx, 'dust', f.u, f.v, f.z, 3, ['#e9c17a'], 20, .23, 4)
      }
    }
    if (b.state !== 'fight') return
    const danger = b.f.find(f => atEdge(b, f))
    if (danger && this.beat <= 0) {
      play('pulse', danger)
      this.beat = .65
    }
    const [a, c] = b.f
    if (a.state === 'clash' && c.state === 'clash' && this.scrape <= 0 && Math.min(a.t, c.t) > .28) {
      this.scrape = .9 - Math.abs(pressure(b, a)) * .32
      if (!danger) play('creak', a)
      if (!fx.calm) burst(fx, 'spark', (a.u + c.u) / 2, (a.v + c.v) / 2, 9, 4, ['#fffddd', '#ffb635'], 44, .21, 14)
    }
  }
}
