import { createElement as h } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

// lets a test open a phone screen as if the player had already tapped (server rendering has no clicks)
const forced = vi.hoisted(() => ({ queue: [] }))
vi.mock('react', async (orig) => { const React = await orig(); return { ...React, useState: (init) => React.useState(forced.queue.length ? forced.queue.shift() : init) } })

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const ok = (st, pid, msg) => expect(E.handle(st, pid, msg, ctx())).toBe(null)
const no = (st, pid, msg) => expect(E.handle(st, pid, msg, ctx())).toEqual(expect.any(String))
// p0 to play: hands and the rest of the deck are given
function table(hands, deck = [1, 1, 1, 1, 1, 1], n = hands.length) {
  const st = E.create(ids(n), {}, ctx())
  st.turn = 'p0'; st.safe = {}
  st.order.forEach((p, i) => { st.hands[p] = hands[i].slice() })
  st.deck = deck.slice()
  return st
}
const play = (v, to, guess) => ({ a: 'play', v, to, guess })

describe('setup', () => {
  it('builds the deck for the table size and gives the starter a second card', () => {
    for (let n = 2; n <= 6; n++) {
      const st = E.create(ids(n), {}, ctx())
      const all = st.deck.length + st.faceUp.length + 1 + st.order.reduce((s, p) => s + st.hands[p].length, 0)
      expect(all).toBe(n <= 4 ? 16 : 22)
      expect(st.faceUp.length).toBe(n === 2 ? 3 : 0)
      for (const p of st.order) expect(st.hands[p].length).toBe(p === st.turn ? 2 : 1)
      expect(st.target).toBe(n === 2 ? 5 : n === 3 ? 4 : 3)
    }
    expect(E.create(ids(4), { target: 7 }, ctx()).target).toBe(7)
  })
})

describe('roles', () => {
  it('1 guesses: right knocks out, wrong does nothing, 1 cannot be guessed', () => {
    const st = table([[1, 4], [5], [3]])
    no(st, 'p0', play(1, 'p1', 1))
    no(st, 'p0', play(1, 'p1', '5'))
    no(st, 'p0', play(1, 'p0', 5))
    no(st, 'p0', play(1))
    ok(st, 'p0', play(1, 'p1', 5))
    expect(st.out.p1).toBe(true)
    expect(st.discards.p1).toEqual([5])
    expect(st.turn).toBe('p2')
    const miss = table([[1, 4], [5], [3]])
    ok(miss, 'p0', play(1, 'p1', 2))
    expect(miss.out.p1).toBeUndefined()
  })
  it('2 peeks privately', () => {
    const st = table([[2, 4], [8], [3]])
    ok(st, 'p0', play(2, 'p1'))
    expect(E.priv(st, 'p0').note).toMatchObject({ t: 'peek', who: 'p1', v: 8 })
    expect(E.priv(st, 'p2').note).toBe(null)
    expect(E.pub(st)).not.toHaveProperty('hands')
    expect(E.pub(st).result).toBe(null)
  })
  it('3 compares: lower is out, equal nothing', () => {
    const st = table([[3, 6], [5], [2]])
    ok(st, 'p0', play(3, 'p1'))
    expect(st.out.p1).toBe(true)
    const tie = table([[3, 5], [5], [2]])
    ok(tie, 'p0', play(3, 'p1'))
    expect(tie.out).toEqual({})
    const lose = table([[3, 2], [5], [2]])
    ok(lose, 'p0', play(3, 'p1'))
    expect(lose.out.p0).toBe(true)
  })
  it('4 protects until your next turn', () => {
    const st = table([[4, 6], [1], [3]])
    ok(st, 'p0', play(4))
    expect(st.safe.p0).toBe(true)
    expect(E.targets(st, 'p1', 1)).toEqual(['p2'])
    ok(st, 'p1', play(1, 'p2', 8))
    E.onTimer(st, 't', ctx())
    expect(st.turn).toBe('p0')
    expect(st.safe.p0).toBeUndefined()
  })
  it('a card with everyone else protected has no effect', () => {
    const st = table([[3, 2], [8]])
    st.safe.p1 = true
    ok(st, 'p0', play(3))
    expect(st.out).toEqual({})
    expect(st.turn).toBe('p1')
  })
  it('5 forces a discard and redraw; discarding the Spirit Heart is fatal', () => {
    const st = table([[5, 2], [3], [4]], [6, 7, 1, 1])
    ok(st, 'p0', play(5, 'p1'))
    expect(st.discards.p1).toEqual([3])
    expect(st.hands.p1[0]).toBe(6)
    const dead = table([[5, 2], [8], [4]])
    ok(dead, 'p0', play(5, 'p1'))
    expect(dead.out.p1).toBe(true)
    const self = table([[5, 2], [8], [4]], [7, 1, 1])
    ok(self, 'p0', play(5, 'p0'))
    expect(self.hands.p0).toEqual([7])
  })
  it('5 on the last card takes the card set aside', () => {
    const st = table([[5, 2], [3]], [])
    st.burn = 8
    ok(st, 'p0', play(5, 'p1'))
    expect(st.result.hands.p1).toBe(8)
    expect(st.result.winners).toEqual(['p1'])
  })
  it('6 swaps hands', () => {
    const st = table([[6, 2], [8], [4]])
    ok(st, 'p0', play(6, 'p1'))
    expect(st.hands.p0).toEqual([8])
    expect(st.hands.p1[0]).toBe(2)
  })
  it('7 must be played alongside 5 or 6', () => {
    for (const other of [5, 6]) {
      const st = table([[7, other], [3], [4]])
      expect(E.priv(st, 'p0').must7).toBe(true)
      no(st, 'p0', play(other, 'p1'))
      E.onTimer(st, 't', ctx())
      expect(st.discards.p0).toEqual([7])
    }
  })
  it('8 puts you out if you play it', () => {
    const st = table([[8, 2], [3], [4]])
    ok(st, 'p0', play(8))
    expect(st.out.p0).toBe(true)
    expect(st.discards.p0).toEqual([8, 2])
  })
  it('the deck running out: high card wins, discards break ties, target ends the match', () => {
    const st = table([[4, 6], [6], [2]], [])
    st.discards = { p0: [], p1: [5], p2: [] }
    ok(st, 'p0', play(4))
    expect(st.phase).toBe('result')
    expect(st.result.winners).toEqual(['p1'])
    expect(st.scores.p1).toBe(1)
    expect(E.pub(st).result.hands).toEqual({ p0: 6, p1: 6, p2: 2 })
    E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect([st.phase, st.round, st.turn]).toEqual(['play', 2, 'p1'])
    st.scores.p1 = st.target - 1
    st.hands = { p0: [2], p1: [1, 8], p2: [3] }; st.deck = []; st.safe = {}
    ok(st, 'p1', play(1, 'p0', 7))
    expect(st.phase).toBe('over')
    expect(E.pub(st).scores.p1).toBe(st.target)
  })
  it('garbage is harmless', () => {
    const st = table([[1, 4], [5], [3]])
    for (const m of [undefined, null, {}, { a: 'play' }, { a: 'play', v: '1' }, { a: 'play', v: 1e12 }, { a: 'play', v: 1, to: {} }, { a: 'play', v: 1, to: 'p1', guess: 99 }, { a: 'play', v: [1] }, { a: '__proto__' }, { a: 'next' }]) {
      for (const p of ['p0', 'p1', 'ghost', null]) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
    }
    expect([st.turn, st.hands.p0]).toEqual(['p0', [1, 4]])
    expect(E.priv(st, 'ghost')).toBe(null)
  })
})

describe('computer players', () => {
  it('finish matches at every size', () => {
    for (let n = 2; n <= 6; n++) {
      for (let game = 0; game < 40; game++) {
        const st = E.create(ids(n), {}, ctx())
        let i = 0
        for (; i < 3000 && st.phase !== 'over'; i++) {
          let acted = false
          for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, m, ctx())).toBe(null); acted = true; break } }
          if (!acted) E.onTimer(st, 't', ctx())
        }
        expect(st.phase).toBe('over')
        expect(Math.max(...Object.values(st.scores))).toBeGreaterThanOrEqual(st.target)
      }
    }
  }, 60000)
  it('timers alone also finish', () => {
    for (let n = 2; n <= 6; n++) {
      const st = E.create(ids(n), {}, ctx())
      for (let i = 0; i < 3000 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
      expect(st.phase).toBe('over')
    }
  })
})

describe('screens render', () => {
  const players = ids(6).map((id) => ({ id, name: 'N' + id, avatar: '🐇' }))
  const render = (st) => {
    const mg = E.pub(st)
    for (const t of [(zh) => zh, (_, en) => en]) {
      expect(renderToString(h(G.TV, { v: { players, mg }, t, name: (p) => 'N' + p }))).toContain('Np0')
      for (const pid of [...st.order, 'ghost']) renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid, mg: E.priv(st, pid) }, send() {}, t }))
    }
  }
  it('through whole matches', () => {
    for (const n of [2, 6]) {
      const st = E.create(ids(n), { target: 3 }, ctx())
      render(st)
      for (let i = 0; i < 400 && st.phase !== 'over'; i++) {
        const m = st.turn && E.botMove(st, st.turn)
        if (m) ok(st, st.turn, m); else E.onTimer(st, 't', ctx())
        render(st)
      }
      expect(st.phase).toBe('over')
    }
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set() {} }))
  }, 60000)
  it('with every kind of private note', () => {
    for (const v of [2, 3, 6]) {
      const st = table([[v, 4], [8], [3]])
      ok(st, 'p0', play(v, 'p1'))
      render(st)
    }
    render(table([[7, 5], [8], [3]]))
  })
})

describe('phone after a tap', () => {
  const players = ids(3).map((id) => ({ id, name: 'N' + id, avatar: '🐇' }))
  const open = (st, state) => {
    forced.queue = state.slice()
    return renderToString(h(G.Phone, { pub: { players, mg: E.pub(st) }, me: { pid: 'p0', mg: E.priv(st, 'p0') }, send() {}, t: (zh) => zh }))
  }
  it('shows targets, the guess grid and the confirm button for every card', () => {
    for (let v = 1; v <= 8; v++) {
      const st = table([[v, 2], [3], [4]])
      const html = open(st, [0, null, null])
      expect(html).toContain([1, 2, 3, 5, 6].includes(v) ? '选一个目标' : '打出')
    }
    expect(open(table([[1, 2], [3], [4]]), [0, 'p1', 5])).toContain('猜对方是谁')
    const shut = table([[3, 2], [3], [4]])
    shut.safe = { p1: true, p2: true }
    expect(open(shut, [0, null, null])).toContain('打出后无效果')
  })
})
