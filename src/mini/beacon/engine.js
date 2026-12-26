// 三国烽烟令 (Beacon Orders): a hidden-role card battle set in the Three Kingdoms. Original cards and skills.
import { shuffle } from '../../poker/engine'

export const defaults = {}
const T = { pick: 30000, play: 45000, block: 15000, strike: 15000, elixir: 12000, discard: 20000 }

export const ROLES = {
  lord: { zh: '君主', en: 'Lord', icon: '👑', goal: ['除掉所有叛军和密探', 'Remove every Rebel and the Spy'] },
  guard: { zh: '近卫', en: 'Guard', icon: '🛡️', goal: ['保护君主，除掉叛军和密探', 'Protect the Lord; remove the Rebels and the Spy'] },
  rebel: { zh: '叛军', en: 'Rebel', icon: '🔥', goal: ['让君主倒下', 'Bring down the Lord'] },
  spy: { zh: '密探', en: 'Spy', icon: '🎭', goal: ['活到最后，最后才击败君主', 'Outlive everyone, and beat the Lord last'] },
}
export const TABLE = {
  4: ['lord', 'guard', 'rebel', 'spy'],
  5: ['lord', 'guard', 'rebel', 'rebel', 'spy'],
  6: ['lord', 'guard', 'rebel', 'rebel', 'rebel', 'spy'],
  7: ['lord', 'guard', 'guard', 'rebel', 'rebel', 'rebel', 'spy'],
  8: ['lord', 'guard', 'guard', 'rebel', 'rebel', 'rebel', 'rebel', 'spy'],
}

// kind: how it is played. basic/trick cards go to the discard pile; gear stays on the table
export const CARDS = {
  strike: { zh: '突刺', en: 'Strike', icon: '🗡️', n: 30, type: 'basic', text: ['攻击范围内一人，对方不出「格挡」就失去 1 点体力。每回合限一张。', 'Hit someone in range: they lose 1 health unless they Block. One per turn.'] },
  block: { zh: '格挡', en: 'Block', icon: '🛡️', n: 16, type: 'basic', text: ['抵挡一次「突刺」或「箭雨」。', 'Stops a Strike or an Arrow Volley.'] },
  elixir: { zh: '灵药', en: 'Elixir', icon: '🧪', n: 9, type: 'basic', text: ['回复 1 点体力；有人倒下时可以救他。', 'Restore 1 health, or save someone who is falling.'] },
  supply: { zh: '军粮', en: 'Supplies', icon: '🌾', n: 5, type: 'trick', text: ['摸 2 张牌。', 'Draw 2 cards.'] },
  raid: { zh: '拆营', en: 'Sabotage', icon: '🔨', n: 5, type: 'trick', text: ['弃掉任意一人的一张牌或装备。', 'Discard one card or item from anyone.'] },
  seize: { zh: '夺取', en: 'Seize', icon: '🤏', n: 4, type: 'trick', text: ['从距离 1 以内的人拿走一张牌或装备。', 'Take a card or item from someone at distance 1.'] },
  volley: { zh: '箭雨', en: 'Arrow Volley', icon: '🏹', n: 2, type: 'trick', text: ['其他人各出一张「格挡」，否则失去 1 点体力。', 'Everyone else must Block or lose 1 health.'] },
  drums: { zh: '战鼓', en: 'War Drums', icon: '🥁', n: 2, type: 'trick', text: ['其他人各出一张「突刺」应战，否则失去 1 点体力。', 'Everyone else must answer with a Strike or lose 1 health.'] },
  duel: { zh: '单挑', en: 'Duel', icon: '⚔️', n: 3, type: 'trick', text: ['和一人轮流出「突刺」，先出不了的失去 1 点体力。', 'Take turns playing Strikes; the first who cannot loses 1 health.'] },
  feast: { zh: '庆功宴', en: 'Feast', icon: '🍲', n: 2, type: 'trick', text: ['所有人回复 1 点体力。', 'Everyone restores 1 health.'] },
  spear: { zh: '长枪', en: 'Long Spear', icon: '🔱', n: 2, type: 'weapon', range: 3, text: ['攻击范围 3。', 'Attack range 3.'] },
  longbow: { zh: '强弓', en: 'Great Bow', icon: '🎯', n: 1, type: 'weapon', range: 4, text: ['攻击范围 4。', 'Attack range 4.'] },
  repeater: { zh: '连弩', en: 'Repeating Crossbow', icon: '💥', n: 2, type: 'weapon', range: 1, text: ['每回合「突刺」不限张数。', 'No limit on Strikes each turn.'] },
  armor: { zh: '藤甲', en: 'Rattan Armour', icon: '🎋', n: 2, type: 'armor', text: ['被「突刺」时有一半机会直接挡下。', 'Half the time a Strike simply bounces off.'] },
  steed: { zh: '轻骑', en: 'Light Horse', icon: '🐎', n: 2, type: 'minus', text: ['你到别人的距离 -1。', 'You are 1 closer to everyone.'] },
  wagon: { zh: '战车', en: 'War Chariot', icon: '🐂', n: 2, type: 'plus', text: ['别人到你的距离 +1。', 'Everyone is 1 further from you.'] },
}
export const GEAR = ['weapon', 'armor', 'minus', 'plus']

export const HEROES = {
  liubei: { zh: '刘备', en: 'Liu Bei', icon: '🌾', hp: 4, skill: ['民心', 'Beloved'], text: ['你出「灵药」回复 2 点。', 'Your Elixirs restore 2.'] },
  caocao: { zh: '曹操', en: 'Cao Cao', icon: '🦅', hp: 4, skill: ['雄心', 'Ambition'], text: ['你造成伤害时摸 1 张牌。', 'Draw 1 whenever you deal damage.'] },
  sunquan: { zh: '孙权', en: 'Sun Quan', icon: '🐯', hp: 4, skill: ['守业', 'Steward'], text: ['手牌上限比体力多 2。', 'Keep 2 more cards than your health.'] },
  guanyu: { zh: '关羽', en: 'Guan Yu', icon: '🐉', hp: 4, skill: ['义烈', 'Last Stand'], text: ['体力不超过 2 时，「突刺」伤害 +1。', 'At 2 health or less your Strikes hit for 2.'] },
  zhangfei: { zh: '张飞', en: 'Zhang Fei', icon: '🐗', hp: 4, skill: ['断喝', 'War Cry'], text: ['被你「突刺」伤到的人再弃 1 张牌。', 'Whoever your Strike hurts also discards a card.'] },
  zhaoyun: { zh: '赵云', en: 'Zhao Yun', icon: '🐲', hp: 4, skill: ['单骑', 'Lone Rider'], text: ['每出一张「格挡」摸 1 张牌。', 'Draw 1 whenever you Block.'] },
  huangzhong: { zh: '黄忠', en: 'Huang Zhong', icon: '🏹', hp: 4, skill: ['百步', 'Deadeye'], text: ['攻击范围 +2。', 'Your attack range is 2 longer.'] },
  lvbu: { zh: '吕布', en: 'Lü Bu', icon: '🔱', hp: 5, skill: ['勇冠', 'Unmatched'], text: ['体力比别人多。', 'More health than the rest.'] },
  zhuge: { zh: '诸葛亮', en: 'Zhuge Liang', icon: '🪶', hp: 3, skill: ['运筹', 'Strategist'], text: ['回合开始摸 3 张牌。', 'Draw 3 at the start of your turn.'] },
  zhouyu: { zh: '周瑜', en: 'Zhou Yu', icon: '🔥', hp: 3, skill: ['东风', 'East Wind'], text: ['每回合一次：弃 2 张手牌，让任意一人失去 1 点体力。', 'Once a turn: discard 2 cards to deal 1 damage to anyone.'], active: { cards: 2 } },
  huatuo: { zh: '华佗', en: 'Hua Tuo', icon: '🌿', hp: 3, skill: ['济世', 'Healer'], text: ['你的「灵药」可以给任何受伤的人，每次治疗后摸 1 张牌。', 'Your Elixirs can heal anyone hurt, and you draw 1 each time.'] },
  diaochan: { zh: '貂蝉', en: 'Diaochan', icon: '🌸', hp: 3, skill: ['舞步', 'Dancer'], text: ['对你的「突刺」有三分之一机会落空。', 'One Strike in three misses you.'] },
}

let uid = 0
const makeDeck = () => shuffle(Object.entries(CARDS).flatMap(([k, c]) => Array.from({ length: c.n }, () => ({ id: ++uid, k }))))

export function create(ids, _s, ctx) {
  if (!TABLE[ids.length]) return { error: '三国烽烟令需要 4–8 人' }
  const order = shuffle(ids), roles = shuffle(TABLE[ids.length])
  const st = { phase: 'pick', order, role: {}, hero: {}, hp: {}, max: {}, hand: {}, equip: {}, dead: {}, deck: makeDeck(), discard: [], turn: null, struck: 0, used: false, ask: null, queue: [], aggro: {}, events: [], seq: 0, winner: null, deadline: null, pool: Object.keys(HEROES), offers: {}, waiting: [] }
  order.forEach((p, i) => {
    st.role[p] = roles[i]; st.hero[p] = null; st.max[p] = 0; st.hp[p] = 0
    st.hand[p] = []; st.equip[p] = {}; st.aggro[p] = 0
  })
  // the Lord chooses first and alone, so everyone else can choose knowing who the Lord took
  const lord = order.find((p) => st.role[p] === 'lord'), at = order.indexOf(lord)
  st.waiting = [...order.slice(at), ...order.slice(0, at)]
  offer(st, 1, ctx)
  return st
}

// three heroes each to the next few in line; nobody is shown a hero somebody else is looking at
export const CHOICES = 3
function offer(st, most, ctx) {
  const who = st.waiting.splice(0, Math.max(1, Math.min(most, st.waiting.length, Math.floor(st.pool.length / CHOICES))))
  st.pool = shuffle(st.pool)
  for (const p of who) st.offers[p] = st.pool.splice(0, CHOICES)
  arm(st, T.pick, ctx)
}
function choose(st, pid, hero, ctx) {
  st.pool.push(...st.offers[pid].filter((h) => h !== hero))
  delete st.offers[pid]
  st.hero[pid] = hero
  st.max[pid] = HEROES[hero].hp + (st.role[pid] === 'lord' ? 1 : 0); st.hp[pid] = st.max[pid]
  log(st, 'chose', { pid, hero })
  if (Object.keys(st.offers).length) return
  if (st.waiting.length) return offer(st, st.waiting.length, ctx)
  for (const p of st.order) draw(st, p, 4)
  startTurn(st, st.order.find((p) => st.role[p] === 'lord'), ctx)
}

const log = (st, k, o = {}) => { st.events.push({ seq: ++st.seq, k, ...o }); if (st.events.length > 24) st.events.shift() }
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export const alive = (st) => st.order.filter((p) => !st.dead[p])
// seats from `from` onwards round the table, everyone still standing
const round = (st, from) => { const i = st.order.indexOf(from); return [...st.order.slice(i), ...st.order.slice(0, i)].filter((p) => !st.dead[p]) }
const after = (st, pid) => round(st, pid).filter((p) => p !== pid)

export function draw(st, pid, n) {
  for (let i = 0; i < n; i++) {
    if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = [] }
    if (!st.deck.length) return
    st.hand[pid].push(st.deck.pop())
  }
}
const toss = (st, card) => st.discard.push(card)
const take = (st, pid, id) => { const i = st.hand[pid].findIndex((c) => c.id === id); return i < 0 ? null : st.hand[pid].splice(i, 1)[0] }
export const handLimit = (st, p) => Math.max(0, st.hp[p]) + (st.hero[p] === 'sunquan' ? 2 : 0)
export const range = (st, p) => (st.equip[p].weapon ? CARDS[st.equip[p].weapon.k].range : 1) + (st.hero[p] === 'huangzhong' ? 2 : 0)
export function distance(st, a, b) {
  const seats = alive(st), d = Math.abs(seats.indexOf(a) - seats.indexOf(b))
  return Math.max(1, Math.min(d, seats.length - d) + (st.equip[b].plus ? 1 : 0) - (st.equip[a].minus ? 1 : 0))
}
const canStrikeAgain = (st, p) => st.struck === 0 || st.equip[p].weapon?.k === 'repeater'
const holds = (st, p) => st.hand[p].length + GEAR.filter((g) => st.equip[p][g]).length
const hurt = (st, p) => st.hp[p] < st.max[p]

// who this card may be aimed at right now; null = it takes no target; [] = it cannot be played
export function targets(st, pid, k) {
  const others = alive(st).filter((p) => p !== pid)
  if (k === 'strike') return canStrikeAgain(st, pid) ? others.filter((p) => distance(st, pid, p) <= range(st, pid)) : []
  if (k === 'duel') return others
  if (k === 'raid') return others.filter((p) => holds(st, p) > 0)
  if (k === 'seize') return others.filter((p) => holds(st, p) > 0 && distance(st, pid, p) <= 1)
  if (k === 'elixir') { if (st.hero[pid] === 'huatuo') return alive(st).filter((p) => hurt(st, p)); return hurt(st, pid) ? null : [] }
  if (k === 'block') return []
  return null
}

function startTurn(st, pid, ctx) {
  st.turn = pid; st.struck = 0; st.used = false; st.ask = null; st.queue = []
  st.phase = 'play'
  draw(st, pid, st.hero[pid] === 'zhuge' ? 3 : 2)
  log(st, 'turn', { pid })
  arm(st, T.play, ctx)
}
const nextTurn = (st, ctx) => startTurn(st, after(st, st.turn)[0], ctx)

function heal(st, by, pid, n) {
  const got = Math.min(n, st.max[pid] - st.hp[pid])
  if (got <= 0) return
  st.hp[pid] += got
  log(st, 'heal', { pid, by, n: got })
}
function useElixir(st, by, pid) {
  heal(st, by, pid, st.hero[by] === 'liubei' ? 2 : 1)
  if (st.hero[by] === 'huatuo') draw(st, by, 1)
}
// remember who has been going after whom, from public actions only (the computer players read this)
function grudge(st, from, to) {
  if (!from || from === to) return
  if (st.role[to] === 'lord') st.aggro[from] += 3
  else st.aggro[from] -= Math.sign(st.aggro[to])
}

function damage(st, pid, from, n, via) {
  if (st.dead[pid]) return
  st.hp[pid] -= n
  grudge(st, from, pid)
  log(st, 'hit', { pid, from, n, via })
  if (from && from !== pid && !st.dead[from]) {
    if (st.hero[from] === 'caocao') draw(st, from, 1)
    if (st.hero[from] === 'zhangfei' && via === 'strike' && st.hand[pid].length) toss(st, st.hand[pid].splice(Math.floor(Math.random() * st.hand[pid].length), 1)[0])
  }
  if (st.hp[pid] <= 0) st.queue.unshift({ t: 'dying', pid, from, left: round(st, st.turn) })
}

function die(st, pid, from) {
  st.dead[pid] = true; st.hp[pid] = 0
  for (const c of st.hand[pid]) toss(st, c)
  for (const g of GEAR) if (st.equip[pid][g]) toss(st, st.equip[pid][g])
  st.hand[pid] = []; st.equip[pid] = {}
  log(st, 'die', { pid, from, role: st.role[pid] })
  const live = alive(st)
  const lordGone = st.dead[st.order.find((p) => st.role[p] === 'lord')]
  if (lordGone) return finish(st, live.length && live.every((p) => st.role[p] === 'spy') ? 'spy' : 'rebel')
  if (!live.some((p) => st.role[p] === 'rebel' || st.role[p] === 'spy')) return finish(st, 'lord')
  if (!from || from === pid || st.dead[from]) return
  if (st.role[pid] === 'rebel') { draw(st, from, 3); log(st, 'bounty', { pid: from }) }
  else if (st.role[pid] === 'guard' && st.role[from] === 'lord') {
    for (const c of st.hand[from]) toss(st, c)
    for (const g of GEAR) if (st.equip[from][g]) toss(st, st.equip[from][g])
    st.hand[from] = []; st.equip[from] = {}
    log(st, 'shame', { pid: from })
  }
}
function finish(st, side) {
  st.winner = side; st.phase = 'over'; st.queue = []; st.ask = null
  log(st, 'win', { side })
}
export const winners = (st) => (st.winner ? st.order.filter((p) => (st.winner === 'lord' ? st.role[p] === 'lord' || st.role[p] === 'guard' : st.role[p] === st.winner)) : [])

const wait = (st, who, need, from, via, ctx) => { st.phase = 'respond'; st.ask = { who, need, from, via }; arm(st, T[need], ctx) }

// work through what is pending until somebody has to answer, or nothing is left
function resolve(st, ctx) {
  for (let guard = 0; guard < 200; guard++) {
    if (st.phase === 'over') return arm(st, null, ctx)
    const q = st.queue[0]
    if (!q) {
      st.ask = null
      if (st.dead[st.turn]) return nextTurn(st, ctx)
      st.phase = 'play'
      return arm(st, T.play, ctx)
    }
    if (q.t === 'dying') {
      if (st.dead[q.pid] || st.hp[q.pid] > 0) { st.queue.shift(); continue }
      // only ask people who actually have something to save them with
      while (q.left.length && (st.dead[q.left[0]] || !st.hand[q.left[0]].some((c) => c.k === 'elixir'))) q.left.shift()
      if (!q.left.length) { st.queue.shift(); die(st, q.pid, q.from); continue }
      return wait(st, q.left[0], 'elixir', q.pid, 'dying', ctx)
    }
    const to = q.pid
    if (st.dead[to] || (q.t === 'duel' && st.dead[q.from])) { st.queue.shift(); continue }
    if (q.t === 'strike') {
      const bounced = (st.equip[to].armor && Math.random() < 0.5) || (st.hero[to] === 'diaochan' && Math.random() < 1 / 3)
      if (bounced) { st.queue.shift(); grudge(st, q.from, to); log(st, 'miss', { pid: to, from: q.from }); continue }
      return wait(st, to, 'block', q.from, 'strike', ctx)
    }
    if (q.t === 'volley') return wait(st, to, 'block', q.from, 'volley', ctx)
    if (q.t === 'drums') return wait(st, to, 'strike', q.from, 'drums', ctx)
    if (q.t === 'duel') return wait(st, to, 'strike', q.from, 'duel', ctx)
    st.queue.shift()
  }
}

// the answer to whatever is being asked: a card, or nothing
function respond(st, pid, card, ctx) {
  const q = st.queue[0], ask = st.ask
  if (card) { toss(st, card); log(st, 'answer', { pid, key: card.k }) }
  if (ask.need === 'elixir') {
    if (card) useElixir(st, pid, q.pid)
    else q.left.shift()
    return resolve(st, ctx)
  }
  st.queue.shift()
  if (ask.need === 'block') {
    if (card) { grudge(st, q.from, pid); if (st.hero[pid] === 'zhaoyun') draw(st, pid, 1) }
    else damage(st, pid, q.from, q.n || 1, q.t)
  } else if (card) { if (q.t === 'duel') st.queue.unshift({ t: 'duel', pid: q.from, from: pid }) }
  else damage(st, pid, q.from, 1, q.t)
  return resolve(st, ctx)
}

// pick what a sabotage or seize takes: a named piece of gear, otherwise a card at random
function lift(st, pid, gear) {
  if (gear && st.equip[pid][gear]) { const c = st.equip[pid][gear]; delete st.equip[pid][gear]; return c }
  if (st.hand[pid].length) return st.hand[pid].splice(Math.floor(Math.random() * st.hand[pid].length), 1)[0]
  const g = GEAR.find((x) => st.equip[pid][x])
  if (!g) return null
  const c = st.equip[pid][g]; delete st.equip[pid][g]
  return c
}

function play(st, pid, m, ctx) {
  const card = st.hand[pid].find((c) => c.id === m.id)
  if (!card) return '没有这张牌'
  const k = card.k, info = CARDS[k], who = targets(st, pid, k)
  if (who && !who.length) return '现在不能出这张牌'
  if (who && !who.includes(m.target)) return '请选择目标'
  take(st, pid, card.id)
  const target = who ? m.target : undefined
  log(st, 'play', { pid, key: k, target })
  if (GEAR.includes(info.type)) {
    if (st.equip[pid][info.type]) toss(st, st.equip[pid][info.type])
    st.equip[pid][info.type] = card
    return resolve(st, ctx)
  }
  toss(st, card)
  const rest = after(st, pid)
  if (k === 'strike') { st.struck++; st.queue.push({ t: 'strike', pid: target, from: pid, n: st.hero[pid] === 'guanyu' && st.hp[pid] <= 2 ? 2 : 1 }) }
  else if (k === 'duel') { grudge(st, pid, target); st.queue.push({ t: 'duel', pid: target, from: pid }) }
  else if (k === 'volley' || k === 'drums') rest.forEach((p) => st.queue.push({ t: k, pid: p, from: pid }))
  else if (k === 'elixir') useElixir(st, pid, target || pid)
  else if (k === 'supply') draw(st, pid, 2)
  else if (k === 'feast') round(st, pid).forEach((p) => heal(st, pid, p, 1))
  else if (k === 'raid' || k === 'seize') {
    grudge(st, pid, target)
    const got = lift(st, target, m.gear)
    if (got) { if (k === 'seize') st.hand[pid].push(got); else toss(st, got) }
  }
  return resolve(st, ctx)
}

function useSkill(st, pid, m, ctx) {
  if (st.hero[pid] !== 'zhouyu' || st.used) return '现在不能用技能'
  const ids = Array.isArray(m.ids) ? [...new Set(m.ids)] : []
  if (ids.length !== 2 || !ids.every((id) => st.hand[pid].some((c) => c.id === id))) return '请选 2 张手牌'
  if (!alive(st).includes(m.target) || m.target === pid) return '请选择目标'
  for (const id of ids) toss(st, take(st, pid, id))
  st.used = true
  log(st, 'skill', { pid, target: m.target })
  damage(st, m.target, pid, 1, 'skill')
  return resolve(st, ctx)
}

function endTurn(st, pid, ctx) {
  if (st.hand[pid].length > handLimit(st, pid)) { st.phase = 'discard'; arm(st, T.discard, ctx); return }
  nextTurn(st, ctx)
}

export function handle(st, pid, m, ctx) {
  if (st.phase === 'over') return '游戏结束了'
  if (m.a === 'next') { if (!ctx.isHost) return '只有房主可以跳过'; auto(st, ctx); return }
  if (!st.order.includes(pid) || st.dead[pid]) return '你不在场上'
  if (st.phase === 'pick') {
    if (!st.offers[pid]) return '还没轮到你选'
    if (m.a !== 'pick' || !st.offers[pid].includes(m.hero)) return '请从三位里选一位'
    choose(st, pid, m.hero, ctx)
    return
  }
  if (st.phase === 'respond') {
    if (st.ask.who !== pid) return '还没轮到你'
    if (m.a === 'pass') return respond(st, pid, null, ctx) || undefined
    if (m.a !== 'respond') return '请出牌回应'
    const card = st.hand[pid].find((c) => c.id === m.id)
    if (!card || card.k !== st.ask.need) return '这张牌不能用来回应'
    respond(st, pid, take(st, pid, card.id), ctx)
    return
  }
  if (st.turn !== pid) return '还没轮到你'
  if (st.phase === 'discard') {
    const need = st.hand[pid].length - handLimit(st, pid), ids = Array.isArray(m.ids) ? [...new Set(m.ids)] : []
    if (m.a !== 'discard' || ids.length !== need || !ids.every((id) => st.hand[pid].some((c) => c.id === id))) return `请弃 ${need} 张牌`
    for (const id of ids) toss(st, take(st, pid, id))
    log(st, 'discard', { pid, n: need })
    nextTurn(st, ctx)
    return
  }
  if (m.a === 'play') return play(st, pid, m, ctx) || undefined
  if (m.a === 'skill') return useSkill(st, pid, m, ctx) || undefined
  if (m.a === 'end') { endTurn(st, pid, ctx); return }
  return '无效操作'
}

// what happens when nobody answers in time
function auto(st, ctx) {
  if (st.phase === 'pick') { for (const [p, list] of Object.entries(st.offers)) choose(st, p, list[Math.floor(Math.random() * list.length)], ctx); return }
  if (st.phase === 'respond') return respond(st, st.ask.who, null, ctx)
  if (st.phase === 'play') return endTurn(st, st.turn, ctx)
  if (st.phase === 'discard') {
    const pid = st.turn
    while (st.hand[pid].length > handLimit(st, pid)) toss(st, st.hand[pid].splice(Math.floor(Math.random() * st.hand[pid].length), 1)[0])
    nextTurn(st, ctx)
  }
}
export function onTimer(st, _name, ctx) { if (st.phase !== 'over') auto(st, ctx) }

export function pub(st) {
  const over = st.phase === 'over'
  return {
    phase: st.phase, picking: Object.keys(st.offers || {}), order: st.order, turn: st.turn, ask: st.ask, deck: st.deck.length, events: st.events, winner: st.winner, winners: winners(st), deadline: st.deadline,
    players: Object.fromEntries(st.order.map((p) => [p, {
      hero: st.hero[p], hp: st.hp[p], max: st.max[p], cards: st.hand[p].length, dead: !!st.dead[p],
      role: over || st.dead[p] || st.role[p] === 'lord' ? st.role[p] : null,
      equip: GEAR.filter((g) => st.equip[p][g]).map((g) => ({ slot: g, k: st.equip[p][g].k })),
    }])),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase === 'play' && !st.dead[pid]
  return {
    role: st.role[pid], offer: st.offers?.[pid] || null, hand: st.hand[pid], range: st.dead[pid] ? 0 : range(st, pid),
    // for each card kind in hand: whether it can be played now and at whom
    can: mine ? Object.fromEntries([...new Set(st.hand[pid].map((c) => c.k))].map((k) => { const who = targets(st, pid, k); return [k, { ok: !who || who.length > 0, targets: who }] })) : {},
    skill: mine && st.hero[pid] === 'zhouyu' && !st.used && st.hand[pid].length >= 2 ? alive(st).filter((p) => p !== pid) : null,
    discard: st.turn === pid && st.phase === 'discard' ? st.hand[pid].length - handLimit(st, pid) : 0,
  }
}

// ---- computer players: they know their own role, the Lord, and what everyone has done in the open ----
export function foes(st, pid) {
  const me = st.role[pid], others = alive(st).filter((p) => p !== pid)
  const lord = others.find((p) => st.role[p] === 'lord')
  const by = (score) => [...others].sort((a, b) => score(b) - score(a) || st.hp[a] - st.hp[b])
  if (me === 'rebel') return by((p) => (p === lord ? 2 : 0) - st.aggro[p])
  if (me === 'spy') {
    // keep the Lord standing while anyone else could still finish the job
    const rest = by((p) => Math.abs(st.aggro[p]) + holds(st, p) * 0.1 + st.hp[p] * 0.1).filter((p) => p !== lord)
    return rest.length ? rest : others
  }
  const suspects = by((p) => st.aggro[p]).filter((p) => p !== lord && st.aggro[p] >= 0)
  // near the end someone has to be the enemy, however politely they have behaved
  return suspects.length || alive(st).length > 3 ? suspects : others.filter((p) => p !== lord)
}

export function botMove(st, pid) {
  if (st.phase === 'over' || st.dead[pid] || !st.order.includes(pid)) return null
  if (st.phase === 'pick') { const list = st.offers[pid]; return list ? { a: 'pick', hero: list[Math.floor(Math.random() * list.length)] } : null }
  const hand = st.hand[pid], find = (k) => hand.find((c) => c.k === k)
  if (st.phase === 'respond') {
    if (st.ask.who !== pid) return null
    if (st.ask.need === 'elixir') {
      const dying = st.ask.from, me = st.role[pid], them = st.role[dying]
      const save = dying === pid || (me === 'guard' && them === 'lord') || (me === 'spy' && them === 'lord' && alive(st).length > 2) || (me === 'rebel' && st.aggro[dying] > 0) || (me === 'lord' && st.aggro[dying] < 0)
      const c = save && find('elixir')
      return c ? { a: 'respond', id: c.id } : { a: 'pass' }
    }
    const c = find(st.ask.need)
    return c ? { a: 'respond', id: c.id } : { a: 'pass' }
  }
  if (st.turn !== pid) return null
  if (st.phase === 'discard') {
    const worth = { elixir: 5, block: 4, strike: 3 }
    const ids = [...hand].sort((a, b) => (worth[a.k] || 1) - (worth[b.k] || 1)).slice(0, hand.length - handLimit(st, pid)).map((c) => c.id)
    return { a: 'discard', ids }
  }
  const enemy = foes(st, pid)
  const aim = (k) => { const who = targets(st, pid, k); return who && enemy.find((p) => who.includes(p)) }
  for (const c of hand) if (GEAR.includes(CARDS[c.k].type) && !st.equip[pid][CARDS[c.k].type]) return { a: 'play', id: c.id }
  for (const k of ['supply', 'feast']) { const c = find(k); if (c && (k !== 'feast' || hurt(st, pid))) return { a: 'play', id: c.id } }
  if (find('elixir') && hurt(st, pid)) return { a: 'play', id: find('elixir').id, target: pid }
  for (const k of ['strike', 'seize', 'raid', 'duel']) {
    const c = find(k), target = c && aim(k)
    if (target && (k !== 'duel' || hand.filter((x) => x.k === 'strike').length >= 1 || st.hp[pid] > 2)) return { a: 'play', id: c.id, target }
  }
  for (const k of ['volley', 'drums']) {
    const c = find(k)
    // not if it would land mostly on your own side
    if (c && (st.role[pid] === 'rebel' || st.role[pid] === 'spy' || st.hp[after(st, pid).find((p) => st.role[p] === 'lord')] > 2)) return { a: 'play', id: c.id }
  }
  if (st.hero[pid] === 'zhouyu' && !st.used && hand.length >= 3 && enemy[0]) return { a: 'skill', ids: hand.slice(0, 2).map((c) => c.id), target: enemy[0] }
  return { a: 'end' }
}
