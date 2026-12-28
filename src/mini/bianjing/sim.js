// Plays whole games with the computer players, to see how long they last and whether the numbers are fair.
import * as E from './engine'
import { shopsOf } from './table'

const ctx = { isHost: false, timer() {} }
export function playOne(n, mute) {
  const st = E.create(['a','b','c','d','e','f','g','h','i','j'].slice(0, n), {}, ctx)
  const seat0 = st.order.slice(), played = {}
  let steps = 0
  while (st.phase !== 'over' && steps++ < 8000) {
    let acted = false
    for (const p of st.order.slice()) {
      let m = E.botMove(st, p)
      if (!m) continue
      if (mute?.p === p) m = mute.f(st, p, m)
      if (m.a === 'play') played[m.card] = (played[m.card] || 0) + 1
      const err = E.handle(st, p, m, ctx)
      if (err) throw new Error(`${st.phase} ${JSON.stringify(m)} ${err}`)
      acted = true
    }
    if (!acted) E.handle(st, st.order[0], { a: 'next' }, { ...ctx, isHost: true })
  }
  return { st, seat0, played, shops: st.order.map((p) => shopsOf(st, p).length) }
}
export { E as engine }
