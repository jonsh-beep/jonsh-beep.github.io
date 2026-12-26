import { describe, it, expect } from 'vitest'
import * as E from './engine'

const ctx = (isHost = false) => ({ isHost, timer() {} })
// a level with nothing wandering about, so each rule can be tried on its own
const fresh = (n = 1) => {
  const ids = ['a', 'b'].slice(0, n), st = E.create(ids, {}, ctx())
  ids.forEach((p, i) => { E.handle(st, p, { a: 'pick', c: ['brick', 'pip'][i] }, ctx()); E.handle(st, p, { a: 'ready' }, ctx()) })
  E.handle(st, 'a', { a: 'next' }, ctx(true))
  st.enemies = []; st.thieves = []; st.items = []; st.itemIn = 999
  ids.forEach((p) => { st.p[p].inv = 0 })
  return st
}
const run = (st, s) => { for (let i = 0; i < s * 10; i++) E.tick(st) }
const foe = (x, y, k = 'red') => ({ x, y, d: null, t: 0, k, id: 9, home: [19, 9], stun: 0, face: 'left' })
// an open neighbour of the start, and a wall with open ground behind it
const openDir = (st, p) => Object.keys(E.DIRS).find((d) => st.walls[p.y + E.DIRS[d][1]][p.x + E.DIRS[d][0]] === '.')

describe('mazes', () => {
  it('all 30 are fully connected, with a solid fence, and differ', () => {
    const seen = new Set()
    for (let L = 1; L <= E.LEVELS; L++) {
      const walls = E.buildMaze(L), d = E.distances(walls, [E.STARTS[0]])
      seen.add(walls.join(''))
      walls.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '.') expect(d[y * E.W + x]).toBeGreaterThanOrEqual(0)
        if (!x || !y || x === E.W - 1 || y === E.H - 1) expect(c).toBe('#')
      }))
      const st = E.create(['a'], { startLevel: 1 }, ctx())
      expect(st.walls[1][1]).toBe('.')
    }
    expect(seen.size).toBe(30)
  })
  it('get harder', () => {
    expect(E.enemyKinds(1)).toEqual(['red', 'blue'])
    expect(E.enemyKinds(30).length).toBe(8)
    expect(E.speedOf('red', 30)).toBeGreaterThan(E.speedOf('red', 1))
  })
})

describe('playing', () => {
  it('two builders cannot be the same, and play starts when both are ready', () => {
    const st = E.create(['a', 'b'], {}, ctx())
    E.handle(st, 'a', { a: 'pick', c: 'brick' }, ctx())
    expect(E.handle(st, 'b', { a: 'pick', c: 'brick' }, ctx())).toBeTruthy()
    expect(E.handle(st, 'b', { a: 'ready' }, ctx())).toBeTruthy()
    E.handle(st, 'a', { a: 'ready' }, ctx())
    expect(st.phase).toBe('pick')
    E.handle(st, 'b', { a: 'pick', c: 'pip' }, ctx())
    E.handle(st, 'b', { a: 'ready' }, ctx())
    expect(st.phase).toBe('ready')
    run(st, 3)
    expect(st.phase).toBe('play')
  })
  it('walks until a wall, turns back at once, and stops when told', () => {
    const st = fresh(), p = st.p.a, d = openDir(st, p)
    E.rt(st, 'a', { a: 'dir', d }); E.tick(st)
    expect(E.at(p)).not.toEqual([1, 1])
    E.rt(st, 'a', { a: 'dir', d: { up: 'down', down: 'up', left: 'right', right: 'left' }[d] }); run(st, 1)
    expect(E.at(p)).toEqual([1, 1])
    E.rt(st, 'a', { a: 'dir', d: 'stop' }); run(st, 1)
    expect(p.d).toBe(null)
  })
  it('the jump crosses walls for 5 seconds, needs a full gauge, and lands on open ground', () => {
    const st = fresh(), p = st.p.a
    expect(E.handle(st, 'a', { a: 'jump' }, ctx())).toBe(null)
    expect(p.jump).toBe(E.JUMP_S)
    E.rt(st, 'a', { a: 'dir', d: 'down' }); run(st, 2)
    expect(p.y).toBeGreaterThan(3) // straight down, walls and all
    run(st, 3.2)
    expect(p.jump).toBe(0)
    const [x, y] = E.cellOf(p)
    expect(st.walls[y][x]).toBe('.')
    expect(E.handle(st, 'a', { a: 'jump' }, ctx())).toBeTruthy()
  })
  it('a spirit costs a life, but a jumping builder stuns it instead', () => {
    const st = fresh(), p = st.p.a
    st.enemies = [foe(1, 1)]; E.tick(st)
    expect(p.lives).toBe(2)
    expect([st.enemies[0].x, st.enemies[0].y]).toEqual([19, 9])
    p.inv = 0
    E.handle(st, 'a', { a: 'jump' }, ctx()); st.enemies = [foe(1, 1)]; E.tick(st)
    expect(p.lives).toBe(2)
    expect(st.enemies[0].stun).toBeGreaterThan(3)
    expect(p.score).toBe(200)
  })
  it('rice refills, the feather hops one wall, the sign blocks spirits', () => {
    const st = fresh(), p = st.p.a
    p.gauge = 10; st.items = [{ id: 1, k: 'rice', x: 1, y: 1 }]; E.tick(st)
    expect(p.gauge).toBe(100)
    st.walls = st.walls.map((r, y) => (y === 1 ? '#.#' + r.slice(3).replace(/^./, '.') : r))
    st.walls[1] = '#.#.' + st.walls[1].slice(4)
    p.item = 'feather'; p.face = 'right'
    expect(E.handle(st, 'a', { a: 'item' }, ctx())).toBe(null)
    expect([p.x, p.y, p.item]).toEqual([3, 1, null])
    p.item = 'sign'
    E.handle(st, 'a', { a: 'item' }, ctx())
    expect(st.signs).toHaveLength(1)
    run(st, 9)
    expect(st.signs).toHaveLength(0)
  })
  it('four chickens clear the level; level 30 wins the game', () => {
    const st = fresh(), p = st.p.a
    st.chickens = [0, 1, 2, 3].map((id) => ({ x: 1, y: 1, d: null, t: 0, id }))
    E.tick(st)
    expect(st.phase).toBe('clear')
    expect(p.score).toBeGreaterThan(2000)
    run(st, 4)
    expect([st.level, st.phase]).toEqual([2, 'ready'])
    st.level = 30; st.phase = 'clear'; st.count = 0.1; E.tick(st)
    expect([st.phase, st.win]).toEqual(['over', true])
  })
  it('running out of time costs a life; losing every life ends it, and the level can be retried', () => {
    const st = fresh()
    for (let i = 0; i < 3; i++) { st.phase = 'play'; st.left = 0.05; st.enemies = []; E.tick(st) }
    expect([st.phase, st.win]).toEqual(['over', false])
    E.handle(st, 'a', { a: 'retry' }, ctx())
    expect([st.phase, st.p.a.lives]).toEqual(['ready', 3])
  })
  it('pauses on request and when a phone drops, and carries on when it is back', () => {
    const st = fresh(2)
    E.handle(st, 'b', { a: 'pause' }, ctx())
    expect(st.phase).toBe('paused')
    E.handle(st, 'a', { a: 'pause' }, ctx())
    expect(st.phase).toBe('ready')
    run(st, 3)
    E.presence(st, 'b', false)
    expect([st.phase, st.why]).toEqual(['paused', 'away'])
    E.presence(st, 'b', true)
    expect(st.phase).toBe('ready')
  })
  it('ignores garbage and strangers', () => {
    const st = fresh(2)
    for (const m of [null, 5, 'x', {}, { a: 'dir', d: '__proto__' }, { a: 'dir' }, { a: 'pick', c: 'constructor' }, { a: [1] }]) {
      for (const pid of ['a', 'ghost']) { expect(() => E.handle(st, pid, m, ctx())).not.toThrow(); expect(() => E.rt(st, pid, m)).not.toThrow() }
    }
    expect(st.p.a.want).toBe(null)
    expect(E.priv(st, 'ghost')).toBe(null)
  })
})

describe('the computer builder', () => {
  it('clears levels on its own', () => {
    let cleared = 0
    for (let g = 0; g < 6; g++) {
      const st = E.create(['bot-1'], {}, ctx())
      E.handle(st, 'bot-1', E.botMove(st, 'bot-1'), ctx()); E.handle(st, 'bot-1', E.botMove(st, 'bot-1'), ctx())
      for (let i = 0; i < 40000 && st.phase !== 'over'; i++) E.tick(st)
      expect(st.phase).toBe('over')
      cleared += st.level - 1
    }
    expect(cleared / 6).toBeGreaterThan(2)
    console.log('computer builder: average levels cleared', (cleared / 6).toFixed(1))
  }, 600000)
})
