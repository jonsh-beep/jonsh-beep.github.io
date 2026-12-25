import { describe, it, expect } from 'vitest'
import { MINI } from './registry'
import { BOTS } from './bots'
import { BOTS_A } from './botsets/batchA'
import { BOTS_B } from './botsets/batchB'
import { BOTS_D } from './botsets/batchD'

const ALL = { ...BOTS, ...BOTS_A, ...BOTS_B, chaos: BOTS_D.chaos } // raw chaos bot: the shipped one adds real-time human delays
const GARBAGE = [
  {}, { type: 'mg' }, { type: 'mg', a: null }, { type: 'mg', a: 'nope' }, { type: 'mg', a: 'vote', to: null },
  { type: 'mg', a: 'vote', to: 'zzz' }, { type: 'mg', a: 'bid', amt: -5 }, { type: 'mg', a: 'bid', amt: NaN },
  { type: 'mg', a: 'bid', amt: 1e12 }, { type: 'mg', a: 'move', to: 999 }, { type: 'mg', a: 'move', to: -1 },
  { type: 'mg', a: 'submit', text: 'x'.repeat(5000) }, { type: 'mg', a: 'submit', text: null }, { type: 'mg', a: 'guess', v: 'abc' },
  { type: 'mg', a: [1, 2, 3] }, { type: 'mg', a: { x: 1 }, to: [] }, { type: 'mg', a: 'pick', i: 1e9 }, { type: 'mg', a: 'pick', i: -3 },
  { type: 'mg', a: 'buy' }, { type: 'mg', a: 'roll' }, { type: 'mg', a: 'ready' }, { type: 'mg', a: 'stay' }, { type: 'mg', a: '__proto__' },
]
let seed = 1
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)

function ctxFor(S) { return (pid) => ({ pid, isHost: false, now: Date.now(), timer: (name, ms) => { S.tm = ms ? name : null } }) }

function run(game, n, withGarbage) {
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1)), S = { tm: null }, ctx = ctxFor(S)
  const st = G.create(ids, { ...G.defaults }, ctx())
  if (st && st.error) throw new Error('create error ' + st.error)
  const bot = ALL[game]
  let steps = 0
  for (; steps < 30000 && st.phase !== 'over'; steps++) {
    if (withGarbage && steps % 3 === 0) {
      const m = GARBAGE[Math.floor(rnd() * GARBAGE.length)], pid = rnd() < 0.3 ? 'ghost' : ids[Math.floor(rnd() * ids.length)]
      G.handle(st, pid, JSON.parse(JSON.stringify(m)), ctx(pid))
    }
    let acted = false
    if (bot) for (const id of ids) { const m = bot(st, id); if (m) { const err = G.handle(st, id, { type: 'mg', ...m }, ctx(id)); acted = true; if (err && !withGarbage) throw new Error(`${game} bot msg rejected: ${err} ${JSON.stringify(m)}`) } }
    if (!acted) G.onTimer?.(st, S.tm || 't', ctx())
    if (steps % 40 === 0) { JSON.stringify(G.pub(st)); for (const id of ids) JSON.stringify(G.priv(st, id)) }
  }
  JSON.stringify(G.pub(st))
  return { st, steps }
}

const GAMES = Object.keys(MINI).filter((g) => !['bomb', 'mirror'].includes(g)) // no bots: co-op / asymmetric
describe('audit: every game completes with bots, any legal player count', () => {
  for (const g of GAMES) {
    const G = MINI[g]
    for (const n of G.counts || [G.min, Math.min(G.max, G.min + 2), G.max].filter((v, i, a) => a.indexOf(v) === i)) {
      it(`${g} x${n}`, () => { for (let k = 0; k < 3; k++) { const { st, steps } = run(g, n, false); expect(st.phase, `${g} stuck after ${steps}`).toBe('over') } })
    }
    it(`${g} survives garbage input and still finishes`, () => { for (let k = 0; k < 3; k++) expect(run(g, Math.max(G.min, 4 > G.max ? G.max : 4), true).st.phase).toBe('over') })
  }
  it('mirror: garbage and random play never throw, host skips reach the end', () => {
    const G = MINI.mirror, S = { tm: null }, ctx = ctxFor(S), ids = ['a', 'b', 'c', 'd'], st = G.create(ids, { ...G.defaults }, ctx())
    const acts = [...['up', 'down', 'left', 'right'].map((d) => ({ a: 'move', d })), { a: 'reset' }]
    for (let i = 0; i < 4000; i++) {
      const pid = ids[i % 4], adj = G.priv(st, pid).adj
      const m = i % 7 === 0 ? GARBAGE[i % GARBAGE.length] : adj.length && rnd() < 0.3 ? { a: 'rotate', key: adj[0] } : acts[Math.floor(rnd() * (acts.length - (rnd() < 0.98 ? 1 : 0)))]
      G.handle(st, pid, JSON.parse(JSON.stringify(m)), ctx(pid))
      if (i % 50 === 0) JSON.stringify(G.pub(st))
    }
    for (let i = 0; i < 20 && st.phase !== 'over'; i++) G.handle(st, 'a', { a: 'next' }, { ...ctx('a'), isHost: true })
    expect(st.phase).toBe('over')
    expect(st.results.length).toBe(4)
  })
  it('bomb: garbage never throws', () => {
    const G = MINI.bomb, S = { tm: null }, ctx = ctxFor(S), ids = ['a', 'b', 'c'], st = G.create(ids, { ...G.defaults }, ctx())
    for (let i = 0; i < 400; i++) { G.handle(st, ids[i % 3], JSON.parse(JSON.stringify(GARBAGE[i % GARBAGE.length])), ctx(ids[i % 3])); if (i % 20 === 0) G.onTimer?.(st, S.tm || 't', ctx()); JSON.stringify(G.pub(st)); JSON.stringify(G.priv(st, 'a')) }
  })
})
