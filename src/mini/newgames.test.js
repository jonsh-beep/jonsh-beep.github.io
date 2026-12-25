import { describe, it, expect } from 'vitest'
import * as G from './guessnum/engine'
import * as S from './stack/engine'
import * as B from './battleship/engine'
import * as D from './ducks/engine'

const ids = ['a', 'b', 'c']
const ctx = (isHost = false) => ({ isHost, timer: () => {} })

describe('guess the number', () => {
  it('closes the range and blows up on the secret', () => {
    const st = G.create(ids, { rounds: 1 }, ctx())
    st.secret = 40
    expect(G.handle(st, 'a', { a: 'guess', v: 50 }, ctx())).toBe(null)
    expect([st.lo, st.hi]).toEqual([0, 50])
    expect(G.handle(st, 'b', { a: 'guess', v: 60 }, ctx())).toBeTruthy()
    G.handle(st, 'b', { a: 'guess', v: 40 }, ctx())
    expect(st.result.delta).toEqual({ a: 1, b: 0, c: 1 })
  })
  it('marks codes as A and B', () => {
    expect(G.mark('1234', '1243')).toEqual([2, 2])
    expect(G.validCode('1123', 4)).toBe(false)
  })
})

describe('house stack', () => {
  it('cuts the overhang, keeps width when perfect and falls on a miss', () => {
    const tw = { floors: [{ x: 30, w: 40 }], down: false, streak: 0 }
    S.drop(tw, 40)
    expect(tw.floors[1]).toMatchObject({ x: 40, w: 30, mid: 60 })
    S.drop(tw, 40.5)
    expect(tw.floors[2]).toMatchObject({ x: 40, w: 30 })
    expect(S.drop(tw, 75).down).toBe(true)
  })
  it('ignores a second tap meant for a floor already placed', () => {
    const st = S.create(ids, {}, ctx())
    S.handle(st, 'a', { a: 'drop', x: 30, floor: 1 }, ctx())
    S.handle(st, 'a', { a: 'drop', x: 30, floor: 1 }, ctx())
    expect(S.height(st.towers.a)).toBe(1)
  })
})

describe('battleship', () => {
  it('lays fleets inside the sea without overlaps', () => {
    for (const n of [2, 8]) for (let i = 0; i < 30; i++) {
      const size = B.sizeFor(n), ships = B.randomFleet(n), cells = ships.flatMap((s) => B.cellsOf(s, size))
      expect(new Set(cells).size).toBe(B.fleetFor(n).reduce((a, b) => a + b))
      ships.forEach((s) => expect(B.fits(s, [], size)).toBe(true))
    }
    expect(B.fits({ x: 9, y: 0, h: true, len: 2 }, [], 10)).toBe(false)
  })
  it('gives another shot on a hit and names a winner', () => {
    const st = B.create(['a', 'b'], {}, ctx())
    B.handle(st, 'a', { a: 'ready' }, ctx()); B.handle(st, 'b', { a: 'ready' }, ctx())
    st.turn = 'a'
    const cells = st.ships.b.flatMap((s) => B.cellsOf(s, st.size))
    for (const c of cells) expect(B.handle(st, 'a', { a: 'fire', target: 'b', cell: c }, ctx())).toBe(null)
    expect(st.phase).toBe('over')
    expect(st.winner).toBe('a')
    expect(B.pub(st).boards.a.ships.length).toBe(5)
  })
})

describe('duck catch', () => {
  it('scores a duck under the net and respects the cooldown', () => {
    const st = D.create(ids, {}, ctx())
    st.ducks = [{ id: 99, kind: 'gold', x: 0.5, y: 0.5, vx: 0, vy: 0, born: Date.now() }]
    D.handle(st, 'a', { a: 'catch', x: 0.5, y: 0.5 }, ctx())
    expect(st.scores.a).toBe(30)
    expect(st.streak.a).toBe(1)
    D.handle(st, 'a', { a: 'catch', x: 0.5, y: 0.5 }, ctx())
    expect(st.events.length).toBe(1)
    D.rt(st, 'b', { x: 5, y: -1 })
    expect(st.nets.b).toEqual({ x: 1, y: 0 })
  })
})
