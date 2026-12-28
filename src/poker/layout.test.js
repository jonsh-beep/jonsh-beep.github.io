import { describe, expect, it } from 'vitest'
import { MAX_SEATS } from './engine'
import { seatXY, cardsXY, betXY } from './layout'

// rough boxes of what the TV draws, centred on the layout points
const box = (name, p, w, h, dy = 0) => ({ name, x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y + dy - h / 2, y1: p.y + dy + h / 2 })
const seats = Array.from({ length: MAX_SEATS }, (_, i) => i)
const boxes = seats.flatMap((i) => [
  box(`seat ${i}`, seatXY(i), 128, 104, -10), // avatar and name plate
  box(`cards ${i}`, cardsXY(i), 76, 54),
  box(`bet ${i}`, betXY(i), 62, 60),
])
const middle = [{ name: 'board', x0: 274, x1: 626, y0: 315, y1: 411 }, { name: 'pot', x0: 385, x1: 515, y0: 235, y1: 275 }]
const overlap = (a, b, slack = 4) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > slack && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > slack

describe('ten seats round the table', () => {
  it('fits the stage, clear of the header and the ledger', () => {
    for (const b of boxes) expect(b.x0 >= 0 && b.x1 <= 925 && b.y0 >= 66 && b.y1 <= 690, b.name).toBe(true)
  })
  it('nothing overlaps', () => {
    const all = [...boxes, ...middle]
    const hits = all.flatMap((a, i) => all.slice(i + 1).filter((b) => overlap(a, b)).map((b) => `${a.name} / ${b.name}`))
    // allowed: a player's own cards tuck under their name plate, and a corner of seat 3's (and 6's) under the top seat's
    const allowed = (h) => /^seat (\d) \/ cards \1$/.test(h) || h === 'cards 3 / seat 4' || h === 'seat 5 / cards 6'
    expect(hits.filter((h) => !allowed(h))).toEqual([])
  })
})
