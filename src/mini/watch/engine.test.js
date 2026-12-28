import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const fresh = (n = 3) => E.create(ids(n), {}, ctx())
const rig = (faces, run) => { const r = Math.random; let i = 0; Math.random = () => (faces[i++ % faces.length] - 0.5) / 6; try { run() } finally { Math.random = r } }
const roll = (st, a, b) => rig([a, b], () => expect(E.handle(st, st.turn, { a: 'roll' }, ctx())).toBe(null))
const give = (st, pid, cid) => { const post = st.posts[pid][E.CARDS[cid].post - 1]; post.r.push(post.g); post.g = cid }
// put a known card in the row
const offer = (st, cid) => { const half = E.isLow(cid) ? 'low' : 'high', at = st.row[half].findIndex((x) => x.id === cid); if (at < 0) st.row[half][0] = { ...st.row[half][0], id: cid } }

function play(n, check) {
  const st = fresh(n)
  for (let steps = 0; steps < 20000 && st.phase !== 'over'; steps++) {
    let acted = false
    for (const p of st.order) {
      const m = E.botMove(st, p)
      if (!m) continue
      expect(E.handle(st, p, { type: 'mg', ...m }, ctx())).toBe(null)
      acted = true
    }
    expect(acted).toBe(true)
    check?.(st)
  }
  return { st }
}

describe('setup', () => {
  it('gives twelve rookie posts, six guards and three monsters', () => {
    const st = fresh(4)
    for (const p of st.order) {
      expect(st.posts[p]).toHaveLength(12)
      expect(st.posts[p].map((x) => E.CARDS[x.g].w.c + E.CARDS[x.g].w.p)).toEqual(Array(12).fill(1))
    }
    expect(st.row.low.every((x) => E.CARDS[x.id].post <= 6)).toBe(true)
    expect(st.row.high.every((x) => E.CARDS[x.id].post >= 7)).toBe(true)
    expect(st.row.low.length + st.row.high.length).toBe(6)
    expect(st.monsters.map((k) => E.MONSTERS[k].tier)).toEqual([0, 1, 2])
    expect([st.coins.p0, st.coins.p1]).toEqual([E.START_COINS + 1, E.START_COINS])
    for (let p = 1; p <= 12; p++) expect(E.CARD_KEYS.some((k) => !E.CARDS[k].start && E.CARDS[k].post === p)).toBe(true)
  })
})

describe('big tables', () => {
  it('seven or more play to a lower goal with a shorter shopping clock', () => {
    for (let n = 2; n <= 10; n++) {
      const st = fresh(n)
      expect(st.goal).toBe(n < E.BIG ? E.GOAL : E.BIG_GOAL)
      expect(st.coins[st.order[0]] - st.coins[st.order[1]]).toBe(E.HEAD_START)
      const timers = []
      rig([1, 1], () => E.handle(st, 'p0', { a: 'roll' }, ctx()))
      st.coins.p0 = 40
      for (const p of [...st.need]) E.handle(st, p, { a: 'pick', v: 'pair' }, { timer: (name, ms) => timers.push(ms) })
      if (timers.length) expect(timers.at(-1)).toBe(n < E.BIG ? E.T.shop : E.BIG_SHOP)
    }
  })
  it('the lower goal starts the last round', () => {
    const st = fresh(10)
    roll(st, 1, 1); for (const p of [...st.need]) E.handle(st, p, { a: 'pick', v: 'pair' }, ctx())
    st.merit.p0 = E.BIG_GOAL - 1; st.power.p0 = 30
    E.handle(st, 'p0', { a: 'slay', k: st.monsters[0] }, ctx())
    expect(st.lastRound).toBe(true)
  })
})

describe('rolls', () => {
  it('pays the roller from the guard on duty and others from the reserves', () => {
    const st = fresh(3)
    give(st, 'p0', 'lanternboy-7')
    give(st, 'p1', 'lanternboy-7') // p1's rookie now stands in reserve on post 7
    give(st, 'p1', 'dogguard-4')
    st.coins = { p0: 0, p1: 0, p2: 0 }
    roll(st, 3, 4)
    for (const p of [...st.need]) E.handle(st, p, { a: 'pick', v: 'sum' }, ctx())
    expect(st.phase).toBe('shop')
    expect(st.pay.p0).toMatchObject({ pick: 'sum', c: 7 }) // on duty
    expect(st.coins.p2).toBe(1) // nothing in reserve: consolation coin
    expect(st.pay.p2.alms).toBe(true)
    expect(st.coins.p1 + st.power.p1).toBe(1) // one rookie in reserve, either side
  })
  it('doubles pay the single post twice', () => {
    const st = fresh(2)
    give(st, 'p0', 'lanternboy-3')
    expect(E.reward(st, 'p0', E.postsFor([3, 3], 'pair')).c).toBe(4)
  })
  it('asks only the players who have a real choice, keeps picks secret, and stacks reserves', () => {
    const st = fresh(2)
    give(st, 'p1', 'dogguard-2'); give(st, 'p1', 'lanternboy-5'); give(st, 'p1', 'lanternboy-5')
    roll(st, 2, 3) // p1: posts 2+3 give 1 power, post 5 gives 1 + 2 coins from two reserves
    expect(st.phase).toBe('pick')
    expect(st.need).toEqual(['p1'])
    expect(E.pub(st).pay).toBe(null)
    expect(E.pub(st).decided).toEqual(['p0'])
    expect(JSON.stringify(E.pub(st))).not.toContain('picks')
    expect(E.priv(st, 'p1').choose).toBe(true)
    expect(E.handle(st, 'p0', { a: 'pick', v: 'sum' }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'pick', v: 'both' }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'pick', v: 'sum' }, ctx())).toBe(null)
    expect(st.pay.p1.c).toBe(3)
    expect(st.phase).toBe('shop')
  })
  it('the clock picks the better side and never stalls', () => {
    const st = fresh(2)
    give(st, 'p1', 'dogguard-2'); give(st, 'p1', 'lanternboy-5'); give(st, 'p1', 'lanternboy-5')
    roll(st, 2, 3)
    E.onTimer(st, 't', ctx())
    expect(st.pay.p1.pick).toBe('sum')
    E.onTimer(st, 't', ctx()) // shop times out: the turn passes without spending coins
    expect(st.turn).toBe('p1')
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
    expect(st.round).toBeLessThanOrEqual(E.CAP)
  })
})

describe('shopping', () => {
  const shop = (n = 2) => { const st = fresh(n); roll(st, 1, 1); for (const p of [...st.need]) E.handle(st, p, { a: 'pick', v: 'pair' }, ctx()); return st }
  it('one hire and one monster a turn; the old guard steps back', () => {
    const st = shop()
    offer(st, 'tigercub-5')
    st.coins.p0 = 20; st.power.p0 = 30
    const king = st.monsters[2]
    expect(E.handle(st, 'p1', { a: 'hire', k: 'tigercub-5' }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'hire', k: 'tigercub-5' }, ctx())).toBe(null)
    expect(st.coins.p0).toBe(20 - E.CARDS['tigercub-5'].cost)
    expect(st.posts.p0[4]).toEqual({ g: 'tigercub-5', r: ['start-5'] })
    expect(st.row.low).toHaveLength(3)
    expect(E.handle(st, 'p0', { a: 'hire', k: st.row.low[0].id }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'slay', k: king }, ctx())).toBe(null)
    expect(st.merit.p0).toBe(E.MONSTERS[king].m)
    expect(st.power.p0).toBe(30 - E.MONSTERS[king].cost)
    expect(st.turn).toBe('p1') // both used: the turn passes by itself
  })
  it('a turn without a hire retires the guard who waited longest', () => {
    const st = shop()
    const oldest = E.rowCards(st).reduce((a, b) => (b.n < a.n ? b : a))
    E.handle(st, 'p0', { a: 'done' }, ctx())
    expect(E.rowCards(st).map((x) => x.n)).not.toContain(oldest.n)
    expect(E.rowCards(st)).toHaveLength(6)
  })
  it('reaching the goal finishes the round so turns are equal', () => {
    const st = shop(3)
    st.merit.p0 = E.GOAL - 1; st.power.p0 = 30
    E.handle(st, 'p0', { a: 'slay', k: st.monsters[0] }, ctx())
    expect(st.lastRound).toBe(true)
    if (st.turn === 'p0') E.handle(st, 'p0', { a: 'done' }, ctx())
    for (const p of ['p1', 'p2']) {
      expect(st.phase).not.toBe('over')
      expect(st.turn).toBe(p)
      roll(st, 6, 6); for (const q of [...st.need]) E.handle(st, q, { a: 'pick', v: 'pair' }, ctx())
      E.handle(st, p, { a: 'done' }, ctx())
    }
    expect(st.phase).toBe('over')
    expect(st.winner).toBe('p0')
    const s = E.pub(st).scores
    expect(s.p0).toBeGreaterThan(Math.max(s.p1, s.p2))
    for (const p of st.order) expect(E.botMove(st, p)).toBe(null)
  })
  it('history says why everything moved and keeps at least 3 rounds', () => {
    const { st } = play(3)
    const rounds = st.ledger.map((e) => e.round)
    expect(Math.max(...rounds) - Math.min(...rounds)).toBe(E.HISTORY_ROUNDS)
    for (const e of st.ledger) for (const f of e.rows) expect(['watch', 'reserve', 'alms', 'hire', 'slay']).toContain(f.k)
  })
})

describe('safety', () => {
  it('survives garbage in every phase', () => {
    const st = fresh(3)
    const bad = [null, undefined, 5, 'x', {}, { a: [1] }, { a: '__proto__' }, { a: 'pick' }, { a: 'pick', v: {} }, { a: 'hire' }, { a: 'hire', k: '__proto__' }, { a: 'hire', k: 'constructor' }, { a: 'slay', k: 'toString' }, { a: 'slay', k: {} }, { a: 'roll', n: 1e9 }]
    for (const phase of ['roll', 'pick', 'shop']) {
      for (const m of bad) for (const p of ['p0', 'p1', 'ghost']) { const c = structuredClone(st); c.phase = phase; if (phase !== 'roll') c.dice = [1, 2]; expect(() => E.handle(c, p, m, ctx())).not.toThrow() }
    }
    expect(E.priv(st, 'ghost')).toBe(null)
    expect(E.botMove(st, 'ghost')).toBe(null)
  })
})

describe('computer players', () => {
  it('finish whole games at every player count, with equal turns', () => {
    for (let n = 2; n <= 10; n++) for (let g = 0; g < 6; g++) {
      const { st } = play(n, (s) => {
        for (const p of s.order) expect(Math.min(s.coins[p], s.power[p], s.merit[p])).toBeGreaterThanOrEqual(0)
      })
      expect(st.phase).toBe('over')
      expect(st.turnNo % n).toBe(0) // the last seat played the last turn
      expect(st.turnNo).toBe(st.round * n)
      expect(st.merit[st.winner]).toBe(Math.max(...st.order.map((p) => st.merit[p])))
      expect(JSON.parse(JSON.stringify(st))).toEqual(st)
    }
  }, 120000)
})

describe('screens', () => {
  const t = (zh) => zh, name = (p) => 'N' + p
  it('render TV, phones and rules in every phase at 2, 6, 7 and 10 players', () => {
    for (const n of [2, 6, 7, 10]) {
      const players = ids(n).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
      const st = fresh(n)
      const show = () => {
        const u = JSON.parse(JSON.stringify(E.pub(st)))
        expect(renderToStaticMarkup(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(1000)
        for (const p of [...ids(n), 'ghost']) expect(renderToStaticMarkup(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t })).length).toBeGreaterThan(20)
      }
      show()
      for (const p of st.order) { give(st, p, 'dogguard-2'); give(st, p, 'lanternboy-5'); give(st, p, 'lanternboy-5') }
      roll(st, 2, 3); expect(st.phase).toBe('pick'); show()
      for (const p of [...st.need]) E.handle(st, p, { a: 'pick', v: 'sum' }, ctx())
      st.coins[st.turn] = 40; st.power[st.turn] = 40; show()
      E.handle(st, st.turn, { a: 'hire', k: st.row.high[0].id }, ctx()); E.handle(st, st.turn, { a: 'slay', k: st.monsters[1] }, ctx()); show()
      st.lastRound = true; show()
      for (let i = 0; i < 100 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
      show()
    }
    const rules = renderToStaticMarkup(h(G.Rules, {}))
    for (const k of E.CARD_KEYS) if (!E.CARDS[k].start) expect(rules).toContain(`${E.KINDS[E.CARDS[k].kind].zh} · ${E.CARDS[k].post} 号岗`)
    for (const k of E.MONSTER_KEYS) expect(rules).toContain(E.MONSTERS[k].zh)
    expect(renderToStaticMarkup(h(G.Rules, { big: true })).length).toBeGreaterThan(200)
  })
})
