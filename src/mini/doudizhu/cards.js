// Cards are integers: deck * 54 + i. i 0-51 = rank 3..2 (four suits each), 52 = small joker, 53 = big joker.
export const SUITS = ['♠', '♥', '♣', '♦']
export const SMALL = 16, BIG = 17
export const rankOf = (c) => { const i = c % 54; return i === 52 ? SMALL : i === 53 ? BIG : 3 + Math.floor(i / 4) }
export const suitOf = (c) => (c % 54 >= 52 ? null : (c % 54) % 4)
export const card = (rank, suit = 0, deck = 0) => deck * 54 + (rank === SMALL ? 52 : rank === BIG ? 53 : (rank - 3) * 4 + suit)
export const rankText = (r) => (r <= 10 ? String(r) : { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2', 16: '小王', 17: '大王' }[r])
export const isRed = (c) => (c % 54 === 53) || suitOf(c) === 1 || suitOf(c) === 3
export const byRank = (a, b) => rankOf(b) - rankOf(a) || (a % 54) - (b % 54) || a - b
export const newDeck = (decks) => Array.from({ length: 54 * decks }, (_, i) => i)

// The same suit and rank twice (only possible with two decks).
export const hasTwins = (cards) => new Set(cards.map((c) => c % 54)).size !== cards.length

const groups = (cards) => { const g = new Map(); for (const c of cards) { const r = rankOf(c); if (!g.has(r)) g.set(r, []); g.get(r).push(c) } return g }
const consecutive = (ranks) => ranks.every((r, i) => r <= 14 && (i === 0 || r === ranks[i - 1] + 1))
// with two decks and twins allowed, the biggest bomb is all four jokers; otherwise it is one of each joker
const bigRocket = (rules) => rules.decks === 2 && !rules.twin

// every way these cards can be read, e.g. a plane can sometimes also be a plane with wings
export function detect(cards, rules = { decks: 1, twin: false }) {
  const n = cards.length
  if (!n || (rules.twin && hasTwins(cards))) return []
  const g = groups(cards), ranks = [...g.keys()].sort((a, b) => a - b), size = (r) => g.get(r).length
  const out = [], add = (type, rank, len = 1) => out.push({ type, rank, len, size: n })
  const jokers = cards.filter((c) => rankOf(c) >= SMALL).length
  if (jokers === n && (bigRocket(rules) ? n === 4 : n === 2 && ranks.length === 2)) add('rocket', BIG)
  if (ranks.length === 1) {
    const r = ranks[0]
    if (n === 1) add('single', r)
    else if (n === 2) add('pair', r)
    else if (n === 3) add('triple', r)
    else if (r < SMALL) add('bomb', r)
  }
  if (n === 4 && ranks.length === 2) { const r = ranks.find((x) => size(x) === 3); if (r) add('triple1', r) }
  if (n === 5 && ranks.length === 2) { const r = ranks.find((x) => size(x) === 3), o = ranks.find((x) => x !== r); if (r && size(o) === 2) add('triple2', r) }
  if (n >= 5 && ranks.length === n && consecutive(ranks)) add('straight', ranks[n - 1], n)
  if (n >= 6 && n % 2 === 0 && ranks.length === n / 2 && ranks.every((r) => size(r) === 2) && consecutive(ranks)) add('pairs', ranks[ranks.length - 1], n / 2)

  // planes: runs of triples, bare or with one single / one pair per triple
  const trip = ranks.filter((r) => size(r) >= 3 && r <= 14)
  for (const [per, type] of [[3, 'plane'], [4, 'plane1'], [5, 'plane2']]) {
    if (n % per || n / per < 2) continue
    const len = n / per
    for (let i = trip.length - len; i >= 0; i--) {
      const run = trip.slice(i, i + len)
      if (!consecutive(run)) continue
      const rest = ranks.map((r) => size(r) - (run.includes(r) ? 3 : 0))
      if (type === 'plane' && rest.some((x) => x)) continue
      if (type === 'plane2' && rest.some((x) => x % 2)) continue
      add(type, run[len - 1], len)
      break
    }
  }
  for (const r of [...ranks].reverse()) {
    if (size(r) !== 4) continue
    const rest = ranks.filter((x) => x !== r).map(size)
    if (n === 6) { add('four2', r); break }
    if (n === 8 && rest.every((x) => x % 2 === 0)) { add('four2pairs', r); break }
  }
  return out
}

export const isBomb = (c) => c.type === 'bomb' || c.type === 'rocket'
export function beats(a, b) {
  if (b.type === 'rocket') return false
  if (a.type === 'rocket') return true
  if (a.type === 'bomb') return b.type !== 'bomb' || a.size > b.size || (a.size === b.size && a.rank > b.rank)
  return a.type === b.type && a.len === b.len && a.rank > b.rank
}
// the reading of `cards` that may be played on `cur` (null = leading), or null
export function playable(cards, cur, rules) {
  const all = detect(cards, rules)
  if (!cur) return all[0] || null
  return all.find((c) => beats(c, cur)) || null
}

// cards of each rank that may be used together
function pool(hand, rules) {
  const g = groups(hand.slice().sort((a, b) => a - b))
  if (rules.twin) for (const [r, cs] of g) g.set(r, cs.filter((c, i) => cs.findIndex((d) => d % 54 === c % 54) === i))
  return g
}

// Playable options, weakest first: used for the hint button and by computer players.
export function options(hand, cur, rules) {
  const g = pool(hand, rules), ranks = [...g.keys()].sort((a, b) => a - b), have = (r) => (g.get(r) || []).length
  const take = (r, k) => g.get(r).slice(0, k)
  const out = []
  // cheapest kickers: ranks that would break the least
  const kickers = (not, k, each) => {
    const c = ranks.filter((r) => !not.includes(r) && have(r) >= each).sort((a, b) => (have(a) === each ? 0 : 1) - (have(b) === each ? 0 : 1) || (have(a) >= 4) - (have(b) >= 4) || a - b)
    const picked = []
    for (const r of c) { for (let i = 0; i + each <= have(r) && picked.length < k * each; i += each) picked.push(...g.get(r).slice(i, i + each)); if (picked.length >= k * each) break }
    return picked.length === k * each ? picked : null
  }
  const run = (top, len, k) => { const rs = Array.from({ length: len }, (_, i) => top - len + 1 + i); return rs[0] >= 3 && top <= 14 && rs.every((r) => have(r) >= k) ? rs.flatMap((r) => take(r, k)) : null }
  const wing = (body, rs, k, each) => { if (!body) return; const w = kickers(rs, k, each); if (w) out.push([...body, ...w]) }
  const types = cur ? [[cur.type, cur.len]] : [['straight', 12], ['straight', 11], ['straight', 10], ['straight', 9], ['straight', 8], ['straight', 7], ['straight', 6], ['straight', 5], ['plane1', 3], ['plane1', 2], ['pairs', 6], ['pairs', 5], ['pairs', 4], ['pairs', 3], ['triple2', 1], ['triple1', 1], ['triple', 1], ['pair', 1], ['single', 1]]
  for (const [type, len] of types) {
    const from = cur ? cur.rank + 1 : 3
    for (let r = from; r <= BIG; r++) {
      if (type === 'single' && have(r)) out.push(take(r, 1))
      else if (type === 'pair' && have(r) >= 2) out.push(take(r, 2))
      else if (type === 'triple' && have(r) >= 3) out.push(take(r, 3))
      else if (type === 'triple1' && have(r) >= 3) wing(take(r, 3), [r], 1, 1)
      else if (type === 'triple2' && have(r) >= 3) wing(take(r, 3), [r], 1, 2)
      else if (type === 'straight') { const c = run(r, len, 1); if (c) out.push(c) }
      else if (type === 'pairs') { const c = run(r, len, 2); if (c) out.push(c) }
      else if (type === 'plane') { const c = run(r, len, 3); if (c) out.push(c) }
      else if (type === 'plane1' || type === 'plane2') { const rs = Array.from({ length: len }, (_, i) => r - len + 1 + i); wing(run(r, len, 3), rs, len, type === 'plane1' ? 1 : 2) }
      else if ((type === 'four2' || type === 'four2pairs') && have(r) >= 4) wing(take(r, 4), [r], 2, type === 'four2' ? 1 : 2)
    }
  }
  // bombs beat anything, smallest first
  const bombs = []
  for (const r of ranks) for (let k = 4; k <= have(r); k++) if (r < SMALL) bombs.push(take(r, k))
  bombs.sort((a, b) => a.length - b.length || rankOf(a[0]) - rankOf(b[0]))
  out.push(...bombs)
  const jokers = hand.filter((c) => rankOf(c) >= SMALL)
  if (bigRocket(rules) ? jokers.length === 4 : have(SMALL) && have(BIG)) out.push(bigRocket(rules) ? jokers : [take(SMALL, 1)[0], take(BIG, 1)[0]])
  return out.filter((c) => playable(c, cur, rules))
}
