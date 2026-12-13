import { expect, it } from 'vitest'
import { brushDeposit, nearestDig, readSherds, siteHasBrush } from './archaeology'
import { decodeGrid, encodeGrid } from './saveCodec'
import { createWorld, materialCode, undoChanges } from './world'

const at = { x: 8, y: 3, z: 8 }
it.each([
  ['suspicious_sand', 'brushed_sand', 'etched_sand', 'sand', 'sun_sherd'],
  ['suspicious_gravel', 'brushed_gravel', 'etched_gravel', 'gravel', 'wave_sherd'],
] as const)('restores the brush marks on %s and gives exactly one sherd on the final stroke', (fresh, dusty, exposed, ground, sherd) => {
  const grid = createWorld()
  grid.change(write => write(at, materialCode(fresh)))
  expect(brushDeposit(grid, at)).toMatchObject({ progress: 1, sherd: undefined })
  expect(grid.materialAt(at)).toBe(dusty)
  const loaded = decodeGrid(encodeGrid(grid))!
  expect(brushDeposit(loaded, at)).toMatchObject({ progress: 2, sherd: undefined })
  expect(loaded.materialAt(at)).toBe(exposed)
  const final = brushDeposit(loaded, at)!
  expect(final).toMatchObject({ progress: 3, sherd })
  expect(loaded.materialAt(at)).toBe(ground)
  expect(brushDeposit(loaded, at)).toBeNull()
  undoChanges(loaded, final.changes)
  expect(loaded.materialAt(at)).toBe(exposed)
})
it('loads only known sherds, once each, and accepts saves from before excavation', () => {
  expect(readSherds(['wave_sherd', 'sun_sherd', 'wave_sherd', 'flower'])).toEqual(['sun_sherd', 'wave_sherd'])
  expect(readSherds(undefined)).toBeUndefined()
  expect(readSherds(['flower'])).toBeUndefined()
})

it('maps the nearest exposed dig and its brush until the sherd is recovered', () => {
  const grid = createWorld(), other = { ...at, x: 12 }, brush = { ...at, z: 7 }
  grid.change(write => {
    write(at, materialCode('etched_sand'))
    write(brush, materialCode('archaeology_brush'))
    write(other, materialCode('suspicious_gravel'))
    write({ ...other, y: 4 }, materialCode('plank'))
  })
  expect(nearestDig(grid, other)).toEqual(at)
  expect(siteHasBrush(grid, at)).toBe(true)
  brushDeposit(grid, at)
  expect(nearestDig(grid, at)).toBeNull()
  grid.change(write => write({ ...other, y: 4 }, 0))
  expect(nearestDig(grid, at)).toEqual(other)
  expect(siteHasBrush(grid, other)).toBe(false)
})
