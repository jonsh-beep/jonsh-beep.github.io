import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import * as G from './index.jsx'
import * as J from '../justone/index.jsx'

const ids = Array.from({ length: 10 }, (_, i) => 'p' + i)
const players = ids.map((id) => ({ id, name: 'N' + id, avatar: '😎', connected: true }))
const ctx = { isHost: false, timer() {} }
const t = (zh) => zh
const name = (id) => 'N' + id
const tv = (M, st) => renderToString(<M.TV v={{ players, mg: M.pub(st), stage: 'game', game: M.id }} t={t} name={name} />).replace(/<!-- -->/g, '')
const phones = (M, st) => ids.forEach((pid) => renderToString(<M.Phone pub={{ players, mg: M.pub(st), game: M.id }} me={{ pid, mg: M.priv(st, pid) }} send={() => {}} t={t} />))

describe('ten players', () => {
  it('both games allow ten', () => { expect([G.max, J.max]).toEqual([10, 10]) })
  it('trivia: ten lies and the truth make eleven lettered options', () => {
    const st = G.create(ids, { rounds: 2 }, ctx)
    ids.forEach((id, i) => expect(G.handle(st, id, { a: 'lie', text: 'lie' + i }, ctx)).toBe(null))
    expect(st.phase).toBe('vote')
    expect(st.options.length).toBe(11)
    for (const l of 'ABCDEFGHIJK') expect(tv(G, st)).toContain(`>${l}. `)
    phones(G, st)
    const truth = st.options.find((o) => o.truth).id
    ids.forEach((id) => G.handle(st, id, { a: 'vote', id: truth }, ctx))
    expect(st.phase).toBe('reveal')
    expect(Object.values(st.scores)).toEqual(Array(10).fill(1000))
    expect(tv(G, st)).toContain('真答案')
    phones(G, st)
  })
  it('just one: nine clues, everyone guesses once', () => {
    const st = J.create(ids, {}, ctx)
    expect(st.rounds).toBe(10)
    const seen = new Set()
    for (let r = 0; r < 10; r++) {
      const g = J.pub(st).guesser
      seen.add(g)
      tv(J, st)
      ids.filter((i) => i !== g).forEach((id, i) => expect(J.handle(st, id, { a: 'clue', text: '甲乙丙丁戊己庚辛壬'[i] + 'qq' + i }, ctx)).toBe(null))
      expect(st.phase).toBe('guess')
      expect(st.valid.length).toBe(9)
      tv(J, st); phones(J, st)
      J.handle(st, g, { a: 'guess', text: st.words[st.round] }, ctx)
      tv(J, st)
      J.onTimer(st, 't', ctx)
    }
    expect(st.phase).toBe('over')
    expect([seen.size, st.score]).toEqual([10, 10])
    tv(J, st)
  })
})
