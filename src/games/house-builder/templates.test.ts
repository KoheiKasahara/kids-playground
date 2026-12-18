import { describe, expect, test } from 'vitest'
import { HOUSE_TYPES, SHAPES, findShape } from './data'
import { createDesign, fits, floorCount, frontEdge, roomAt, roomSize, roomsOn } from './plan'
import { PLAN_TEMPLATES, applyPlanTemplate } from './templates'

describe('house-builder templates', () => {
  test('ぜんぶの かいすう・かたち・おてほんで、かさなりなく げんかん・かいだん・ろうかが そろう', () => {
    for (const type of HOUSE_TYPES) {
      for (const shape of SHAPES) {
        for (const template of PLAN_TEMPLATES) {
          const label = `${type.id}/${shape.id}/${template.id}`
          const base = {
            ...createDesign(type.id, shape.id),
            exterior: { ...createDesign(type.id, shape.id).exterior, wall: 'brick' as const, roof: 'kawara' as const },
          }
          const applied = applyPlanTemplate(base, template.id)
          expect(applied.houseType, label).toBe(type.id)
          expect(applied.shape, label).toBe(shape.id)
          expect(applied.exterior, label).toEqual(base.exterior)

          const shapeDef = findShape(shape.id)
          const front = frontEdge(shapeDef)
          const floors = floorCount(applied)

          // すべての へやが ゆかに おさまり、かさならない。
          for (const room of applied.rooms) {
            expect(fits(applied, room), `${label} room ${room.id}`).toBe(true)
          }

          // 1かいには おもてに めんした げんかんが ある。
          const entrance = roomsOn(applied, 0).find((r) => r.type === 'entrance')
          expect(entrance, label).toBeDefined()
          const es = roomSize(entrance!)
          const onFront = Array.from({ length: es.w }, (_, i) => front[entrance!.x + i] === entrance!.y + es.h).some(Boolean)
          expect(onFront, label).toBe(true)

          // 2かいだて いじょうは、すべての かいの おなじ ところに かいだんが ある。
          if (floors > 1) {
            const firstStairs = roomsOn(applied, 0).find((r) => r.type === 'stairs')
            expect(firstStairs, label).toBeDefined()
            for (let f = 1; f < floors; f++) {
              const s = roomsOn(applied, f).find((r) => r.type === 'stairs')
              expect(s, `${label} floor ${f}`).toMatchObject({ x: firstStairs!.x, y: firstStairs!.y, size: firstStairs!.size, turned: firstStairs!.turned })
            }
          }

          // どの かいにも へやが おかれ、あきマス（自動ろうか）も のこる。
          for (let f = 0; f < floors; f++) {
            expect(roomsOn(applied, f).length, `${label} floor ${f}`).toBeGreaterThanOrEqual(2)
            let emptyFloorCells = 0
            for (let y = 0; y < shapeDef.height; y++) {
              for (let x = 0; x < shapeDef.width; x++) {
                if (shapeDef.mask[y][x] && !roomAt(applied, f, x, y)) emptyFloorCells++
              }
            }
            expect(emptyFloorCells, `${label} floor ${f} corridor`).toBeGreaterThan(0)
          }
        }
      }
    }
  })
})
