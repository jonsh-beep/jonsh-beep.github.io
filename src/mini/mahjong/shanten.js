// How far a hand is from winning. Suit groups are solved once and cached.
const memo = new Map()
function blocks(c, honor) {
  const key = (honor ? 'z' : 's') + c.join('')
  const hit = memo.get(key)
  if (hit) return hit
  const out = new Set()
  const a = c.slice()
  const go = (i, m, t, p) => {
    while (i < a.length && !a[i]) i++
    if (i >= a.length) { out.add(m * 100 + t * 2 + p); return }
    const chow = !honor && i + 2 < a.length
    if (a[i] >= 3) { a[i] -= 3; go(i, m + 1, t, p); a[i] += 3 }
    if (chow && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; go(i, m + 1, t, p); a[i]++; a[i + 1]++; a[i + 2]++ }
    if (a[i] >= 2) {
      a[i] -= 2
      if (!p) go(i, m, t, 1)
      go(i, m, t + 1, p)
      a[i] += 2
    }
    if (!honor && i + 1 < a.length && a[i + 1]) { a[i]--; a[i + 1]--; go(i, m, t + 1, p); a[i]++; a[i + 1]++ }
    if (chow && a[i + 2]) { a[i]--; a[i + 2]--; go(i, m, t + 1, p); a[i]++; a[i + 2]++ }
    const keep = a[i]; a[i] = 0; go(i + 1, m, t, p); a[i] = keep
  }
  go(0, 0, 0, 0)
  const list = [...out].map((v) => [Math.floor(v / 100), (v % 100) >> 1, v & 1])
  // drop entries another one beats on every axis
  const best = list.filter(([m, t, p]) => !list.some(([m2, t2, p2]) => (m2 !== m || t2 !== t || p2 !== p) && m2 >= m && t2 >= t && p2 >= p))
  memo.set(key, best)
  return best
}

// need = sets still required (4 minus exposed melds). Returns shanten: -1 means complete, 0 means waiting.
export function stdShanten(c, need = 4) {
  let acc = [[0, 0, 0]]
  for (const [from, len] of [[0, 9], [9, 9], [18, 9], [27, 7]]) {
    const part = blocks(c.slice(from, from + len), from === 27)
    const next = new Map()
    for (const [m, t, p] of acc) for (const [m2, t2, p2] of part) {
      if (p && p2) continue
      const nm = Math.min(need, m + m2), nt = Math.min(need + 1, t + t2), np = p | p2
      next.set(nm * 100 + nt * 2 + np, [nm, nt, np])
    }
    acc = [...next.values()]
  }
  let best = 2 * need
  for (const [m, t, p] of acc) best = Math.min(best, 2 * (need - m) - Math.min(t, need - m) - p)
  return best
}
// MCR counts four of a kind as two pairs
export function pairsShanten(c) {
  let pairs = 0
  for (const n of c) pairs += Math.floor(n / 2)
  return 6 - Math.min(7, pairs)
}
const YAO = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
export function orphanShanten(c) {
  let kinds = 0, pair = 0
  for (const t of YAO) { if (c[t]) kinds++; if (c[t] > 1) pair = 1 }
  return 13 - kinds - pair
}
