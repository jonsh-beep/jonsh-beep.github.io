import { describe, it, expect } from 'vitest'
import { createTable, addPlayer, sit, startHand, cutDeck, act, leave, legal } from './engine'

let seed = 7
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const pick = (a) => a[Math.floor(rnd() * a.length)]

function sim({ n, hands, leaves }) {
  const t = createTable({ sb: 1, bb: 2 }), ids = Array.from({ length: n }, (_, i) => 'p' + i)
  let total = 0, gone = 0
  ids.forEach((id, i) => { addPlayer(t, { id, name: id, avatar: 'x' }); const b = 20 + Math.floor(rnd() * 200); sit(t, id, i, b); total += b })
  for (let h = 0; h < hands; h++) {
    if (startHand(t)) break
    if (t.phase === 'cut') cutDeck(t, 1 + Math.floor(rnd() * 50))
    for (let g = 0; g < 400 && t.phase !== 'showdown' && t.phase !== 'waiting'; g++) {
      if (leaves && rnd() < 0.04) {
        const cand = Object.keys(t.players); const id = pick(cand)
        const st = t.players[id].stack; leave(t, id); gone += st
        continue
      }
      const id = t.toAct
      if (!id) break
      const L = legal(t, id), r = rnd()
      let err
      if (r < 0.2) err = act(t, id, 'fold')
      else if (r < 0.55) err = act(t, id, L.canCheck ? 'check' : 'call')
      else if (r < 0.85 && L.canRaise) err = act(t, id, 'raise', L.minTo + Math.floor(rnd() * (L.maxTo - L.minTo + 1)))
      else if (L.canRaise) err = act(t, id, 'allin')
      else err = act(t, id, 'call')
      if (err) throw new Error('rejected legal-ish action: ' + err)
    }
    expect(['showdown', 'waiting']).toContain(t.phase)
    const sum = Object.values(t.players).reduce((s, p) => s + p.stack, 0)
    expect(sum + gone, `chips not conserved hand ${h} (n=${n}, leaves=${leaves})`).toBe(total)
    if (Object.values(t.players).filter((p) => p.seat !== null && p.stack > 0).length < 2) break
  }
}
describe('poker chip conservation', () => {
  it('no leaves', () => { for (let k = 0; k < 60; k++) sim({ n: 2 + (k % 8), hands: 25, leaves: false }) })
  it('with players leaving mid-hand', () => { for (let k = 0; k < 80; k++) sim({ n: 3 + (k % 7), hands: 25, leaves: true }) })
})
