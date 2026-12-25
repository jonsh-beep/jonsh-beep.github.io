import { describe, it, expect } from 'vitest'
import * as V from './valley'
import { World } from './world'
import { allGames } from '../mini/registry'

describe('spirit valley', () => {
  it('puts every road node, district centre and spawn point on walkable ground', () => {
    const bad = Object.entries(V.NODES).filter(([, p]) => !V.walkable(p.x, p.y)).map(([k]) => k)
    expect(bad).toEqual([])
    V.ZONES.filter((z) => z.id !== 'plaza').forEach((z) => expect([z.id, V.walkable(z.x, z.y)]).toEqual([z.id, true]))
    for (let i = 0; i < 24; i++) { const p = V.spawnPoint(i); expect([i, V.walkable(p.x, p.y)]).toEqual([i, true]) }
  })
  it('keeps road edges walkable along their whole length', () => {
    const bad = V.EDGES.filter(([a, b]) => Array.from({ length: 21 }, (_, i) => i / 20).some((t) => {
      const A = V.NODES[a], B = V.NODES[b]
      return !V.walkable(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t)
    })).map(([a, b]) => `${a}-${b}`)
    expect(bad).toEqual([])
  })
  it('blocks the fountain, the river and the cliffs', () => {
    expect(V.walkable(0.50 * V.W, 0.53 * V.H)).toBe(false)
    expect(V.walkable(0.90 * V.W, 0.60 * V.H)).toBe(false)
    expect(V.walkable(0.95 * V.W, 0.10 * V.H)).toBe(false)
    expect(V.walkable(0.33 * V.W, 0.62 * V.H)).toBe(false)
  })
  it('routes over the bridges', () => {
    expect(V.route('pS', 'm3')).toContain('bLw')
    expect(V.route('pS', 's4')).toContain('bRm')
    expect(V.route('pS', 't9')).toContain('t5')
  })
  it('lists every game in exactly one district', () => {
    const listed = V.ZONES.flatMap((z) => z.games)
    expect(new Set(listed).size).toBe(listed.length)
    expect(allGames().map((g) => g.id).filter((id) => !listed.includes(id))).toEqual([])
  })
  it('frames the players without ever showing past the map', () => {
    expect(V.cameraTarget([], false).zoom).toBe(1.65)
    const far = V.cameraTarget([V.zoneById('tavern'), V.zoneById('shrine'), V.zoneById('arena')], false)
    expect(far.zoom).toBeLessThan(1.3)
    for (const pts of [[{ x: 0, y: 0 }], [{ x: V.W, y: V.H }], [{ x: 100, y: 100 }, { x: 2400, y: 1300 }]]) {
      const c = V.cameraTarget(pts, false)
      expect(c.x - V.W / c.zoom / 2).toBeGreaterThanOrEqual(-0.01)
      expect(c.x + V.W / c.zoom / 2).toBeLessThanOrEqual(V.W + 0.01)
      expect(c.y + V.H / c.zoom / 2).toBeLessThanOrEqual(V.H + 0.01)
    }
    expect(V.cameraTarget([V.zoneById('tavern')], true)).toEqual({ x: V.W / 2, y: V.H / 2, zoom: 1 })
  })
  it('walks a player to each district along the road and lets them teleport', () => {
    const w = new World()
    w.teleport('a', 'shrine')
    expect(w.portals(['a'])).toEqual({ shrine: ['a'] })
    // computer players follow the host there on foot
    w.ai = { bots: new Set(['bot-1', 'bot-2']), host: () => 'a' }
    let now = 1000
    for (let i = 0; i < 1500; i++) { now += 33; w.step(0.033, now) }
    expect(w.portals(['bot-1', 'bot-2']).shrine).toHaveLength(2)
  })
})
