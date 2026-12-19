import { afterEach, describe, expect, test } from 'vitest'
import { LEVELS, MUZZLE, type Level } from './levels'
import { coolDown, createRapid, MIN_INTERVAL, press } from './rapid'
import { createGame, predictPath, type Game } from './world'

const games: Game[] = []
afterEach(() => { for (const g of games.splice(0)) g.destroy() })

function start(level: Level) {
  const game = createGame(level)
  games.push(game)
  return game
}

function run(game: Game, frames: number) {
  for (let i = 0; i < frames && game.state === 'play'; i++) game.step()
}

/** angle の ほうへ burst はつ れんしゃして、しずまるのを まつ。 */
function burst(game: Game, angle: number, shots: number, rapid = createRapid()) {
  for (let k = 0; k < shots; k++) {
    const shot = press(rapid)
    rapid = shot.rapid
    game.fire(angle, shot.power)
    for (let i = 0; i < MIN_INTERVAL; i++) { game.step(); rapid = coolDown(rapid) }
  }
  for (let i = 0; i < 90; i++) { game.step(); rapid = coolDown(rapid) }
  return rapid
}

describe('bidama-shooter world', () => {
  test('several marbles fly at once and knock bottles over', () => {
    const game = start(LEVELS[0])
    expect(game.standing).toBe(4)
    for (let k = 0; k < 3; k++) {
      expect(game.fire(20, k * .2)).toBe(true)
      for (let i = 0; i < MIN_INTERVAL; i++) game.step()
    }
    expect(game.marbles.length).toBe(3)
    expect(game.used).toBe(3)
    expect(game.left).toBe(LEVELS[0].marbles - 3)
    run(game, 400)
    expect(game.state).toBe('clear')
    const events = game.drainEvents()
    expect(events.filter(e => e.type === 'shoot')).toHaveLength(3)
    expect(events.some(e => e.type === 'hit' && e.material === 'bottle')).toBe(true)
    expect(events.filter(e => e.type === 'down')).toHaveLength(4)
  })

  test('marbles that stop rolling are cleared away', () => {
    const game = start(LEVELS[0])
    game.fire(-15, 0)
    for (let i = 0; i < 60 * 8; i++) game.step()
    expect(game.marbles).toHaveLength(0)
  })

  test('running out of marbles with targets left ends the stage', () => {
    const game = start(LEVELS[0])
    for (let i = 0; i < LEVELS[0].marbles; i++) {
      expect(game.fire(70, 1)).toBe(true)
      game.step()
    }
    expect(game.fire(10, 0)).toBe(false)
    run(game, 600)
    expect(game.state).toBe('fail')
    expect(game.standing).toBeGreaterThan(0)
  })

  test.each([
    [0, [[20, 3]]],
    [1, [[10, 5], [0, 5]]],
    [2, [[45, 3], [45, 3]]],
    [3, [[25, 3], [5, 3]]],
    [5, [[35, 5], [50, 3], [25, 3]]],
  ] as const)('stage %i can be cleared by rapid fire', (index, plan) => {
    const game = start(LEVELS[index])
    for (const [angle, shots] of plan) burst(game, angle, shots)
    run(game, 200)
    expect(game.state).toBe('clear')
    expect(game.used).toBeLessThanOrEqual(LEVELS[index].marbles)
  })

  test('the predicted path starts at the shooter and a fuller gauge flies farther', () => {
    const path = predictPath(0, 1)
    expect(path.length).toBeGreaterThan(3)
    expect(path[0].x).toBeGreaterThan(MUZZLE.x)
    expect(path[path.length - 1].y).toBeGreaterThan(path[0].y)
    const weak = predictPath(0, 0, 10, 10)
    const strong = predictPath(0, 1, 10, 10)
    expect(strong[0].x).toBeGreaterThan(weak[0].x)
  })
})
