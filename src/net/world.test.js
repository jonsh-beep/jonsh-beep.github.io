import { describe, it, expect } from 'vitest'
import { World, GRAB } from './world'
import { walkable } from './valley'

// two people standing together, a third far off; time is passed in by hand
const setup = () => {
  const w = new World()
  const a = w.ensure('a'), b = w.ensure('b'), c = w.ensure('c')
  Object.assign(b, { x: a.x + 40, y: a.y, dx: a.x + 40, dy: a.y })
  Object.assign(c, { x: a.x + 900, y: a.y, dx: a.x + 900, dy: a.y })
  const events = []
  w.on((kind, d) => events.push(d.k || kind))
  const run = (from, to) => { for (let t = from; t <= to; t += 16) w.step(0.016, t) }
  return { w, a, b, c, events, run }
}

describe('grab and throw', () => {
  it('picks up whoever is beside you and carries them', () => {
    const { w, a, b, c, run } = setup()
    w.input('a', { type: 'grab', on: true }, 1000)
    expect([a.carry, b.by, c.by]).toEqual(['b', 'a', null])
    w.input('b', { type: 'move', vx: 1, vy: 0 }, 1010) // the carried one cannot walk off
    run(1016, 1200)
    expect([b.x, b.y]).toEqual([a.x, a.y])
    expect(b.lift).toBe(GRAB.lift)
  })
  it('throws on release: they land on open ground, dizzy and safe for a while', () => {
    const { w, a, b, events, run } = setup()
    w.input('a', { type: 'grab', on: true }, 1000)
    run(1016, 1100)
    w.input('a', { type: 'grab', on: false }, 1100)
    expect(a.carry).toBeNull()
    run(1116, 1100 + GRAB.flyMs + 40)
    expect(b.fly).toBeNull()
    expect(b.lift).toBe(0)
    expect(walkable(b.x, b.y)).toBe(true)
    expect(events).toContain('dizzy')
    w.input('a', { type: 'grab', on: true }, 1800) // cannot be grabbed again straight away
    expect(a.carry).toBeNull()
  })
  it('lets go by itself, so a lost phone never keeps anyone', () => {
    const { w, a, b, run } = setup()
    w.input('a', { type: 'grab', on: true }, 1000)
    run(1016, 1000 + GRAB.carryMs + GRAB.flyMs + 100)
    expect([a.carry, b.by, b.fly]).toEqual([null, null, null])
  })
  it('says so when there is nobody to grab, and frees both when one teleports or leaves', () => {
    const { w, a, b, events } = setup()
    w.input('c', { type: 'grab', on: true }, 1000)
    w.input('c', { type: 'grab', on: false }, 1100)
    expect(events).toContain('miss')
    w.input('a', { type: 'grab', on: true }, 1200)
    w.input('b', { type: 'teleport', zone: 'plaza' }, 1300)
    expect([a.carry, b.by]).toEqual([null, null])
    b.safeUntil = 0; Object.assign(b, { x: a.x + 10, y: a.y })
    w.input('a', { type: 'grab', on: true }, 1400)
    delete w.p.a
    w.step(0.016, 1416)
    expect([b.by, b.lift]).toEqual([null, 0])
  })
})
