import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MINI } from './registry'

const ids = ['a', 'b', 'c', 'd', 'e']
const players = ids.map((id) => ({ id, name: 'P' + id, avatar: '😎', connected: true }))
const t = (zh) => zh
const ctx = { isHost: false, timer() {} }
const name = (id) => 'P' + id

describe('every mini game renders in every phase', () => {
  for (const [key, G] of Object.entries(MINI)) {
    it(key, () => {
      const st = G.create(G.counts ? ids.slice(0, G.counts[0]) : ids.slice(0, G.max), { ...G.defaults }, ctx)
      for (let step = 0; step < 40; step++) {
        const pubG = G.pub(st)
        const v = { players, mg: pubG, stage: 'game', game: key }
        expect(renderToString(<G.TV v={v} t={t} name={name} />).length).toBeGreaterThan(50)
        ids.forEach((pid) => {
          const pubAll = { players, mg: pubG, game: key }
          renderToString(<G.Phone pub={pubAll} me={{ pid, mg: G.priv(st, pid), isHost: pid === 'a' }} send={() => {}} t={t} />)
        })
        renderToString(<G.Rules big />)
        if (st.phase === 'over') break
        // push the game forward by host skip, filling in a few real actions where useful
        G.handle(st, 'a', { a: 'next' }, { ...ctx, isHost: true })
        if (key === 'codenames' && st.phase === 'clue') G.handle(st, st.spy[st.turn], { a: 'clue', word: '提示', num: 2 }, ctx)
      }
    })
  }
})
