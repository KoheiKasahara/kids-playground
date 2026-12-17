import { describe, expect, test } from 'vitest'
import { COURSES, DEFAULT_BUILD, getStats } from './data'
import { CHEER_COOLDOWN_SECONDS, cheerRace, COUNTDOWN_SECONDS, createRace, getRank, LANE_OFFSETS, isRaceSettled, laneAfterChanges, lanePosition, stepRace } from './race'
import type { Build, RaceEvent, RaceState } from './types'

const SAFE: Build = { body: 'buggy', motor: 'torque', tires: 'sponge', rollers: 'wide', color: 'mint' }
const FAST: Build = { body: 'arrow', motor: 'dash', tires: 'slick', rollers: 'bearing', color: 'red' }

function finish(race: RaceState, dt = 1 / 60) {
  const events: RaceEvent[] = []
  for (let frame = 0; frame < 70 / dt && race.phase !== 'finished'; frame++) {
    stepRace(race, dt)
    events.push(...race.events)
  }
  return events
}

describe('mini-4wd automatic race', () => {
  test('countdown does not move cars; go, laps and finish are each emitted once', () => {
    const race = createRace(COURSES[0], DEFAULT_BUILD)
    for (let i = 0; i < (COUNTDOWN_SECONDS - .2) * 60; i++) stepRace(race, 1 / 60)
    expect(race.phase).toBe('countdown')
    expect(race.elapsed).toBe(0)
    expect(race.racers.every(racer => racer.distance === 0)).toBe(true)
    const events = finish(race).filter(event => event.racer === 0)
    expect(events.filter(event => event.kind === 'go')).toHaveLength(1)
    expect(events.filter(event => event.kind === 'lap')).toHaveLength(2)
    expect(events.filter(event => event.kind === 'finish')).toHaveLength(1)
    expect(race.racers[0].distance).toBeCloseTo(race.course.length * 3)
    expect(race.elapsed).toBe(race.racers[0].finishTime)
  })

  test('fast builds pay for unstable corners and jumps but recover without input', () => {
    const safe = createRace(COURSES[3], SAFE)
    const fast = createRace(COURSES[3], FAST)
    const safeEvents = finish(safe)
    const fastEvents = finish(fast)
    expect(safeEvents.filter(event => event.kind === 'bump' && event.racer === 0)).toHaveLength(0)
    expect(fastEvents.filter(event => event.kind === 'bump' && event.racer === 0).length).toBeGreaterThan(3)
    expect(safe.phase).toBe('finished')
    expect(fast.phase).toBe('finished')
    expect(safe.elapsed).toBeLessThan(fast.elapsed)
  })

  test('fast straight-line parts beat the safe build on the beginner course', () => {
    const safe = createRace(COURSES[0], SAFE)
    const fast = createRace(COURSES[0], FAST)
    finish(safe)
    finish(fast)
    expect(fast.elapsed).toBeLessThan(safe.elapsed)
  })

  test.each(COURSES)('$id: tuning can win, and different builds change the finishing rank', course => {
    // Full 625-combination Cartesian check lives in race.full.test.ts (slow project).
    const representativeBuilds: Build[] = [
      DEFAULT_BUILD,
      SAFE,
      FAST,
      { body: 'shark', motor: 'rocket', tires: 'slick', rollers: 'gold', color: 'red' },
      { body: 'shark', motor: 'dash', tires: 'sponge', rollers: 'wide', color: 'mint' },
      { body: 'wing', motor: 'rocket', tires: 'big', rollers: 'wide', color: 'white' },
      { body: 'truck', motor: 'torque', tires: 'big', rollers: 'wide', color: 'blue' },
      { body: 'wing', motor: 'dash', tires: 'spike', rollers: 'double', color: 'yellow' },
    ]
    const ranks = new Set<number>()
    for (const build of representativeBuilds) {
      const race = createRace(course, build)
      finish(race, .1)
      expect(race.phase, JSON.stringify(build)).toBe('finished')
      ranks.add(getRank(race))
    }
    expect(ranks, 'At least one representative build must be able to win').toContain(1)
    expect(ranks.size, 'Parts choices must affect the outcome, rather than always winning or losing').toBeGreaterThan(1)
  })

  test('cheering boosts the player, shakes off a bump and must charge before the next boost', () => {
    const quiet = createRace(COURSES[0], DEFAULT_BUILD)
    const cheered = createRace(COURSES[0], DEFAULT_BUILD)
    expect(cheerRace(cheered)).toBe(false)
    let accepted = 0
    for (let frame = 0; frame < 80 * 60 && cheered.phase !== 'finished'; frame++) {
      if (cheered.phase === 'racing' && cheerRace(cheered)) accepted++
      stepRace(cheered, 1 / 60)
    }
    finish(quiet)
    expect(cheered.racers[0].finishTime!).toBeLessThan(quiet.racers[0].finishTime! - 1)
    expect(accepted).toBeLessThanOrEqual(Math.ceil(cheered.elapsed / CHEER_COOLDOWN_SECONDS) + 1)
    expect(cheerRace(cheered)).toBe(false)

    const bumped = createRace(COURSES[0], DEFAULT_BUILD)
    bumped.phase = 'racing'
    bumped.racers[0].recovery = .5
    expect(cheerRace(bumped)).toBe(true)
    expect(bumped.racers[0].recovery).toBe(0)
    expect(cheerRace(bumped)).toBe(false)
    stepRace(bumped, .1)
    expect(bumped.racers[0].boost).toBeGreaterThan(0)
  })

  test('completed times determine the result, even when cars cross in the same step', () => {
    const race = createRace(COURSES[0], DEFAULT_BUILD)
    race.phase = 'racing'
    race.elapsed = 30
    const finishLine = race.course.length * race.lapCount
    race.racers.forEach((racer, i) => {
      racer.distance = finishLine - [.6, .2, .9][i]
      racer.speed = 160
    })
    stepRace(race, 1 / 60)
    expect(race.phase).toBe('finished')
    expect(getRank(race)).toBe(2)
    const player = structuredClone(race.racers[0])
    for (let frame = 0; frame < 600 && !isRaceSettled(race); frame++) stepRace(race, .1)
    expect(race.elapsed).toBe(player.finishTime)
    expect(race.racers[0]).toEqual(player)
    expect(getRank(race)).toBe(2)
    const settled = structuredClone(race)
    stepRace(race, 60)
    expect(race).toEqual({ ...settled, events: [] })
  })

  test('rivals keep driving to the goal after the player finishes', () => {
    const race = createRace(COURSES[0], DEFAULT_BUILD)
    race.phase = 'racing'
    const finishLine = race.course.length * race.lapCount
    race.racers[0].distance = finishLine - .5
    race.racers[0].speed = 100
    race.racers[1].distance = finishLine - 300
    race.racers[2].distance = finishLine - 500
    stepRace(race, .1)
    expect(race.phase).toBe('finished')
    expect(isRaceSettled(race)).toBe(false)
    const playerTime = race.racers[0].finishTime!
    const before = race.racers[1].distance
    stepRace(race, .1)
    expect(race.racers[1].distance).toBeGreaterThan(before)
    expect(race.elapsed).toBe(playerTime)
    for (let frame = 0; frame < 600 && !isRaceSettled(race); frame++) stepRace(race, .1)
    expect(race.racers.every(racer => racer.finishTime !== null)).toBe(true)
    expect(race.racers[1].finishTime!).toBeGreaterThan(playerTime)
    expect(race.racers[2].finishTime!).toBeGreaterThan(playerTime)
    expect(getRank(race)).toBe(1)
  })

  test('large, negative and non-finite deltas cannot skip or corrupt a race', () => {
    const race = createRace(COURSES[0], DEFAULT_BUILD)
    for (const dt of [-1, 0, NaN, Infinity]) stepRace(race, dt)
    expect(race.countdown).toBe(COUNTDOWN_SECONDS)
    stepRace(race, 120)
    expect(race.countdown).toBeCloseTo(COUNTDOWN_SECONDS - .1)
    race.phase = 'racing'
    stepRace(race, 120)
    expect(race.elapsed).toBeCloseTo(.1)
  })

  test('simulation is deterministic and paint is cosmetic at different frame rates', () => {
    const a = createRace(COURSES[2], DEFAULT_BUILD)
    const b = createRace(COURSES[2], DEFAULT_BUILD)
    const painted = createRace(COURSES[2], { ...DEFAULT_BUILD, color: 'violet' })
    finish(a)
    finish(b)
    finish(painted, 1 / 30)
    expect(a).toEqual(b)
    expect(painted.elapsed).toBeCloseTo(a.elapsed, 7)
    expect(getRank(painted)).toBe(getRank(a))
  })
  test('the lane changer sends the outside car over the bridge and every car through every lane', () => {
    expect([0, 1, 2].map(lane => laneAfterChanges(lane, 1))).toEqual([2, 0, 1])
    const race = createRace(COURSES[0], DEFAULT_BUILD)
    expect(race.racers.map(racer => racer.startLane).sort()).toEqual([0, 1, 2])
    for (const racer of race.racers) {
      expect(new Set([0, 1, 2].map(changes => laneAfterChanges(racer.startLane, changes))).size).toBe(LANE_OFFSETS.length)
    }

    const course = COURSES[0]
    const { start, end } = course.laneChange
    const at = (startLane: number, progress: number) => lanePosition(course, startLane, progress * course.length)
    for (const startLane of [0, 1, 2]) {
      expect(at(startLane, start - .001).offset).toBe(LANE_OFFSETS[startLane])
      expect(at(startLane, start).offset).toBeCloseTo(LANE_OFFSETS[startLane])
      expect(at(startLane, end - 1e-6).offset).toBeCloseTo(LANE_OFFSETS[laneAfterChanges(startLane, 1)])
      expect(at(startLane, end).offset).toBe(LANE_OFFSETS[laneAfterChanges(startLane, 1)])
      expect(at(startLane, 1 + start - .001).offset).toBe(LANE_OFFSETS[laneAfterChanges(startLane, 1)])
      expect(at(startLane, 3).offset).toBe(LANE_OFFSETS[startLane])
    }
    const middle = (start + end) / 2
    expect(at(0, middle).bridge).toBeCloseTo(1)
    expect(at(0, middle).slope).toBeGreaterThan(0)
    expect(at(1, middle).bridge).toBe(0)
    expect(at(2, middle).bridge).toBe(0)
    expect(at(0, start - .001).bridge).toBe(0)
  })

  test.each(COURSES)('$id: the inside lane is shorter, and the lane changer makes identical cars finish together', course => {
    const race = createRace(course, DEFAULT_BUILD)
    for (const racer of race.racers) {
      racer.build = { ...DEFAULT_BUILD }
      racer.stats = getStats(DEFAULT_BUILD)
    }
    const lanes = race.racers.map(racer => racer.startLane)
    let laneEvents = 0
    while (Math.max(...race.racers.map(racer => racer.distance)) < course.length * (course.laneChange.start - .02)) {
      stepRace(race, 1 / 60)
      laneEvents += race.events.filter(event => event.kind === 'lane').length
    }
    expect(laneEvents).toBe(0)
    const byLane = (lane: number) => race.racers[lanes.indexOf(lane)].distance
    // Before the first change, the inside car is clearly ahead and the outside car behind.
    expect(byLane(2) - byLane(1)).toBeGreaterThan(course.length * .05)
    expect(byLane(1) - byLane(0)).toBeGreaterThan(course.length * .05)

    const events = finish(race)
    for (const racer of race.racers) racer.finishTime ??= Infinity
    expect(events.filter(event => event.kind === 'lane' && event.racer === 0)).toHaveLength(3)
    const player = race.racers[0].finishTime!
    for (const rival of race.racers.slice(1)) {
      if (rival.finishTime === Infinity) expect(rival.distance).toBeGreaterThan(course.length * 3 - 12)
      else expect(Math.abs(rival.finishTime! - player)).toBeLessThan(.15)
    }
  })
})
