// Phone-side helper: which winning combinations is this hand close to, and what to discard.
import { countsOf, suit, num, isHonor, isYao, setTiles } from './tiles'
import { stdShanten, pairsShanten, orphanShanten } from './shanten'
import { waitsOf, score, meetsMin, removeOne, KNITTED } from './scoring'

const YAO = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
const cons = (tiles, prev) => tiles.reduce((p, t) => ({ t, p }), prev)
const listOf = (node) => { const out = []; for (let n = node; n; n = n.p) out.push(n.t); return out }

// Cheapest way to build `sets` sets (+ a pair) from allowed tiles. cost = tiles still to draw.
// Among equally close hands, `hard` prefers runs over pungs and tiles that are still plentiful.
const K = 1000
export function build(have, avail, { sets = 4, pair = 1, allow = () => true, chow = true, pung = true } = {}) {
  let total = new Map([[0, { m: 0, p: 0, cost: 0, node: null }]])
  const keep = (map, key, v) => { const o = map.get(key); if (!o || v.cost < o.cost) map.set(key, v) }
  const merge = (table) => {
    const next = new Map()
    for (const a of total.values()) for (const b of table.values()) {
      const m = a.m + b.m, p = a.p + b.p
      if (m > sets || p > pair) continue
      keep(next, m * 2 + p, { m, p, cost: a.cost + b.cost, node: cons(listOf(b.node), a.node) })
    }
    total = next
  }
  for (let s = 0; s < 3; s++) {
    let states = new Map([[0, { a: 0, b: 0, m: 0, p: 0, cost: 0, node: null }]])
    for (let i = 0; i < 9; i++) {
      const t = s * 9 + i, ok = allow(t)
      const canChow = chow && i <= 6 && ok && allow(t + 1) && allow(t + 2)
      const next = new Map()
      for (const st of states.values()) {
        for (let c = 0; c <= (canChow ? sets - st.m : 0); c++) for (let k = 0; k <= (pung && ok ? 1 : 0); k++) for (let pr = 0; pr <= (ok && !st.p && pair ? 1 : 0); pr++) {
          const m = st.m + c + k, req = st.a + st.b + c + 3 * k + 2 * pr
          if (m > sets || req > 4) continue
          const add = Math.max(0, req - have[t])
          if (add > avail[t]) continue
          const p = st.p + pr
          const same = add - Math.max(0, st.a + st.b + c - have[t]) // missing copies that only a pung or pair needs
          keep(next, (((st.b * 5 + c) * 5 + m) * 2) + p, { a: st.b, b: c, m, p, cost: st.cost + add * (K + 5 - avail[t]) + same * 3, node: cons(Array(req).fill(t), st.node) })
        }
      }
      states = next
    }
    const table = new Map()
    for (const st of states.values()) if (!st.a && !st.b) keep(table, st.m * 2 + st.p, st)
    merge(table)
  }
  for (let t = 27; t < 34; t++) {
    const table = new Map([[0, { m: 0, p: 0, cost: 0, node: null }]])
    if (allow(t)) {
      const price = (n) => n * (K + 9 - avail[t])
      if (pung && Math.max(0, 3 - have[t]) <= avail[t]) table.set(2, { m: 1, p: 0, cost: price(Math.max(0, 3 - have[t])), node: cons([t, t, t], null) })
      if (pair && Math.max(0, 2 - have[t]) <= avail[t]) table.set(1, { m: 0, p: 1, cost: price(Math.max(0, 2 - have[t])), node: cons([t, t], null) })
    }
    merge(table)
  }
  const best = total.get(sets * 2 + pair)
  return best ? { cost: Math.floor(best.cost / K), hard: best.cost % K, target: listOf(best.node) } : null
}

const chowSet = (x) => ({ type: 'chow', x })
const pungSet = (x) => ({ type: 'pung', x })
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
const suitOnly = (s, honors) => (t) => (t < 27 ? suit(t) === s : honors)

// each route = one named goal; several variants (suits, numbers) and we keep the closest
export function routeList(style, seatWind, roundWind) {
  const flush = (honors) => [0, 1, 2].map((s) => ({ allow: suitOnly(s, honors) }))
  const dragons = [{ forced: [31, 32, 33].map(pungSet) }]
  const small = [31, 32, 33].map((d) => ({ forced: [31, 32, 33].filter((x) => x !== d).map(pungSet), pairOf: d }))
  if (style === 'hk') return [
    ['basic', '普通胡', 'Any hand', [{}]],
    ['pungs', '对对胡', 'All pungs', [{ chow: false }]],
    ['chows', '平胡', 'All chows', [{ pung: false }]],
    ['honor', '番牌刻子', 'Dragon / wind pung', [...new Set([31, 32, 33, 27 + seatWind, 27 + roundWind])].map((x) => ({ forced: [pungSet(x)] }))],
    ['half', '混一色', 'Half flush', flush(true)],
    ['full', '清一色', 'Full flush', flush(false)],
    ['small', '小三元', 'Small dragons', small],
    ['big', '大三元', 'Big dragons', dragons],
    ['honors', '字一色', 'All honours', [{ allow: isHonor }]],
    ['orphans', '十三幺', 'Thirteen orphans', [{ special: 'orphans' }]],
  ]
  return [
    ['basic', '基本型', 'Any hand', [{}]],
    ['pairs', '七对', 'Seven pairs', [{ special: 'pairs' }]],
    ['pungs', '碰碰和', 'All pungs', [{ chow: false }]],
    ['half', '混一色', 'Half flush', flush(true)],
    ['full', '清一色', 'Full flush', flush(false)],
    ['straight', '清龙', 'Pure straight', [0, 1, 2].map((s) => ({ forced: [0, 3, 6].map((n) => chowSet(s * 9 + n)) }))],
    ['mixed', '花龙', 'Mixed straight', PERMS.map((p) => ({ forced: p.map((s, i) => chowSet(s * 9 + i * 3)) }))],
    ['triple', '三色三同顺', 'Same chow, 3 suits', [0, 1, 2, 3, 4, 5, 6].map((n) => ({ forced: [0, 1, 2].map((s) => chowSet(s * 9 + n)) }))],
    ['steps', '三色三步高', 'Shifted chows', PERMS.flatMap((p) => [0, 1, 2, 3, 4].map((n) => ({ forced: p.map((s, i) => chowSet(s * 9 + n + i)) })))],
    ['simple', '断幺', 'All simples', [{ allow: (t) => !isYao(t) }]],
    ['upper', '大于五', 'Upper numbers', [{ allow: (t) => t < 27 && num(t) >= 5 }]],
    ['lower', '小于五', 'Lower numbers', [{ allow: (t) => t < 27 && num(t) <= 3 }]],
    ['knit', '组合龙', 'Knitted straight', KNITTED.map((k) => ({ knit: k }))],
    ['nonrel', '全不靠', 'Honours & knitted', KNITTED.map((k) => ({ special: 'nonrel', k }))],
    ['small', '小三元', 'Small dragons', small],
    ['big', '大三元', 'Big dragons', dragons],
    ['orphans', '十三幺', 'Thirteen orphans', [{ special: 'orphans' }]],
  ]
}

function special(kind, have, avail, k) {
  const target = []
  let cost = 0
  const take = (t, n) => { const add = Math.max(0, n - have[t]); if (add > avail[t]) return false; cost += add; for (let i = 0; i < n; i++) target.push(t); return true }
  if (kind === 'orphans') {
    for (const t of YAO) if (!take(t, 1)) return null
    const spare = YAO.find((t) => have[t] >= 2) ?? YAO.find((t) => avail[t] >= (have[t] ? 1 : 2))
    if (spare === undefined) return null
    target.push(spare); if (have[spare] < 2) cost++
  } else if (kind === 'pairs') {
    const options = []
    for (let t = 0; t < 34; t++) for (let j = 0; j < 2; j++) {
      const add = Math.max(0, 2 * (j + 1) - have[t]) - Math.max(0, 2 * j - have[t])
      if (Math.max(0, 2 * (j + 1) - have[t]) <= avail[t]) options.push({ t, add, j })
    }
    options.sort((a, b) => a.add - b.add || a.j - b.j)
    for (const o of options.slice(0, 7)) { cost += o.add; target.push(o.t, o.t) }
    if (target.length < 14) return null
  } else {
    const pool = [...k, 27, 28, 29, 30, 31, 32, 33].filter((t) => have[t] || avail[t])
    pool.sort((a, b) => (have[b] ? 1 : 0) - (have[a] ? 1 : 0))
    if (pool.length < 14) return null
    for (const t of pool.slice(0, 14)) take(t, 1)
  }
  return { cost, target }
}

function solve(v, have, avail, melds) {
  if (v.special) return melds.length ? null : special(v.special, have, avail, v.k)
  let forced = (v.forced || []).slice()
  const allow = v.allow || (() => true)
  for (const m of melds) {
    const at = forced.findIndex((f) => f.x === m.x && (f.type === 'chow') === (m.type === 'chow'))
    if (at >= 0) { forced.splice(at, 1); continue }
    if (!setTiles(m).every(allow) || (m.type === 'chow' && v.chow === false) || (m.type !== 'chow' && v.pung === false)) return null
  }
  const free = 4 - melds.length - forced.length - (v.knit ? 3 : 0)
  if (free < 0) return null
  const fixed = forced.flatMap(setTiles)
  if (v.knit) fixed.push(...v.knit)
  if (v.pairOf !== undefined) fixed.push(v.pairOf, v.pairOf)
  const h = have.slice(), a = avail.slice()
  let cost = 0
  for (const t of fixed) {
    if (h[t] > 0) h[t]--
    else if (a[t] > 0) { a[t]--; cost++ }
    else return null
  }
  const rest = build(h, a, { sets: free, pair: v.pairOf === undefined ? 1 : 0, allow, chow: v.chow !== false, pung: v.pung !== false })
  return rest && { cost: cost + rest.cost, hard: rest.hard, target: [...fixed, ...rest.target] }
}

const diff = (a, b) => { const c = countsOf(b), out = []; for (const t of a) { if (c[t] > 0) c[t]--; else out.push(t) } return out }

export function routes(input) {
  const { hand, melds = [], avail, style, seatWind = 0, roundWind = 0, flowers = [], minFaan = 1 } = input
  const have = countsOf(hand), out = []
  for (const [key, zh, en, variants] of routeList(style, seatWind, roundWind)) {
    let best = null
    for (const v of variants) {
      const r = solve(v, have, avail, melds)
      if (r && (!best || r.cost < best.cost || (r.cost === best.cost && (r.hard || 0) < (best.hard || 0)))) best = r
    }
    if (!best) continue
    const missing = diff(best.target, hand).sort((a, b) => a - b)
    const win = missing.length ? missing[missing.length - 1] : best.target[0]
    const s = score({ concealed: best.target, melds, win, selfDraw: false, seatWind, roundWind, flowers }, style)
    if (!s) continue
    out.push({ key, zh, en, need: best.cost, missing, spare: diff(hand, best.target), value: s.total, ok: meetsMin(s, style, minFaan), fans: s.fans.map((f) => f[0]) })
  }
  return out.sort((a, b) => a.need - b.need || (b.ok ? 1 : 0) - (a.ok ? 1 : 0) || b.value - a.value)
}

export function shantenAll(tiles, nMelds, style) {
  const c = countsOf(tiles)
  let best = stdShanten(c, 4 - nMelds)
  if (!nMelds) best = Math.min(best, orphanShanten(c), style === 'mcr' ? pairsShanten(c) : 99)
  return best
}

export function waitInfo({ hand, melds = [], avail, style, seatWind = 0, roundWind = 0, flowers = [], minFaan = 1 }) {
  return waitsOf(hand, melds.length, style).map((t) => {
    const h = { concealed: [...hand, t], melds, win: t, seatWind, roundWind, flowers }
    const ron = score({ ...h, selfDraw: false }, style), tsumo = score({ ...h, selfDraw: true }, style)
    return { t, left: avail[t], value: ron?.total ?? 0, ok: meetsMin(ron, style, minFaan), okSelf: meetsMin(tsumo, style, minFaan) }
  })
}

// with a full hand (just drew / just claimed): which tile to throw
export function bestDiscard(input) {
  const { hand, melds = [], avail, style } = input
  let best = null
  for (const d of [...new Set(hand)]) {
    const rest = removeOne(hand, d)
    const sh = shantenAll(rest, melds.length, style)
    if (best && sh > best.shanten) continue
    let ukeire = 0, waits = null
    if (sh === 0) {
      waits = waitInfo({ ...input, hand: rest })
      ukeire = waits.reduce((s, w) => s + (w.ok ? 3 : w.okSelf ? 2 : 1) * w.left, 0)
    } else for (let t = 0; t < 34; t++) if (avail[t] && shantenAll([...rest, t], melds.length, style) < sh) ukeire += avail[t]
    // tie-break: throw lonely honours and terminals first
    const loose = (isHonor(d) ? 2 : isYao(d) ? 1 : 0) - (hand.filter((x) => x === d).length - 1) * 2
    if (!best || sh < best.shanten || ukeire > best.ukeire || (ukeire === best.ukeire && loose > best.loose)) best = { t: d, shanten: sh, ukeire, waits, loose }
  }
  return best
}

// unseen copies of each tile, from what this player can see
export function availFrom(hand, ownMelds, players) {
  const seen = countsOf([...hand, ...ownMelds.flatMap(setTiles)])
  Object.values(players).forEach((p) => { p.discards.forEach((t) => seen[t]++); (p.open || []).forEach((m) => setTiles(m).forEach((t) => seen[t]++)) })
  return seen.map((n) => Math.max(0, 4 - n))
}
