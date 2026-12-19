import { describe, expect, test } from 'vitest'
import { CHUNKS, STAGES, type ChunkName, type StageDef } from './stages'
import {
  BALLOON_CRUISE_Y, BALLOON_FRAMES, GROUND_Y, HERO_H, HERO_W, PLATFORM_W, READY_FRAMES, ROWS, TILE, autoPilot, cellAt, createWorld, drainEvents,
  pressJump, releaseJump, runResult, stageRows, stepWorld, type World, type WorldEvent,
} from './world'

function stageWith(chunks: ChunkName[], base: StageDef = STAGES[0]): StageDef {
  return { ...base, chunks }
}

/** よーい どん！ まで すすめる。 */
function start(world: World) {
  while (world.state === 'ready') stepWorld(world)
  drainEvents(world)
}

function run(world: World, frames: number, events: WorldEvent[] = []) {
  for (let i = 0; i < frames; i++) {
    stepWorld(world)
    events.push(...drainEvents(world))
  }
  return events
}

/** みじかく ぽんと おす ジャンプ。 */
function tap(world: World, events: WorldEvent[] = [], hold = 6) {
  pressJump(world)
  run(world, hold, events)
  releaseJump(world)
  return events
}

const colOf = (x: number) => Math.floor(x / TILE)

function playThrough(stage: StageDef, maxFrames = 60 * 150) {
  const world = createWorld(stage)
  const events: WorldEvent[] = []
  for (let i = 0; i < maxFrames && world.state !== 'done'; i++) {
    autoPilot(world)
    stepWorld(world)
    events.push(...drainEvents(world))
  }
  return { world, events }
}

describe('stage data', () => {
  test('チャンクは 10ぎょうで よこはばが そろい、つかえる もじだけ', () => {
    for (const [name, rows] of Object.entries(CHUNKS)) {
      expect(rows, name).toHaveLength(ROWS)
      expect(new Set(rows.map(r => r.length)).size, name).toBe(1)
      for (const row of rows) expect(row, name).toMatch(/^[.#=?rcMebSGO~HV|-]+$/)
      // いきもの・ばね・いわ・ゴールは なにかの うえに いる。
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          if ('eSrG'.includes(rows[r][c])) expect('#=r?'.includes(rows[r + 1][c]), `${name} ${r},${c}`).toBe(true)
        }
      }
    }
  })

  test('うごく あしばは 3マスで、うごく はんいが ある。いかだは かわの うえ、リフトは そらに ある', () => {
    for (const [name, rows] of Object.entries(CHUNKS)) {
      const text = rows.join('\n')
      for (const m of text.matchAll(/H+/g)) {
        const r = text.slice(0, m.index).split('\n').length - 1, c = m.index - text.lastIndexOf('\n', m.index) - 1
        expect(m[0], name).toHaveLength(3)
        expect(rows[r][c + 3], name).toBe('-')
        // いかだの したは かわで、いかだの うえは じめんと おなじ たかさ。
        expect(r, name).toBe(8)
        for (let k = c; k < c + 3 + rows[r].slice(c + 3).search(/[^-]/); k++) expect(rows[9][k], `${name} ${k}`).toBe('~')
      }
      for (const m of text.matchAll(/V+/g)) {
        const r = text.slice(0, m.index).split('\n').length - 1, c = m.index - text.lastIndexOf('\n', m.index) - 1
        expect(m[0], name).toHaveLength(3)
        expect(rows[r + 1][c], name).toBe('|')
        // リフトの したを うさぎが くぐれる。
        let bottom = r
        while (rows[bottom + 1][c] === '|') bottom++
        expect(bottom, name).toBeLessThanOrEqual(6)
      }
      // はんいの きごうは うごく あしばの つづきに だけ ある。
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          if (rows[r][c] === '-') expect('H-'.includes(rows[r][c - 1]), `${name} ${r},${c}`).toBe(true)
          if (rows[r][c] === '|') expect('V|'.includes(rows[r - 1][c]), `${name} ${r},${c}`).toBe(true)
        }
      }
    }
  })

  test('どの ステージも スタートと ゴールが あり、ほしメダルは 3こ', () => {
    expect(new Set(STAGES.map(s => s.id)).size).toBe(STAGES.length)
    for (const stage of STAGES) {
      expect(stage.chunks[0]).toBe('start')
      expect(stage.chunks.at(-1)).toBe('goal')
      const rows = stageRows(stage).join('')
      expect(rows.split('M').length - 1, stage.id).toBe(3)
      expect(rows.split('G').length - 1, stage.id).toBe(1)
      const world = createWorld(stage)
      expect(world.medals).toHaveLength(3)
      expect(world.carrotTotal).toBeGreaterThan(30)
      expect(world.goalX).toBeGreaterThan(world.width * .8)
    }
  })
})

describe('dot-run world', () => {
  test('よーい どん！ の あと じぶんで はしりだす', () => {
    const world = createWorld(STAGES[0])
    const x = world.hero.x
    const events = run(world, READY_FRAMES - 1)
    expect(world.hero.x).toBe(x)
    run(world, 30, events)
    expect(events.some(e => e.type === 'go')).toBe(true)
    expect(world.state).toBe('play')
    expect(world.hero.x).toBeGreaterThan(x + 30)
    expect(world.hero.onGround).toBe(true)
  })

  test('なにも しないと いわの まえで とまって ヒントを だす。ジャンプで こえられる', () => {
    const world = createWorld(stageWith(['start', 'rock', 'goal']))
    start(world)
    const events = run(world, 60 * 12)
    const rockX = (20 + 10) * TILE
    expect(world.hero.x + HERO_W).toBeLessThanOrEqual(rockX)
    expect(world.hero.x + HERO_W).toBeGreaterThan(rockX - 1)
    expect(events.filter(e => e.type === 'hint')).toHaveLength(1)
    tap(world, events, 12)
    run(world, 60, events)
    expect(world.hero.x).toBeGreaterThan(rockX + TILE)
  })

  test('ながおし すると たかく とび、くうちゅうで もう1かい とべる', () => {
    const heights = [6, 40].map(hold => {
      const world = createWorld(stageWith(['start', 'run', 'goal']))
      start(world)
      let top = world.hero.y
      pressJump(world)
      for (let i = 0; i < 80; i++) {
        if (i === hold) releaseJump(world)
        stepWorld(world)
        top = Math.min(top, world.hero.y)
      }
      return GROUND_Y - HERO_H - top
    })
    expect(heights[0]).toBeGreaterThan(TILE * 2)
    expect(heights[1]).toBeGreaterThan(heights[0] + 12)

    const world = createWorld(stageWith(['start', 'run', 'goal']))
    start(world)
    const events = tap(world)
    run(world, 10, events)
    tap(world, events)
    expect(events.map(e => e.type)).toEqual(expect.arrayContaining(['jump', 'double']))
    // 3かいめは とべない。
    const vy = world.hero.vy
    pressJump(world)
    stepWorld(world)
    expect(drainEvents(world).some(e => e.type === 'jump' || e.type === 'double')).toBe(false)
    expect(world.hero.vy).toBeGreaterThan(vy)
  })

  test('うみのなかと つきでは すすむのも とぶのも ゆっくりで、すこし たかく とべる', () => {
    /** ジャンプして おりるまでの たかさ・じかん・すすんだ きょり。 */
    const measure = (stage: StageDef, hold: number) => {
      const world = createWorld(stageWith(['start', 'run', 'run', 'goal'], stage))
      start(world)
      const x0 = world.hero.x
      let top = world.hero.y, frames = 0
      pressJump(world)
      do {
        if (frames === hold) releaseJump(world)
        stepWorld(world)
        top = Math.min(top, world.hero.y)
        frames++
      } while (!world.hero.onGround && frames < 300)
      return { height: GROUND_Y - HERO_H - top, frames, perFrame: (world.hero.x - x0) / frames }
    }
    const land = STAGES.find(s => s.id === 'meadow')!
    for (const id of ['sea', 'moon']) {
      const stage = STAGES.find(s => s.id === id)!
      expect(stage.env, id).not.toBe('land')
      for (const hold of [6, 60]) {
        const normal = measure(land, hold), floaty = measure(stage, hold)
        expect(floaty.height, `${id} ${hold}`).toBeGreaterThan(normal.height * 1.05)
        expect(floaty.height, `${id} ${hold}`).toBeLessThan(normal.height * 1.4)
        expect(floaty.frames, `${id} ${hold}`).toBeGreaterThan(normal.frames * 1.15)
      }
      // ふつうの ステージより すこし ゆっくり はしる。
      expect(stage.speed, id).toBeLessThan(Math.min(...STAGES.filter(s => !s.env).map(s => s.speed)))
    }
  })

  test('にんじんを とると かずが ふえる', () => {
    const world = createWorld(stageWith(['start', 'goal']))
    start(world)
    const events = run(world, 60 * 5)
    expect(events.filter(e => e.type === 'carrot')).toHaveLength(4)
    expect(world.got.carrots).toBe(4)
  })

  test('はてなブロックを したから たたくと にんじんが でて、からっぽに なる', () => {
    const world = createWorld(stageWith(['start', 'blocks', 'goal']))
    start(world)
    const blockX = (20 + 5) * TILE
    const events: WorldEvent[] = []
    while (world.hero.x + HERO_W / 2 < blockX - 4) run(world, 1, events)
    tap(world, events)
    run(world, 30, events)
    expect(events.some(e => e.type === 'block')).toBe(true)
    expect(cellAt(world, 25, 5)).toBe('u')
    const before = world.got.carrots
    // からっぽの ブロックは もう でない。
    world.hero.x = blockX - 2
    world.hero.y = GROUND_Y - HERO_H
    tap(world, events)
    run(world, 30, events)
    expect(events.filter(e => e.type === 'block')).toHaveLength(1)
    expect(world.got.carrots).toBe(before)
  })

  test('あなに おちると あわで たすけられて、あなの さきに おりる', () => {
    const world = createWorld(stageWith(['start', 'hole', 'goal']))
    start(world)
    const events = run(world, 60 * 8)
    expect(events.some(e => e.type === 'fall')).toBe(true)
    expect(events.some(e => e.type === 'rescue')).toBe(true)
    const holeEnd = (20 + 10) * TILE
    expect(world.hero.x).toBeGreaterThan(holeEnd)
    expect(world.hero.onGround || world.state !== 'play').toBe(true)
  })

  test('いきものを うえから ふむと ぽよんと はねる', () => {
    const world = createWorld(stageWith(['start', 'walker', 'goal']))
    start(world)
    const enemy = world.enemies[0]
    const events: WorldEvent[] = []
    while (enemy.x - (world.hero.x + HERO_W) > 38) run(world, 1, events)
    tap(world, events)
    for (let i = 0; i < 60 && !events.some(e => e.type === 'stomp'); i++) run(world, 1, events)
    expect(events.some(e => e.type === 'stomp')).toBe(true)
    expect(events.some(e => e.type === 'hurt')).toBe(false)
    expect(enemy.state).toBe('bye')
    expect(world.hero.vy).toBeLessThan(0)
  })

  test('よこから ぶつかると にんじんを おとすが、また ひろえる', () => {
    const world = createWorld(stageWith(['start', 'walker', 'goal']))
    start(world)
    world.got.carrots = 5
    const events = run(world, 60 * 9)
    const hurt = events.find(e => e.type === 'hurt')
    expect(hurt).toMatchObject({ dropped: 3 })
    expect(events.filter(e => e.type === 'hurt')).toHaveLength(1)
    const regained = events.filter(e => e.type === 'carrot').length
    expect(world.got.carrots).toBe(2 + regained)
    expect(regained).toBeGreaterThan(0)
  })

  test('ばねは ふむだけで いちばん たかい 2だんジャンプより たかく とぶ（どの ステージでも）', () => {
    for (const stage of STAGES) {
      // ながおしで とび、てっぺんで もう1かい ながおし した 2だんジャンプ。
      const jump = createWorld(stageWith(['start', 'run', 'run', 'goal'], stage))
      start(jump)
      let jumpTop = jump.hero.y
      pressJump(jump)
      let pressed = false
      for (let i = 0; i < 200 && !(pressed && jump.hero.onGround); i++) {
        if (!pressed && !jump.hero.onGround && jump.hero.vy >= 0) {
          releaseJump(jump)
          pressJump(jump)
          pressed = true
        }
        stepWorld(jump)
        jumpTop = Math.min(jumpTop, jump.hero.y)
      }
      expect(drainEvents(jump).map(e => e.type), stage.id).toContain('double')

      // ばねは なにも おさない。
      const spring = createWorld(stageWith(['start', 'spring', 'goal'], stage))
      start(spring)
      const events: WorldEvent[] = []
      let springTop = spring.hero.y
      for (let i = 0; i < 60 * 6; i++) {
        run(spring, 1, events)
        springTop = Math.min(springTop, spring.hero.y)
      }
      expect(events.some(e => e.type === 'spring'), stage.id).toBe(true)
      expect(events.some(e => e.type === 'jump' || e.type === 'double'), stage.id).toBe(false)
      expect(GROUND_Y - HERO_H - springTop, stage.id).toBeGreaterThan(GROUND_Y - HERO_H - jumpTop + 12)
    }
  })

  test('ばねの てまえで ジャンプしても ばねに ふれれば ばねで たかく とぶ', () => {
    const world = createWorld(stageWith(['start', 'spring', 'goal']))
    start(world)
    const springX = world.springs[0].x
    // つぎの 1フレームで ばねの はしに ふれる ところで ジャンプする。
    while (world.hero.x + HERO_W < springX + 1) run(world, 1)
    const events = tap(world)
    expect(events.map(e => e.type).slice(0, 2)).toEqual(['jump', 'spring'])
    let top = world.hero.y
    for (let i = 0; i < 90; i++) {
      stepWorld(world)
      top = Math.min(top, world.hero.y)
    }
    expect(GROUND_Y - HERO_H - top).toBeGreaterThan(130)
  })

  test('ばねで のぼっている とちゅうに おしても いきおいは へらない', () => {
    const world = createWorld(stageWith(['start', 'spring', 'goal']))
    start(world)
    const events: WorldEvent[] = []
    while (!events.some(e => e.type === 'spring')) run(world, 1, events)
    const vy = world.hero.vy
    pressJump(world)
    stepWorld(world)
    expect(drainEvents(world).map(e => e.type)).toContain('double')
    expect(world.hero.vy).toBeLessThan(vy + 1)
  })

  test('ばねで とんだ すぐ あとでも 2だんジャンプが できる', () => {
    for (const wait of [1, 3, 6, 20]) {
      const world = createWorld(stageWith(['start', 'spring', 'goal']))
      start(world)
      const events: WorldEvent[] = []
      for (let i = 0; i < 60 * 6 && !events.some(e => e.type === 'spring'); i++) run(world, 1, events)
      expect(events.some(e => e.type === 'spring')).toBe(true)
      run(world, wait)
      const after = tap(world)
      expect(after.map(e => e.type)).toContain('double')
      expect(after.some(e => e.type === 'jump')).toBe(false)
      expect(world.hero.flip).toBeGreaterThan(0)
    }
  })

  test('ばねに のるだけで ばねの うえの にんじんと ほしメダルが ぜんぶ とれる（どの はやさでも）', () => {
    for (const stage of STAGES) {
      for (const chunk of ['spring', 'medalSpring'] as const) {
        const world = createWorld(stageWith(['start', chunk, 'goal'], stage))
        start(world)
        run(world, 60 * 8)
        const inChunk = world.carrots.filter(c => c.x > 20 * TILE && c.x < 40 * TILE)
        expect(inChunk.every(c => c.got), `${stage.id} ${chunk}`).toBe(true)
        expect(world.got.medals, `${stage.id} ${chunk}`).toBe(world.medals.length)
      }
    }
  })

  test('はてなブロックの ほしメダルは ブロックも にんじんも いっしょに とれる', () => {
    for (const stage of STAGES) {
      const world = createWorld(stageWith(['start', 'medalBlocks', 'goal'], stage))
      start(world)
      const front = () => world.hero.x + HERO_W - 20 * TILE
      // ブロックの したで 1かいずつ ぽんと とび、さいごは 2だんジャンプで ほしメダルへ。
      for (const x of [62, 110]) {
        while (front() < x) run(world, 1)
        tap(world)
      }
      while (front() < 168) run(world, 1)
      tap(world)
      run(world, 4)
      tap(world)
      run(world, 90)
      expect(world.cells.flat().filter(c => c === 'u'), stage.id).toHaveLength(2)
      expect(world.carrots.filter(c => c.x > 20 * TILE && c.x < 40 * TILE).every(c => c.got), stage.id).toBe(true)
      expect(world.got.medals, stage.id).toBe(1)
    }
  })

  test('ばねの ほしメダルは ばねで とると とれる', () => {
    const world = createWorld(stageWith(['start', 'medalSpring', 'goal']))
    start(world)
    const events = run(world, 60 * 8)
    expect(events.filter(e => e.type === 'medal')).toHaveLength(1)
  })

  test('たかい あしばの ほしメダルは あしばを のぼると とれる', () => {
    for (const stage of STAGES) {
      const world = createWorld(stageWith(['start', 'medalTower', 'goal'], stage))
      start(world)
      let hold = 0
      for (let i = 0; i < 60 * 10; i++) {
        const { hero } = world
        const feetRow = Math.floor((hero.y + HERO_H + 1) / TILE)
        if (hero.onGround && hold === 0) {
          // まえの ほうに ひとつ うえの あしばが あれば、ぽんと のる。
          for (let dx = 0; dx <= 24; dx += 4) if (cellAt(world, colOf(hero.x + HERO_W + dx), feetRow - 2) === '=') hold = 8
        }
        if (hold === 8) pressJump(world)
        if (hold > 0 && --hold === 0) releaseJump(world)
        stepWorld(world)
      }
      expect(world.got.medals, stage.id).toBe(1)
    }
  })

  test('あなの うえの ほしメダルは 2だんジャンプで とれる', () => {
    for (const stage of STAGES) {
      const world = createWorld(stageWith(['start', 'medalHole', 'goal'], stage))
      start(world)
      const events: WorldEvent[] = []
      while (world.hero.x + HERO_W < (20 + 8) * TILE - 6) run(world, 1, events)
      tap(world, events)
      run(world, 8, events)
      tap(world, events)
      run(world, 90, events)
      expect(world.got.medals, stage.id).toBe(1)
      expect(events.some(e => e.type === 'fall'), stage.id).toBe(false)
    }
  })

  describe('ふうせん', () => {
    const candy = STAGES.find(s => s.id === 'candy')!

    /** ふうせんの すぐ てまえで ぽんと とんで つかむ。 */
    function grab(world: World, events: WorldEvent[] = []) {
      const b = world.balloons[0]
      while (b.x - (world.hero.x + HERO_W) > 12) run(world, 1, events)
      tap(world, events, 10)
      for (let i = 0; i < 40 && !world.hero.balloon; i++) run(world, 1, events)
      return events
    }

    test('おかしの くにだけに ふうせんが ある', () => {
      for (const stage of STAGES) {
        const balloons = createWorld(stage).balloons.length
        if (stage.id === 'candy') expect(balloons).toBeGreaterThanOrEqual(3)
        else expect(balloons, stage.id).toBe(0)
      }
    })

    test('はしって いるだけでは つかまない。ジャンプで さわると つかまって うえへ あがり、じかんで ぱちんと われて おりる', () => {
      const pass = createWorld(stageWith(['start', 'balloon', 'goal'], candy))
      start(pass)
      const passEvents = run(pass, 60 * 8)
      expect(passEvents.some(e => e.type === 'balloon')).toBe(false)

      const world = createWorld(stageWith(['start', 'balloon', 'goal'], candy))
      start(world)
      const events = grab(world)
      expect(events.some(e => e.type === 'balloon')).toBe(true)
      expect(world.hero.balloon).not.toBeNull()
      let top = world.hero.y
      for (let i = 0; i < BALLOON_FRAMES && world.hero.balloon; i++) {
        run(world, 1, events)
        top = Math.min(top, world.hero.y)
      }
      expect(top).toBeLessThan(BALLOON_CRUISE_Y + 6)
      expect(events.some(e => e.type === 'pop')).toBe(true)
      expect(world.hero.balloon).toBeNull()
      run(world, 60, events)
      expect(world.hero.onGround).toBe(true)
      expect(events.at(-1)?.type === 'land' || events.some(e => e.type === 'land')).toBe(true)
    })

    test('つかんだ すぐあとの おしっぱなしでは はなさず、とちゅうで おすと てを はなして 2だんジャンプも できる', () => {
      const world = createWorld(stageWith(['start', 'balloon', 'goal'], candy))
      start(world)
      // ながおしの まま つかむ。
      const b = world.balloons[0]
      while (b.x - (world.hero.x + HERO_W) > 12) run(world, 1)
      pressJump(world)
      for (let i = 0; i < 40 && !world.hero.balloon; i++) run(world, 1)
      expect(world.hero.balloon).not.toBeNull()
      pressJump(world)
      run(world, 4)
      releaseJump(world)
      expect(world.hero.balloon).not.toBeNull()

      run(world, 40)
      const events = tap(world)
      expect(events.map(e => e.type)).toContain('letgo')
      expect(world.hero.balloon).toBeNull()
      expect(world.balloons[0].state).toBe('away')
      run(world, 10, events)
      tap(world, events)
      expect(events.map(e => e.type)).toContain('double')
    })

    test.each(['balloon', 'medalBalloon'] as const)('%s は つかまって いるだけで そらの にんじんと ほしメダルが ぜんぶ とれる', chunk => {
      const world = createWorld(stageWith(['start', chunk, 'goal'], candy))
      start(world)
      grab(world)
      run(world, BALLOON_FRAMES + 60)
      const sky = world.carrots.filter(c => c.x > 20 * TILE && c.x < 40 * TILE && c.y < 4 * TILE)
      expect(sky.length).toBeGreaterThan(5)
      expect(sky.every(c => c.got)).toBe(true)
      expect(world.got.medals).toBe(world.medals.length)
    })

    test('ながい あなは ふうせんで こえられる', () => {
      const world = createWorld(stageWith(['start', 'balloonHole', 'goal'], candy))
      start(world)
      const events = grab(world)
      run(world, BALLOON_FRAMES + 90, events)
      expect(events.some(e => e.type === 'fall')).toBe(false)
      expect(world.hero.x).toBeGreaterThan((20 + 17) * TILE)
      expect(world.hero.onGround).toBe(true)
    })

    test('つかまって いる ときに いきものに ぶつかると てを はなす', () => {
      const world = createWorld(stageWith(['start', 'balloon', 'goal'], candy))
      start(world)
      grab(world)
      run(world, 50)
      const { hero } = world
      world.enemies.push({ id: 999, kind: 'flyer', x: hero.x + HERO_W, y: hero.y, baseY: hero.y, w: 12, h: 11, vx: -.45, vy: 0, state: 'move', t: 0 })
      const events = run(world, 10)
      expect(events.map(e => e.type)).toEqual(expect.arrayContaining(['hurt', 'letgo']))
      expect(world.hero.balloon).toBeNull()
    })
  })

  describe('うごく あしば', () => {
    const jungle = STAGES.find(s => s.id === 'jungle')!
    /** かわの はば（チャンクの なかの いち）。 */
    const BANK = 20 + 5, FAR = 20 + 14

    test('ジャングルの かわだけに いかだと リフトが ある', () => {
      for (const stage of STAGES) {
        const platforms = createWorld(stage).platforms
        if (stage.id === 'jungle') {
          expect(platforms.filter(p => p.kind === 'raft').length).toBeGreaterThanOrEqual(3)
          expect(platforms.filter(p => p.kind === 'lift').length).toBeGreaterThanOrEqual(2)
        } else expect(platforms, stage.id).toHaveLength(0)
      }
    })

    test('いかだと リフトは はしで ゆっくりに なりながら いったりきたり する', () => {
      const world = createWorld(stageWith(['start', 'raftRiver', 'lift', 'goal'], jungle))
      const raft = world.platforms.find(p => p.kind === 'raft')!
      const lift = world.platforms.find(p => p.kind === 'lift')!
      expect(raft).toMatchObject({ kind: 'raft', w: PLATFORM_W, y: GROUND_Y, from: BANK * TILE, to: (BANK + 6) * TILE })
      expect(lift).toMatchObject({ kind: 'lift', w: PLATFORM_W })
      const xs: number[] = [], ys: number[] = []
      for (let i = 0; i < raft.period * 2; i++) {
        stepWorld(world)
        xs.push(raft.x)
        ys.push(lift.y)
        expect(Math.abs(raft.dx)).toBeLessThan(1.3)
        expect(Math.abs(lift.dy)).toBeLessThan(1.3)
      }
      expect(Math.min(...xs)).toBeCloseTo(raft.from, 0)
      expect(Math.max(...xs)).toBeCloseTo(raft.to, 0)
      expect(Math.min(...ys)).toBeCloseTo(lift.from, 0)
      expect(Math.max(...ys)).toBeCloseTo(lift.to, 0)
    })

    test.each(['raftRiver', 'medalRaft'] as const)('%s: なにも おさなくても きしで いかだを まって、のって わたり、にんじんと ほしメダルが とれる', chunk => {
      const world = createWorld(stageWith(['start', chunk, 'goal'], jungle))
      // いかだが でて いった すぐ あとに きしへ つく ように する。
      world.platforms[0].t = 0
      start(world)
      const events: WorldEvent[] = []
      let waited = 0
      for (let i = 0; i < 60 * 15 && world.state === 'play'; i++) {
        run(world, 1, events)
        if (world.hero.waiting && world.hero.ride === null) {
          waited++
          // きしの はしで とまって いて、みずには はいらない。
          expect(world.hero.x + HERO_W).toBeLessThanOrEqual(BANK * TILE + 3.01)
          expect(world.hero.onGround).toBe(true)
        }
      }
      const types = events.map(e => e.type)
      expect(waited).toBeGreaterThan(10)
      expect(types).toContain('ride')
      expect(types).not.toContain('fall')
      expect(types).not.toContain('hint')
      expect(world.state).not.toBe('play')
      expect(world.carrots.every(c => c.got)).toBe(true)
      expect(world.got.medals).toBe(world.medals.length)
    })

    test('いかだの うえでは まえの はしで まって、むこうぎしに ついたら おりる', () => {
      const world = createWorld(stageWith(['start', 'raftRiver', 'goal'], jungle))
      start(world)
      const raft = world.platforms[0]
      const events: WorldEvent[] = []
      while (!events.some(e => e.type === 'ride')) run(world, 1, events)
      let carried = 0
      while (world.hero.ride !== null) {
        run(world, 1, events)
        if (world.hero.ride === null) break
        // いかだの うえに いて、まえの はしより まえへ でない。
        expect(world.hero.x + HERO_W).toBeLessThanOrEqual(raft.x + raft.w + 3.01)
        expect(world.hero.y + HERO_H).toBeCloseTo(raft.y, 5)
        if (world.hero.waiting) carried++
      }
      expect(carried).toBeGreaterThan(10)
      // むこうぎしで おりたのは いかだが きしに ついた とき。
      expect(raft.x + raft.w).toBeGreaterThan(FAR * TILE - 5)
      run(world, 20, events)
      expect(world.hero.onGround).toBe(true)
      expect(world.hero.x).toBeGreaterThan(FAR * TILE)
    })

    test('いかだへ とびのる ことも できる。はずれて かわに おちると あわで むこうぎしへ', () => {
      // いかだが もどって くる ところで とぶと のれる。
      const hop = createWorld(stageWith(['start', 'raftRiver', 'goal'], jungle))
      start(hop)
      const raft = hop.platforms[0]
      while (!hop.hero.waiting) run(hop, 1)
      while (!(raft.dx < 0 && raft.x < BANK * TILE + 40)) run(hop, 1)
      const events = tap(hop, [], 10)
      for (let i = 0; i < 90 && hop.hero.ride === null; i++) run(hop, 1, events)
      expect(events.map(e => e.type)).toEqual(expect.arrayContaining(['jump', 'ride']))

      // いかだが とおくに いる ときに とぶと かわに おちる。
      const miss = createWorld(stageWith(['start', 'raftRiver', 'goal'], jungle))
      start(miss)
      const far = miss.platforms[0]
      while (!miss.hero.waiting) run(miss, 1)
      while (!(far.dx > 0 && far.x > far.to - 6)) run(miss, 1)
      const fell = tap(miss, [], 2)
      run(miss, 60 * 4, fell)
      expect(fell.map(e => e.type)).toEqual(expect.arrayContaining(['fall', 'rescue']))
      expect(miss.hero.x).toBeGreaterThan(FAR * TILE)
    })

    test.each(['lift', 'medalLift'] as const)('%s: リフトに とびのると のぼって、てっぺんで たかい あしばへ うつり、にんじんと ほしメダルが とれる', chunk => {
      const world = createWorld(stageWith(['start', chunk, 'goal'], jungle))
      start(world)
      const lift = world.platforms[0]
      const events: WorldEvent[] = []
      // リフトが したへ おりて きた ときに、リフトの てまえで とぶ。
      while (lift.x - (world.hero.x + HERO_W) > 60) run(world, 1, events)
      lift.t = Math.round(lift.period / 2) - 40
      while (lift.x - (world.hero.x + HERO_W) > 14) run(world, 1, events)
      tap(world, events, 6)
      for (let i = 0; i < 90 && world.hero.ride === null; i++) run(world, 1, events)
      expect(world.hero.ride).toBe(lift.id)
      expect(events.map(e => e.type)).toContain('ride')
      let top = world.hero.y
      for (let i = 0; i < 60 * 6; i++) {
        run(world, 1, events)
        top = Math.min(top, world.hero.y)
      }
      // てっぺんの あしば（いちばん たかい リフトと おなじ たかさ）まで いった。
      expect(top + HERO_H).toBeCloseTo(lift.from, 0)
      expect(events.map(e => e.type)).not.toContain('hint')
      const ledge = world.carrots.filter(c => c.y < lift.from)
      expect(ledge.length).toBeGreaterThan(3)
      expect(ledge.every(c => c.got)).toBe(true)
      expect(world.got.medals).toBe(world.medals.length)
    })

    test('リフトの したは くぐれる', () => {
      const world = createWorld(stageWith(['start', 'lift', 'goal'], jungle))
      start(world)
      const events = run(world, 60 * 10)
      expect(events.map(e => e.type)).not.toContain('ride')
      expect(events.map(e => e.type)).not.toContain('hint')
      expect(world.state).not.toBe('play')
    })

    test('のって いる ときに おすと とびおりて、2だんジャンプも できる', () => {
      const world = createWorld(stageWith(['start', 'raftRiver', 'goal'], jungle))
      start(world)
      const events: WorldEvent[] = []
      while (!events.some(e => e.type === 'ride')) run(world, 1, events)
      run(world, 10, events)
      tap(world, events)
      expect(world.hero.ride).toBeNull()
      run(world, 6, events)
      tap(world, events)
      expect(events.map(e => e.type)).toEqual(expect.arrayContaining(['jump', 'double']))
    })

    test('おてほんは リフトにも ときどき のれる', () => {
      let got = 0
      for (let k = 0; k < 12; k++) {
        const world = createWorld(stageWith(['start', 'medalLift', 'goal'], jungle))
        world.platforms[0].t = Math.round(world.platforms[0].period * k / 12)
        for (let i = 0; i < 60 * 14 && world.state !== 'done'; i++) {
          autoPilot(world)
          stepWorld(world)
        }
        got += world.got.medals
      }
      expect(got).toBeGreaterThanOrEqual(5)
    })
  })

  test('ゴールすると よろこんで おわる', () => {
    const world = createWorld(stageWith(['start', 'goal']))
    start(world)
    const events = run(world, 60 * 12)
    const types = events.map(e => e.type)
    expect(types).toContain('goal')
    expect(types.at(-1)).toBe('done')
    expect(world.state).toBe('done')
    expect(runResult(world)).toMatchObject({ carrots: 4, medals: 0, stars: 1 })
  })

  test.each(STAGES.map(s => [s.id, s] as const))('%s は さいごまで あそべる', (_id, stage) => {
    const { world, events } = playThrough(stage)
    expect(world.state).toBe('done')
    const result = runResult(world)
    expect(result.stars).toBeGreaterThanOrEqual(1)
    expect(result.carrots).toBeGreaterThan(result.carrotTotal * .35)
    expect(events.filter(e => e.type === 'fall').length).toBeLessThanOrEqual(1)
    // 1ステージは だいたい 1ぷん くらい。
    expect(world.frame).toBeLessThan(60 * 90)
  })
})
