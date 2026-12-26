// Winning-hand detection and scoring for Hong Kong and Chinese Official (国标 / MCR) mahjong.
import { countsOf, suit, num, isHonor, isTerminal, isYao, setTiles } from './tiles'

const YAO = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
// 147 / 258 / 369 spread over the three suits
export const KNITTED = PERMS.map((perm) => perm.flatMap((s, i) => [s * 9 + i, s * 9 + i + 3, s * 9 + i + 6]))

// all ways to split counts into one pair + `need` sets
export function decompose(c, need) {
  const out = []
  const sets = (i, list, pair) => {
    while (i < 34 && !c[i]) i++
    if (i >= 34) { if (list.length === need) out.push({ pair, sets: list.slice() }); return }
    if (list.length >= need) return
    if (c[i] >= 3) { c[i] -= 3; list.push({ type: 'pung', x: i }); sets(i, list, pair); list.pop(); c[i] += 3 }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; list.push({ type: 'chow', x: i }); sets(i, list, pair); list.pop(); c[i]++; c[i + 1]++; c[i + 2]++ }
  }
  for (let p = 0; p < 34; p++) if (c[p] >= 2) { c[p] -= 2; sets(0, [], p); c[p] += 2 }
  return out
}

const isSevenPairs = (c, n) => n === 14 && c.every((v) => v % 2 === 0)
const isOrphans = (c, n) => n === 14 && YAO.every((t) => c[t] >= 1) && YAO.reduce((s, t) => s + c[t], 0) === 14
// 14 different tiles drawn from one knitted pattern plus honours
function isKnitHonors(c, n) {
  if (n !== 14 || c.some((v) => v > 1)) return false
  return KNITTED.some((k) => c.every((v, t) => !v || t >= 27 || k.includes(t)))
}
// knitted straight (9 tiles) + one set + pair
function knittedRest(c, nMelds) {
  for (const k of KNITTED) {
    if (!k.every((t) => c[t] >= 1)) continue
    const r = c.slice(); k.forEach((t) => r[t]--)
    const d = decompose(r, 1 - nMelds)
    if (nMelds <= 1 && d.length) return d
  }
  return null
}

export function isWinning(concealed, nMelds, style) {
  const c = countsOf(concealed), n = concealed.length
  if (n !== 14 - nMelds * 3) return false
  if (decompose(c, 4 - nMelds).length) return true
  if (style === 'hk') return nMelds === 0 && isOrphans(c, n)
  if (nMelds === 0 && (isSevenPairs(c, n) || isOrphans(c, n) || isKnitHonors(c, n))) return true
  return nMelds <= 1 && !!knittedRest(c, nMelds)
}

export function waitsOf(tiles13, nMelds, style) {
  const c = countsOf(tiles13), out = []
  for (let t = 0; t < 34; t++) if (c[t] < 4 && isWinning([...tiles13, t], nMelds, style)) out.push(t)
  return out
}

// ---------------------------------------------------------------- shared facts
function facts(h) {
  const all = [...h.concealed, ...h.melds.flatMap(setTiles)]
  const suits = new Set(all.filter((t) => t < 27).map(suit))
  const honors = all.some(isHonor)
  const open = h.melds.filter((m) => m.open).length
  return { all, counts: countsOf(all), suits, honors, open }
}
// every set, marked whether it stayed concealed, for each place the winning tile could sit
function variants(h) {
  const nMelds = h.melds.length
  const c = countsOf(h.concealed), out = []
  for (const d of decompose(c, 4 - nMelds)) {
    const places = []
    if (d.pair === h.win) places.push(-1)
    d.sets.forEach((s, i) => { if (setTiles(s).includes(h.win)) places.push(i) })
    for (const at of new Set(places.length ? places : [-2])) {
      const sets = [
        ...d.sets.map((s, i) => ({ ...s, hidden: h.selfDraw || i !== at, wins: i === at })),
        ...h.melds.map((m) => ({ ...m, hidden: !m.open, melded: true })),
      ]
      out.push({ pair: d.pair, sets, at, d })
    }
  }
  return out
}

// ---------------------------------------------------------------- Hong Kong
export const HK_POINTS = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128]
export const hkPoints = (faan) => HK_POINTS[Math.min(10, faan)]

function hkScore(h) {
  const F = facts(h), results = []
  const extras = []
  if (h.selfDraw) extras.push(['自摸', 1])
  if (F.open === 0) extras.push(['门前清', 1])
  if (h.robKong) extras.push(['抢杠', 1])
  if (h.kongDraw) extras.push(['杠上开花', 1])
  if (h.lastTile) extras.push([h.selfDraw ? '海底捞月' : '河底捞鱼', 1])
  const flowers = h.flowers || []
  if (!flowers.length) extras.push(['无花', 1])
  else {
    const own = flowers.filter((f) => (f - 34) % 4 === h.seatWind).length
    if (own) extras.push(['正花', own])
    for (const base of [34, 38]) if ([0, 1, 2, 3].every((i) => flowers.includes(base + i))) extras.push(['一台花', 2])
  }
  const done = (list) => { const all = [...list, ...extras]; results.push({ fans: all, total: Math.min(13, all.reduce((s, f) => s + f[1], 0)) }) }
  const flush = () => (F.suits.size === 0 ? [['字一色', 10]] : F.suits.size === 1 ? (F.honors ? [['混一色', 3]] : [['清一色', 7]]) : [])

  const c = countsOf(h.concealed)
  if (!h.melds.length && isOrphans(c, h.concealed.length)) done([['十三幺', 13]])
  for (const v of variants(h)) {
    const list = []
    const pungs = v.sets.filter((s) => s.type !== 'chow')
    const dragons = pungs.filter((s) => s.x >= 31).length, winds = pungs.filter((s) => s.x >= 27 && s.x <= 30).length
    const dragonPair = v.pair >= 31, windPair = v.pair >= 27 && v.pair <= 30
    let big = false
    if (winds === 4) { list.push(['大四喜', 13]); big = true }
    else if (winds === 3 && windPair) list.push(['小四喜', 10])
    if (dragons === 3) list.push(['大三元', 8])
    else if (dragons === 2 && dragonPair) list.push(['小三元', 5])
    else pungs.filter((s) => s.x >= 31).forEach((s) => list.push([['红中', '发财', '白板'][s.x - 31], 1]))
    if (!big) {
      if (pungs.some((s) => s.x === 27 + h.roundWind)) list.push(['圈风', 1])
      if (pungs.some((s) => s.x === 27 + h.seatWind)) list.push(['门风', 1])
    }
    if (pungs.length === 4) {
      if (v.sets.filter((s) => s.type === 'kong').length === 4) list.push(['十八罗汉', 13])
      else if (v.sets.every((s) => s.hidden && !s.open) && F.open === 0) list.push(['四暗刻', 13])
      else list.push(['对对胡', 3])
      if (F.all.every(isTerminal)) list.push(['清幺九', 13])
      else if (F.all.every(isYao) && F.suits.size) list.push(['混幺九', 1])
    }
    if (pungs.length === 0) list.push(['平胡', 1])
    list.push(...flush())
    if (F.suits.size === 1 && !F.honors && !h.melds.length) {
      const k = countsOf(F.all).slice([...F.suits][0] * 9, [...F.suits][0] * 9 + 9)
      if (k[0] >= 3 && k[8] >= 3 && k.every((n) => n >= 1)) list.push(['九莲宝灯', 13])
    }
    done(list)
  }
  if (!results.length) return null
  const best = results.reduce((a, b) => (b.total > a.total ? b : a))
  if (!best.fans.length) best.fans = [['鸡胡', 0]]
  return best
}

// ---------------------------------------------------------------- Chinese Official (MCR)
const EXCLUDES = {
  大四喜: ['圈风刻', '门风刻', '碰碰和', '三风刻', '幺九刻'], 大三元: ['箭刻', '双箭刻'], 绿一色: ['混一色'],
  九莲宝灯: ['清一色', '不求人', '门前清', '无字'], 四杠: ['碰碰和', '单钓将'], 连七对: ['清一色', '不求人', '单钓将', '门前清', '无字', '七对'],
  十三幺: ['五门齐', '不求人', '单钓将', '门前清', '混幺九'], 清幺九: ['混幺九', '碰碰和', '双同刻', '幺九刻', '无字', '全带幺'],
  小四喜: ['三风刻'], 小三元: ['箭刻', '双箭刻'], 字一色: ['混幺九', '碰碰和', '全带幺', '幺九刻'],
  四暗刻: ['门前清', '碰碰和', '三暗刻', '双暗刻', '不求人'], 一色双龙会: ['清一色', '平和', '一般高', '老少副', '无字', '七对'],
  一色四同顺: ['一色三节高', '一般高', '四归一', '一色三同顺'], 一色四节高: ['一色三同顺', '一色三节高', '碰碰和'],
  一色四步高: ['连六', '老少副', '一色三步高'], 混幺九: ['碰碰和', '全带幺', '幺九刻'], 七对: ['不求人', '单钓将', '门前清'],
  七星不靠: ['五门齐', '门前清', '单钓将', '全不靠', '不求人'], 全双刻: ['碰碰和', '断幺', '无字'], 清一色: ['无字'],
  一色三同顺: ['一色三节高', '一般高'], 一色三节高: ['一色三同顺'], 全大: ['大于五', '无字'], 全中: ['断幺', '无字'], 全小: ['小于五', '无字'],
  清龙: ['连六', '老少副'], 三色双龙会: ['喜相逢', '老少副', '无字', '平和'], 全带五: ['断幺', '无字'], 大于五: ['无字'], 小于五: ['无字'],
  全不靠: ['五门齐', '门前清', '单钓将', '不求人'], 推不倒: ['缺一门'], 三色三同顺: ['喜相逢'], 妙手回春: ['自摸'], 杠上开花: ['自摸'], 抢杠和: ['和绝张'],
  全求人: ['单钓将'], 双暗杠: ['双暗刻', '暗杠'], 双箭刻: ['箭刻'], 不求人: ['自摸', '门前清'], 双明杠: ['明杠'], 平和: ['无字'], 断幺: ['无字'],
}
const PTS = {
  大四喜: 88, 大三元: 88, 绿一色: 88, 九莲宝灯: 88, 四杠: 88, 连七对: 88, 十三幺: 88,
  清幺九: 64, 小四喜: 64, 小三元: 64, 字一色: 64, 四暗刻: 64, 一色双龙会: 64, 一色四同顺: 48, 一色四节高: 48, 一色四步高: 32, 三杠: 32, 混幺九: 32,
  七对: 24, 七星不靠: 24, 全双刻: 24, 清一色: 24, 一色三同顺: 24, 一色三节高: 24, 全大: 24, 全中: 24, 全小: 24,
  清龙: 16, 三色双龙会: 16, 一色三步高: 16, 全带五: 16, 三同刻: 16, 三暗刻: 16, 全不靠: 12, 组合龙: 12, 大于五: 12, 小于五: 12, 三风刻: 12,
  花龙: 8, 推不倒: 8, 三色三同顺: 8, 三色三节高: 8, 无番和: 8, 妙手回春: 8, 海底捞月: 8, 杠上开花: 8, 抢杠和: 8,
  碰碰和: 6, 混一色: 6, 三色三步高: 6, 五门齐: 6, 全求人: 6, 双暗杠: 6, 双箭刻: 6, 全带幺: 4, 不求人: 4, 双明杠: 4, 和绝张: 4,
  箭刻: 2, 圈风刻: 2, 门风刻: 2, 门前清: 2, 平和: 2, 四归一: 2, 双同刻: 2, 双暗刻: 2, 暗杠: 2, 断幺: 2,
  一般高: 1, 喜相逢: 1, 连六: 1, 老少副: 1, 幺九刻: 1, 明杠: 1, 缺一门: 1, 无字: 1, 边张: 1, 坎张: 1, 单钓将: 1, 自摸: 1, 花牌: 1,
}
const combos = (arr, k) => (k === 0 ? [[]] : arr.flatMap((v, i) => combos(arr.slice(i + 1), k - 1).map((r) => [v, ...r])))
const GREEN = [19, 20, 21, 23, 25, 32]
const UPRIGHT = [9, 10, 11, 12, 13, 16, 17, 19, 21, 22, 23, 25, 26, 33]

// fans that depend only on which tiles are in the hand
function tileFans(F, add) {
  const t = F.all
  if (t.every((x) => GREEN.includes(x))) add('绿一色')
  if (t.every(isHonor)) add('字一色')
  if (t.every(isTerminal)) add('清幺九')
  else if (t.every(isYao) && F.honors && F.suits.size) add('混幺九')
  if (F.suits.size === 1) add(F.honors ? '混一色' : '清一色')
  if (F.suits.size === 2) add('缺一门')
  if (!F.honors) add('无字')
  const nums = t.every((x) => x < 27)
  if (nums && t.every((x) => num(x) >= 6)) add('全大')
  if (nums && t.every((x) => num(x) >= 3 && num(x) <= 5)) add('全中')
  if (nums && t.every((x) => num(x) <= 2)) add('全小')
  if (nums && t.every((x) => num(x) >= 5)) add('大于五')
  if (nums && t.every((x) => num(x) <= 3)) add('小于五')
  if (t.every((x) => !isYao(x))) add('断幺')
  if (t.every((x) => UPRIGHT.includes(x))) add('推不倒')
  if (F.suits.size === 3 && t.some((x) => x >= 27 && x <= 30) && t.some((x) => x >= 31)) add('五门齐')
}
function winFans(h, F, add) {
  if (h.lastTile) add(h.selfDraw ? '妙手回春' : '海底捞月')
  if (h.kongDraw && h.selfDraw) add('杠上开花')
  if (h.robKong) add('抢杠和')
  if (h.lastOfKind) add('和绝张')
  if (F.open === 0) add(h.selfDraw ? '不求人' : '门前清')
  if (h.selfDraw) add('自摸')
}

function stdFans(h, F, v, waits, add) {
  const sets = v.sets, pair = v.pair
  const chows = sets.filter((s) => s.type === 'chow'), pungs = sets.filter((s) => s.type !== 'chow'), kongs = sets.filter((s) => s.type === 'kong')
  const winds = pungs.filter((s) => s.x >= 27 && s.x <= 30), dragons = pungs.filter((s) => s.x >= 31)
  const used = [] // chows already consumed by a bigger pattern
  const chowCombo = (name, k, test) => {
    for (const pick of combos(chows, k)) if (test(pick)) { add(name); used.push(pick); return true }
    return false
  }
  const xs = (p) => p.map((s) => s.x).sort((a, b) => a - b)
  const sameSuit = (p) => p.every((s) => suit(s.x) === suit(p[0].x))
  const threeSuits = (p) => new Set(p.map((s) => suit(s.x))).size === 3
  const stepped = (p, d) => { const n = p.map((s) => num(s.x)).sort((a, b) => a - b); return n.every((x, i) => i === 0 || x - n[i - 1] === d) }

  if (winds.length === 4) add('大四喜')
  else if (winds.length === 3 && pair >= 27 && pair <= 30) add('小四喜')
  else if (winds.length === 3) add('三风刻')
  if (dragons.length === 3) add('大三元')
  else if (dragons.length === 2 && pair >= 31) add('小三元')
  else if (dragons.length === 2) add('双箭刻')
  else if (dragons.length === 1) add('箭刻')
  if (winds.some((s) => s.x === 27 + h.roundWind)) add('圈风刻')
  if (winds.some((s) => s.x === 27 + h.seatWind)) add('门风刻')

  const concealedPungs = pungs.filter((s) => s.hidden && !s.open).length
  if (concealedPungs === 4) add('四暗刻')
  else if (concealedPungs === 3) add('三暗刻')
  else if (concealedPungs === 2) add('双暗刻')
  const openK = kongs.filter((s) => s.open).length, hidK = kongs.length - openK
  if (kongs.length === 4) add('四杠')
  else if (kongs.length === 3) add('三杠')
  else if (hidK === 2) add('双暗杠')
  else if (openK === 2) add('双明杠')
  else { if (hidK) add('暗杠'); if (openK) add('明杠') }
  if (pungs.length === 4) add('碰碰和')

  // 九莲: the thirteen before winning are exactly 1112345678999
  if (!h.melds.length && F.suits.size === 1 && !F.honors) {
    const base = [...F.suits][0] * 9
    const before = countsOf(h.concealed); before[h.win]--
    if (before.slice(base, base + 9).join('') === '311111113') add('九莲宝灯')
  }
  // 双龙会
  if (chows.length === 4 && pair < 27 && num(pair) === 4) {
    const key = (s) => `${suit(s.x)}:${num(s.x)}`, have = chows.map(key).sort().join()
    const ps = suit(pair)
    if (have === [`${ps}:0`, `${ps}:0`, `${ps}:6`, `${ps}:6`].sort().join()) { add('一色双龙会'); used.push(chows) }
    else {
      const others = [0, 1, 2].filter((s) => s !== ps)
      if (have === others.flatMap((s) => [`${s}:0`, `${s}:6`]).sort().join()) { add('三色双龙会'); used.push(chows) }
    }
  }
  if (chows.length === 4 && sameSuit(chows) && new Set(xs(chows)).size === 1) add('一色四同顺')
  const psuit = pungs.filter((s) => s.x < 27)
  const runOfPungs = (k) => combos(psuit, k).some((p) => sameSuit(p) && stepped(p, 1))
  if (runOfPungs(4)) add('一色四节高')
  else if (runOfPungs(3)) add('一色三节高')
  chowCombo('一色四步高', 4, (p) => sameSuit(p) && (stepped(p, 1) || stepped(p, 2)))
  if (pungs.length === 4 && psuit.length === 4 && pair < 27 && [pair, ...pungs.map((s) => s.x)].every((x) => num(x) % 2 === 1)) add('全双刻')
  chowCombo('一色三同顺', 3, (p) => new Set(xs(p)).size === 1)
  chowCombo('清龙', 3, (p) => sameSuit(p) && xs(p).map(num).join() === '0,3,6')
  chowCombo('一色三步高', 3, (p) => sameSuit(p) && (stepped(p, 1) || stepped(p, 2)))
  if (combos(psuit, 3).some((p) => threeSuits(p) && new Set(p.map((s) => num(s.x))).size === 1)) add('三同刻')
  else for (const p of combos(psuit, 2)) if (suit(p[0].x) !== suit(p[1].x) && num(p[0].x) === num(p[1].x)) add('双同刻')
  if (combos(psuit, 3).some((p) => threeSuits(p) && stepped(p, 1))) add('三色三节高')
  chowCombo('花龙', 3, (p) => threeSuits(p) && p.map((s) => num(s.x)).sort().join() === '0,3,6')
  chowCombo('三色三同顺', 3, (p) => threeSuits(p) && new Set(p.map((s) => num(s.x))).size === 1)
  chowCombo('三色三步高', 3, (p) => threeSuits(p) && stepped(p, 1))

  const each = [...sets.map(setTiles), [pair, pair]]
  if (each.every((g) => g.some(isYao))) add('全带幺')
  if (each.every((g) => g.some((t) => t < 27 && num(t) === 4))) add('全带五')
  if (chows.length === 4 && pair < 27) add('平和')
  if (!h.selfDraw && h.melds.length === 4 && h.melds.every((m) => m.open)) add('全求人')
  for (let t = 0; t < 34; t++) if (F.counts[t] === 4 && !kongs.some((s) => s.x === t)) add('四归一')

  // small chow pairs: each may link two groups only once (套算一次)
  const group = chows.map((_, i) => i)
  const find = (i) => (group[i] === i ? i : (group[i] = find(group[i])))
  const join = (i, j) => { group[find(i)] = find(j) }
  used.forEach((p) => p.slice(1).forEach((s) => join(chows.indexOf(p[0]), chows.indexOf(s))))
  for (const [name, rel] of [
    ['一般高', (a, b) => a.x === b.x], ['喜相逢', (a, b) => suit(a.x) !== suit(b.x) && num(a.x) === num(b.x)],
    ['连六', (a, b) => suit(a.x) === suit(b.x) && Math.abs(a.x - b.x) === 3], ['老少副', (a, b) => suit(a.x) === suit(b.x) && Math.abs(a.x - b.x) === 6],
  ]) for (let i = 0; i < chows.length; i++) for (let j = i + 1; j < chows.length; j++) if (find(i) !== find(j) && rel(chows[i], chows[j])) { add(name); join(i, j) }

  // terminal / honour pungs not already rewarded
  for (const s of pungs) {
    if (!isYao(s.x)) continue
    if (s.x >= 31) continue
    if (s.x >= 27 && (s.x === 27 + h.roundWind || s.x === 27 + h.seatWind || winds.length >= 3)) continue
    add('幺九刻')
  }
  if (waits.length === 1) {
    if (v.at === -1) add('单钓将')
    else if (v.at >= 0 && sets[v.at].type === 'chow') {
      const off = h.win - sets[v.at].x
      if (off === 1) add('坎张')
      else if ((off === 2 && num(sets[v.at].x) === 0) || (off === 0 && num(sets[v.at].x) === 6)) add('边张')
    }
  }
}

function finishMcr(h, names) {
  const have = new Set(names)
  const banned = new Set()
  Object.keys(EXCLUDES).forEach((k) => { if (k !== '不求人' && have.has(k)) EXCLUDES[k].forEach((x) => banned.add(x)) })
  // 不求人 takes 自摸 with it only when it is counted itself (七对 and 四暗刻 drop it, and 自摸 then stands)
  if (have.has('不求人') && !banned.has('不求人')) EXCLUDES.不求人.forEach((x) => banned.add(x))
  const list = names.filter((n) => !banned.has(n))
  if (!list.length) list.push('无番和')
  const tally = new Map()
  list.forEach((n) => tally.set(n, (tally.get(n) || 0) + 1))
  const fans = [...tally].map(([n, k]) => [k > 1 ? `${n}×${k}` : n, PTS[n] * k]).sort((a, b) => b[1] - a[1])
  const base = fans.reduce((s, f) => s + f[1], 0)
  const flowers = (h.flowers || []).length
  if (flowers) fans.push([`花牌×${flowers}`, flowers])
  return { fans, base, total: base + flowers }
}

function mcrScore(h) {
  const F = facts(h), results = []
  const c = countsOf(h.concealed), n = h.concealed.length, nMelds = h.melds.length
  const run = (fill) => { const names = []; const add = (x) => names.push(x); fill(add); results.push(finishMcr(h, names)) }
  const waits = waitsOf(removeOne(h.concealed, h.win), nMelds, 'mcr')

  if (!nMelds && isOrphans(c, n)) run((add) => { add('十三幺'); winFans(h, F, add) })
  if (!nMelds && isKnitHonors(c, n)) run((add) => {
    const honors = c.slice(27).reduce((s, v) => s + v, 0)
    add(honors === 7 ? '七星不靠' : '全不靠')
    if (honors === 5) add('组合龙')
    winFans(h, F, add)
  })
  if (!nMelds && isSevenPairs(c, n)) run((add) => {
    const s = [...F.suits][0]
    const chain = F.suits.size === 1 && !F.honors && c.slice(s * 9, s * 9 + 9).join('').includes('2222222')
    add(chain ? '连七对' : '七对')
    tileFans(F, add)
    for (let t = 0; t < 34; t++) if (c[t] === 4) add('四归一')
    winFans(h, F, add)
  })
  const knit = nMelds <= 1 ? knittedRest(c, nMelds) : null
  if (knit) for (const d of knit) run((add) => {
    add('组合龙')
    const rest = [...d.sets, ...h.melds]
    if (rest[0].type === 'chow' && d.pair < 27) add('平和')
    for (const s of rest) { // the fourth set scores like any other
      if (s.type === 'chow') continue
      if (s.x >= 31) add('箭刻')
      else {
        if (s.x === 27 + h.roundWind) add('圈风刻')
        if (s.x === 27 + h.seatWind) add('门风刻')
        if (isYao(s.x) && s.x !== 27 + h.roundWind && s.x !== 27 + h.seatWind) add('幺九刻')
      }
      if (s.type === 'kong') add(s.open ? '明杠' : '暗杠')
    }
    tileFans(F, add); winFans(h, F, add)
    if (waits.length === 1 && d.pair === h.win) add('单钓将')
  })
  for (const v of variants(h)) run((add) => { stdFans(h, F, v, waits, add); tileFans(F, add); winFans(h, F, add) })
  return results.length ? results.reduce((a, b) => (b.total > a.total ? b : a)) : null
}

export const removeOne = (arr, t) => { const i = arr.indexOf(t); return i < 0 ? arr.slice() : [...arr.slice(0, i), ...arr.slice(i + 1)] }

// h: { concealed (includes the winning tile), melds, win, selfDraw, seatWind, roundWind, flowers, lastTile, kongDraw, robKong, lastOfKind }
export function score(h, style) {
  if (!isWinning(h.concealed, h.melds.length, style)) return null
  return style === 'hk' ? hkScore(h) : mcrScore(h)
}
export const meetsMin = (r, style, minFaan) => !!r && (style === 'hk' ? r.total >= minFaan : r.base >= 8)
