import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + (i + 1))
const ctx = { isHost: false, now: Date.now(), timer() {} }
const host = { ...ctx, isHost: true }
const t = (zh) => zh
const game = (n = 3) => E.create(ids(n), {}, ctx)
// put known cards on top of the three places a player can draw from
const rig = (st, card) => { st.decks.forEach((d) => d.unshift(card)); st.mid.unshift(card) }

function render(st) {
  const players = st.order.map((id) => ({ id, name: id, avatar: '😎' })), mg = E.pub(st)
  let html = renderToString(h(G.TV, { v: { players, mg }, t, name: (x) => x }))
  for (const pid of [...st.order, 'ghost']) html += renderToString(h(G.Phone, { pub: { players, mg }, me: { pid, mg: E.priv(st, pid) }, send() {}, t }))
  return html + renderToString(h(G.Rules, { big: true }))
}

describe('七灵奇观 setup', () => {
  it('accepts 2 and 7 players with a distinct wonder each and one shared pile per seat', () => {
    for (const n of [2, 7]) {
      const st = game(n)
      expect(new Set(st.order.map((p) => st.p[p].wonder)).size).toBe(n)
      expect(st.decks).toHaveLength(n)
      expect(st.phase).toBe('pick')
    }
    expect(E.create(ids(1), {}, ctx).error).toBeTruthy()
    expect(E.create(ids(8), {}, ctx).error).toBeTruthy()
  })
  it('shares your left pile with your left neighbour', () => {
    const order = ids(4)
    for (const p of order) expect(E.deckOf(order, p, 'left')).toBe(E.deckOf(order, E.neighbours(order, p)[0], 'right'))
  })
})

describe('七灵奇观 rules', () => {
  it('builds a stage as soon as the materials pay for it, with gold as wild', () => {
    const st = game(), me = st.p.p1
    E.play(st, 'p1', 'wood')
    expect(me.stage).toBe(0)
    E.play(st, 'p1', 'wood') // stage 1 needs two different
    expect(me.stage).toBe(0)
    expect(E.play(st, 'p1', 'stone').built).toBe(1)
    expect(me.mat).toMatchObject({ wood: 1, stone: 0 })
    expect(E.play(st, 'p1', 'gold').built).toBe(2) // wood + gold as two identical
    expect(me.mat).toMatchObject({ wood: 0, gold: 0 })
    expect(E.scoreOf(me).stage).toBe(7)
  })
  it('turns science into the right tokens', () => {
    const st = game(), me = st.p.p1
    E.play(st, 'p1', 'compass'); expect(E.play(st, 'p1', 'compass').token).toBe('chart')
    E.play(st, 'p1', 'compass'); E.play(st, 'p1', 'gear'); expect(E.play(st, 'p1', 'scroll').token).toBe('insight')
    expect(me.sci).toEqual({ compass: 0, gear: 0, scroll: 0 })
    E.play(st, 'p1', 'scroll'); E.play(st, 'p1', 'scroll')
    expect(E.shieldsOf(me)).toBe(2)
    expect(E.scoreOf(me).token).toBe(12)
    E.play(st, 'p1', 'gear'); E.play(st, 'p1', 'gear')
    expect(E.play(st, 'p1', 'brick').built).toBe(1) // the automaton covers one of the two
  })
  it('fights when the horns fill: points per neighbour beaten, then shields spent', () => {
    const st = game(3)
    st.p.p1.shields = 3; st.p.p2.shields = 1; st.p.p3.shields = 1; st.p.p1.tokens = ['manual']
    st.horns = 3
    E.fight(st)
    expect(st.war.gain).toEqual({ p1: 6, p2: 0, p3: 0 })
    expect([st.horns, st.p.p1.shields, E.shieldsOf(st.p.p1)]).toEqual([0, 0, 2])
  })
  it('counts both sides with two players', () => {
    const st = game(2)
    st.p.p1.shields = 1
    E.fight(st)
    expect(st.war.gain).toEqual({ p1: 6, p2: 0 })
  })
  it('gives the next card down when a shared card is already gone, and rotates who is first', () => {
    const st = game(2)
    st.decks[0] = ['wood', 'stone', 'glass']
    E.handle(st, 'p1', { a: 'pick', from: 'right' }, ctx)
    expect(E.pub(st).done).toEqual(['p1'])
    E.handle(st, 'p2', { a: 'pick', from: 'left' }, ctx)
    expect(st.last.p1.card).toBe('wood')
    expect(st.last.p2).toMatchObject({ card: 'stone', bumped: true, wanted: 'wood' })
    E.onTimer(st, 't', ctx)
    st.decks[0] = ['brick', 'paper', 'glass']
    E.handle(st, 'p1', { a: 'pick', from: 'right' }, ctx); E.handle(st, 'p2', { a: 'pick', from: 'left' }, ctx)
    expect([st.last.p2.card, st.last.p1.card]).toEqual(['brick', 'paper'])
  })
  it('finishes the round before ending on a completed wonder, highest total wins', () => {
    const st = game(3)
    st.p.p1.stage = 4; st.p.p1.mat.wood = st.p.p1.mat.stone = st.p.p1.mat.brick = 1
    st.p.p2.war = 90
    rig(st, 'glass'); rig(st, 'glass'); rig(st, 'glass')
    for (const p of st.order) E.handle(st, p, { a: 'pick', from: 'mid' }, ctx)
    expect(st.p.p1.stage).toBe(5)
    expect(st.phase).toBe('over')
    expect(Object.keys(st.last)).toHaveLength(3)
    expect(st.winner).toBe('p2')
    expect(E.scoreOf(st.p.p1).total).toBe(26)
    expect(render(st)).toContain('大匠')
  })
  it('rejects illegal moves', () => {
    const st = game(3)
    expect(E.handle(st, 'ghost', { a: 'pick', from: 'mid' }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'pick', from: '__proto__' }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'buy' }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', null, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'next' }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'pick', from: 'mid' }, ctx)).toBeNull()
    expect(E.handle(st, 'p1', { a: 'pick', from: 'left' }, ctx)).toBeTruthy()
    expect(E.botMove(st, 'p1')).toBeNull()
    expect(E.handle(st, 'p1', { a: 'next' }, host)).toBeNull()
    expect(st.phase).toBe('show')
    expect(E.handle(st, 'p2', { a: 'pick', from: 'mid' }, ctx)).toBeTruthy()
  })
})

describe('七灵奇观 full games', () => {
  it('always ends: 60 random games with bots, garbage and timeouts', () => {
    for (let g = 0; g < 60; g++) {
      const st = game(2 + (g % 6))
      for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
        let acted = false
        for (const p of st.order) {
          if (Math.random() < 0.3) continue // AFK this time
          const m = g % 2 ? E.botMove(st, p) : st.phase === 'pick' && !st.picks[p] ? { a: 'pick', from: E.SOURCES[i % 3] } : null
          if (m) { expect(E.handle(st, p, m, ctx)).toBeNull(); acted = true }
        }
        if (!acted || Math.random() < 0.1) E.onTimer(st, 't', ctx)
        for (const p of st.order) expect(Object.values(st.p[p].mat).every((x) => x >= 0)).toBe(true)
      }
      expect(st.phase).toBe('over')
      expect(st.order).toContain(st.winner)
      expect(st.round).toBeLessThanOrEqual(E.MAX_ROUNDS)
    }
  })
  it('timeouts alone finish a game by completing a wonder', () => {
    const st = game(4)
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over')
  })
  it('renders TV and phones at every step for 2 to 7 players', () => {
    for (let n = 2; n <= 7; n++) {
      const st = game(n)
      for (let i = 0; i < 200 && st.phase !== 'over'; i++) { render(st); E.handle(st, 'p1', { a: 'next' }, host) }
      expect(st.phase).toBe('over')
      render(st)
    }
  })
})
