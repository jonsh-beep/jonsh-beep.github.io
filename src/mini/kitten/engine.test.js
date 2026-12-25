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
// a table with known hands and deck; p0 to play
function table(n, hands = {}, deck) {
  const st = E.create(ids(n), {}, ctx())
  st.turn = 'p0'
  for (const p of st.order) st.hands[p] = (hands[p] || ['fish']).slice()
  st.deck = deck ? deck.slice() : ['yarn', 'bell', 'lantern', ...Array(n - 1).fill('boom'), 'yarn']
  return st
}
const passAll = (st) => { for (const p of st.alive) if (st.phase === 'nope') E.handle(st, p, { a: 'pass' }, ctx()) }

describe('setup', () => {
  it('deals one catnip each and hides one cat fewer than there are players', () => {
    for (let n = 2; n <= 5; n++) {
      const st = E.create(ids(n), {}, ctx())
      for (const p of st.order) { expect(st.hands[p].length).toBe(5); expect(st.hands[p]).toContain('nip'); expect(st.hands[p]).not.toContain('boom') }
      expect(st.deck.filter((c) => c === 'boom').length).toBe(n - 1)
      expect(st.deck.filter((c) => c === 'nip').length).toBe(n === 2 ? 2 : 6 - n)
    }
    expect(E.create(ids(3), { hand: 6 }, ctx()).hands.p0.length).toBe(7)
  })
})

describe('rules', () => {
  it('drawing ends the turn', () => {
    const st = table(3)
    ok(st, 'p0', { a: 'draw' })
    expect(st.hands.p0).toEqual(['fish', 'yarn'])
    expect(st.turn).toBe('p1')
    no(st, 'p0', { a: 'draw' })
  })
  it('a cat without catnip knocks you out, and the last one wins', () => {
    const st = table(3, {}, ['boom', 'boom', 'fish'])
    ok(st, 'p0', { a: 'draw' })
    expect(st.alive).toEqual(['p1', 'p2'])
    expect(st.hands.p0).toEqual([])
    expect(st.turn).toBe('p1')
    no(st, 'p0', { a: 'draw' })
    ok(st, 'p1', { a: 'draw' })
    expect(st.phase).toBe('over')
    expect(st.winner).toBe('p2')
    expect(E.pub(st).scores).toEqual({ p0: 0, p1: 1, p2: 2 })
  })
  it('catnip saves you and the cat goes back where you choose, secretly', () => {
    const st = table(2, { p0: ['nip'] }, ['boom', 'fish', 'yarn'])
    ok(st, 'p0', { a: 'draw' })
    expect(st.phase).toBe('place')
    expect(st.discard).toEqual(['nip'])
    no(st, 'p1', { a: 'place', pos: 0 })
    for (const pos of [-1, 3, 1.5, '1', 1e12, NaN]) no(st, 'p0', { a: 'place', pos })
    ok(st, 'p0', { a: 'place', pos: 2 })
    expect(st.deck).toEqual(['fish', 'yarn', 'boom'])
    expect(st.turn).toBe('p1')
    expect(JSON.stringify(E.pub(st).events)).not.toContain('pos')
  })
  it('skip ends one turn; attack gives the next player two', () => {
    const st = table(3, { p0: ['attack'], p1: ['skip'] })
    ok(st, 'p0', { a: 'play', k: 'attack' })
    expect(st.phase).toBe('nope')
    passAll(st)
    expect([st.turn, st.turns, st.phase]).toEqual(['p1', 2, 'turn'])
    ok(st, 'p1', { a: 'play', k: 'skip' }); passAll(st)
    expect([st.turn, st.turns]).toEqual(['p1', 1])
    ok(st, 'p1', { a: 'draw' })
    expect([st.turn, st.turns]).toEqual(['p2', 1])
  })
  it('peek is private and follows the deck; shuffle forgets it', () => {
    const st = table(3, { p0: ['peek', 'shuffle'] })
    ok(st, 'p0', { a: 'play', k: 'peek' }); passAll(st)
    expect(E.priv(st, 'p0').peek).toEqual(['yarn', 'bell', 'lantern'])
    expect(E.priv(st, 'p1').peek).toBe(null)
    expect(JSON.stringify(E.pub(st))).not.toContain('lantern')
    ok(st, 'p0', { a: 'play', k: 'shuffle' }); passAll(st)
    expect(E.priv(st, 'p0').peek).toBe(null)
    st.peeks.p1 = st.deck.slice(0, 3)
    const second = st.deck[1]
    st.deck[0] = 'fish'
    ok(st, 'p0', { a: 'draw' })
    expect(E.priv(st, 'p1').peek[0]).toBe(second)
  })
  it('favour lets the target choose what to give', () => {
    const st = table(3, { p0: ['favor'], p1: ['bell', 'nope'], p2: [] })
    no(st, 'p0', { a: 'play', k: 'favor' })
    no(st, 'p0', { a: 'play', k: 'favor', to: 'p0' })
    no(st, 'p0', { a: 'play', k: 'favor', to: 'p2' })
    ok(st, 'p0', { a: 'play', k: 'favor', to: 'p1' }); passAll(st)
    expect(st.phase).toBe('favor')
    no(st, 'p2', { a: 'give', k: 'bell' })
    no(st, 'p1', { a: 'give', k: 'nip' })
    ok(st, 'p1', { a: 'give', k: 'bell' })
    expect(st.hands.p0).toEqual(['bell'])
    expect(st.hands.p1).toEqual(['nope'])
    expect([st.phase, st.turn]).toEqual(['turn', 'p0'])
  })
  it('a matching pair steals a card without telling the table which', () => {
    const st = table(2, { p0: ['yarn', 'yarn', 'fish'], p1: ['mooncake'] })
    no(st, 'p0', { a: 'pair', k: 'fish', to: 'p1' })
    ok(st, 'p0', { a: 'pair', k: 'yarn', to: 'p1' }); passAll(st)
    expect(st.hands.p0).toEqual(['fish', 'mooncake'])
    expect(st.hands.p1).toEqual([])
    expect(E.priv(st, 'p1').note).toMatchObject({ t: 'lost', k: 'mooncake' })
    expect(JSON.stringify(E.pub(st))).not.toContain('mooncake')
  })
  it('no-way cancels, and can be cancelled back', () => {
    const st = table(3, { p0: ['skip', 'nope', 'skip'], p1: ['nope'] })
    ok(st, 'p0', { a: 'play', k: 'skip' })
    no(st, 'p0', { a: 'nope' })
    ok(st, 'p1', { a: 'nope', n: 0 })
    E.onTimer(st, 't', ctx())
    expect([st.phase, st.turn]).toEqual(['turn', 'p0'])
    st.hands.p1 = ['nope']
    ok(st, 'p0', { a: 'play', k: 'skip' })
    ok(st, 'p1', { a: 'nope' })
    no(st, 'p0', { a: 'nope', n: 0 }) // stale tap
    ok(st, 'p0', { a: 'nope', n: 1 })
    passAll(st)
    expect(st.turn).toBe('p1')
  })
  it('host skip and timers always move on; garbage is harmless', () => {
    const st = table(3)
    for (const m of [undefined, null, {}, { a: 5 }, { a: '__proto__' }, { a: 'play' }, { a: 'play', k: {} }, { a: 'play', k: 'boom' }, { a: 'pair', k: null, to: [] }, { a: 'nope', n: 1e9 }, { a: 'give' }, { a: 'place', pos: 1e9 }, { a: 'pass' }, { a: 'next' }]) {
      for (const p of ['p0', 'p1', 'ghost', null]) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
    }
    expect([st.phase, st.turn]).toEqual(['turn', 'p0'])
    ok(st, 'ghost', { a: 'draw' })
    expect(E.priv(st, 'ghost')).toBe(null)
    E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect(st.turn).toBe('p1')
  })
})

describe('computer players', () => {
  it('finish games at every size', () => {
    for (let n = 2; n <= 5; n++) {
      for (let game = 0; game < 60; game++) {
        const st = E.create(ids(n), { hand: game % 2 ? 6 : 4 }, ctx())
        let i = 0
        for (; i < 2000 && st.phase !== 'over'; i++) {
          let acted = false
          for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, m, ctx())).toBe(null); acted = true; break } }
          if (!acted) E.onTimer(st, 't', ctx())
          if (st.phase !== 'over') expect(st.deck.filter((c) => c === 'boom').length).toBe(st.alive.length - 1 - (st.phase === 'place' ? 1 : 0))
        }
        expect(st.phase).toBe('over')
        expect(st.scores[st.winner]).toBe(n - 1)
      }
    }
  }, 60000)
  it('timers alone also finish', () => {
    const st = E.create(ids(5), {}, ctx())
    for (let i = 0; i < 500 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
  })
})

describe('screens render', () => {
  const players = ids(5).map((id) => ({ id, name: 'N' + id, avatar: '🐇' }))
  const t = (zh) => zh, en = (_, e) => e
  const render = (st) => {
    const mg = E.pub(st)
    for (const tr of [t, en]) {
      expect(renderToString(h(G.TV, { v: { players, mg }, t: tr, name: (p) => 'N' + p }))).toContain('Np0')
      for (const pid of [...st.order, 'ghost']) renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid, mg: E.priv(st, pid) }, send() {}, t: tr }))
    }
  }
  it('in every phase', () => {
    const st = table(5, { p0: ['favor', 'peek', 'yarn', 'yarn', 'nip', 'nope', 'skip', 'skip'], p1: ['nope', 'bell', 'lantern'] }, ['boom', 'bell', 'fish', 'boom', 'boom', 'boom', 'yarn'])
    render(st)
    ok(st, 'p0', { a: 'play', k: 'peek' }); render(st)
    ok(st, 'p1', { a: 'nope' }); render(st)
    ok(st, 'p0', { a: 'nope' }); passAll(st); render(st)
    ok(st, 'p0', { a: 'play', k: 'favor', to: 'p1' }); passAll(st); expect(st.phase).toBe('favor'); render(st)
    ok(st, 'p1', { a: 'give', k: 'bell' }); render(st)
    ok(st, 'p0', { a: 'pair', k: 'yarn', to: 'p1' }); render(st); passAll(st)
    ok(st, 'p0', { a: 'draw' }); expect(st.phase).toBe('place'); render(st)
    ok(st, 'p0', { a: 'place', pos: 0 }); render(st)
    st.hands.p1 = []
    ok(st, 'p1', { a: 'draw' }); render(st)
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) { E.onTimer(st, 't', ctx()); render(st) }
    expect(st.phase).toBe('over')
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set() {} }))
  }, 30000)
})

describe('phone after a tap', () => {
  const players = ids(3).map((id) => ({ id, name: 'N' + id, avatar: '🐇' }))
  const open = (st, state) => {
    forced.queue = state.slice()
    return renderToString(h(G.Phone, { pub: { players, mg: E.pub(st) }, me: { pid: 'p0', mg: E.priv(st, 'p0') }, send() {}, t: (zh) => zh }))
  }
  it('shows the target picker and the hiding slider', () => {
    const st = table(3, { p0: ['favor', 'yarn', 'yarn', 'nip'] }, ['boom', 'fish', 'boom'])
    expect(open(st, [{ a: 'play', k: 'favor' }])).toContain('向谁讨要')
    expect(open(st, [{ a: 'pair', k: 'yarn' }])).toContain('偷谁一张牌')
    ok(st, 'p0', { a: 'draw' })
    expect(open(st, [null, 2])).toContain('最底下')
  })
})
