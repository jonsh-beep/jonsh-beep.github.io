// 后宫升级 (Harem Ascension). Everyone is a palace woman climbing eight ranks by running palace errands.
// Each day: pick an errand, then secretly work, take credit, or shoot an arrow to sink it. Ranks and merit
// are on the board for all; a sunk errand costs everyone on it at once, and the archer's reward arrives a
// round later (when the table can work out who shot). First to be crowned Empress wins (with her faction, in faction mode).
import { shuffle } from '../../poker/engine'

export const defaults = { edition: 'simple', mode: 'pure' }
export const RANKS = [
  { zh: '答应', en: 'Attendant', pay: 30 },
  { zh: '常在', en: 'Lady', pay: 50 },
  { zh: '贵人', en: 'Noble Lady', pay: 100 },
  { zh: '嫔', en: 'Concubine', pay: 200 },
  { zh: '妃', en: 'Consort', pay: 300 },
  { zh: '贵妃', en: 'Noble Consort', pay: 600 },
  { zh: '皇贵妃', en: 'Imperial Consort', pay: 800 },
  { zh: '皇后', en: 'Empress', pay: 1000 },
]
// Merit that holds each rank, and when overtime starts. The simple game is meant to run about 10 days, the
// advanced one about 20.
export const PACE = {
  simple: { need: [0, 5, 9, 14, 18, 23, 27, 31], overtime: 11, drop: 3, last: 30 },
  advanced: { need: [0, 13, 26, 39, 52, 65, 76, 87], overtime: 20, drop: 4, last: 40 },
}
export const paceOf = (advanced) => PACE[advanced ? 'advanced' : 'simple']
export const PIN = 3, TOP = 6, EMPRESS = 7       // 嫔 opens the back rooms; 皇贵妃 is the last step before the throne
export const PICK_MS = 25000, PLAN_MS = 45000, REVEAL_MS = 30000
export const ARROWS = 2, MAX_ARROWS = 3, START_SILVER = 100
export const PRICE = { guard: 100, dress: 50, buff: 200, spy: 200, arrow: 150 }
export const FAVOR = { merit: 4, silver: 100, dress: 3, shot: 2 }
export const GUESS_PAY = 100
// the second action of a day. An arrow that sinks an errand pays `hit` merit next day, a helping hand
// `help` if that errand passes, a right wager `bet` silver. One alone on an errand earns only `solo`.
export const TRICK = { hit: 3, help: 1, solo: 2, bet: 150 }
export const TRICKS = ['shoot', 'help', 'dress', 'guard', 'buff', 'spy', 'bet', 'arrow', 'party', 'sister']
export const TIERS = {
  safe: { zh: '稳妥', en: 'Safe', d: -1, work: 3, boast: 5, fail: 3 },
  mid: { zh: '争锋', en: 'Contested', d: 0, work: 4, boast: 7, fail: 3 },
  risk: { zh: '暗箭', en: 'Perilous', d: 1, work: 6, boast: 9, fail: 4 },
}
export const CARDS = {
  fest: { icon: '🎂', zh: '主持千秋节', en: 'Host the birthday feast' },
  book: { icon: '📖', zh: '编修女诫', en: 'Revise the palace precepts' },
  ledger: { icon: '🧮', zh: '查办账房', en: 'Audit the account room' },
  draft: { icon: '🌸', zh: '协理选秀', en: 'Run the spring selection' },
  clan: { icon: '🏮', zh: '安抚宗室', en: 'Soothe the royal clan' },
  silk: { icon: '🧵', zh: '督办亲蚕礼', en: 'Lead the silkworm rite' },
  eve: { icon: '🥟', zh: '筹备除夕宴', en: 'Prepare the New Year banquet' },
  garden: { icon: '🌺', zh: '打理御花园', en: 'Tend the imperial garden' },
  sutra: { icon: '📿', zh: '抄经祈福', en: 'Copy sutras for blessings' },
}
export const EVENTS = {
  letter: { icon: '✉️', zh: '娘家家书', en: 'Letter from home', tz: '位份最低者多 1 点，办成再 +2 功绩。', te: 'The lowest rank draws +1 and earns +2 more if her errand passes.' },
  soup: { icon: '🍲', zh: '错送汤羹', en: 'Soup mix-up', tz: '两个人摸到的点数互换了。', te: 'Two players have swapped their draws.' },
  doctor: { icon: '🩺', zh: '太医诊脉', en: 'The physician calls', tz: '猜是喜脉还是积食，猜中得 100 两。', te: 'Guess the diagnosis; a right guess pays 100 silver.' },
  drunk: { icon: '🍶', zh: '醉酒失言', en: 'Loose tongue', tz: '下面两人里，有一个昨天使过绊子。', te: 'One of these two sabotaged an errand last day.' },
  dowager: { icon: '👵', zh: '太后查岗', en: 'The Dowager drops in', tz: '邀功只按尽力给，办砸多扣 2。', te: 'Taking credit pays no extra, and costs 2 more if it fails.' },
  poor: { icon: '💸', zh: '内务府哭穷', en: 'The treasury is short', tz: '今天日例减半。', te: 'Stipends are halved this day.' },
}
export const SIMPLE_EVENTS = ['letter', 'soup', 'doctor', 'drunk']

const rnd = (n) => Math.floor(Math.random() * n)
const any = (list) => list[rnd(list.length)]
// the silver a day brings at a rank, after the treasury's choice and any shortage
export const income = (rank, boss, p, event) => Math.floor(RANKS[rank].pay * (boss?.p === p ? (boss.kind === 'reward' ? 2 : 0) : 1) * (event === 'poor' ? 0.5 : 1))
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export const taskCount = (n) => (n <= 4 ? 2 : 3)
export const slotsFor = (n) => Math.ceil(n / taskCount(n))
export const needFor = (size, tier = 'mid') => Math.max(2, 2 * size - 1 + TIERS[tier].d)
// after round 12 every rank gets cheaper each day, so somebody is always crowned
export const needAt = (rank, round, advanced) => {
  const { need, overtime, drop } = paceOf(advanced)
  return rank === 0 ? 0 : Math.max(rank, need[rank] - drop * Math.max(0, round - overtime))
}
export const members = (st, k) => st.order.filter((p) => st.seats[p] === k)
// rank first, merit breaks ties
const above = (st) => (a, b) => st.rank[b] - st.rank[a] || st.merit[b] - st.merit[a]
export const ranking = (st) => shuffle(st.order).sort(above(st))
const noble = (st, p) => st.rank[p] >= PIN
export const friends = (st, p) => (st.bond[p] == null ? [] : st.order.filter((x) => x !== p && st.bond[x] === st.bond[p]))

export function create(ids, settings = {}, ctx) {
  const n = ids.length
  if (n < 3 || n > 8) return { error: '需要 3–8 人 / Needs 3–8 players' }
  const s = { ...defaults, ...settings }
  const advanced = s.edition === 'advanced', faction = s.mode === 'faction'
  if (faction && n < 4) return { error: '阵营模式要 4 人以上 / Faction mode needs 4 or more' }
  const each = (v) => Object.fromEntries(ids.map((p) => [p, typeof v === 'function' ? v(p) : v]))
  // two hidden houses; at an odd table two of the smaller one are told about each other
  let party = null, told = []
  if (faction) {
    const mixed = shuffle(ids), small = Math.floor(n / 2)
    party = Object.fromEntries(mixed.map((p, i) => [p, i < small ? 'peony' : 'crab']))
    if (Math.random() < 0.5) Object.keys(party).forEach((p) => { party[p] = party[p] === 'peony' ? 'crab' : 'peony' })
    if (n % 2) told = mixed.slice(0, 2)
  }
  const st = {
    phase: 'pick', round: 0, order: [...ids], advanced, mode: faction ? 'faction' : 'pure', party, told,
    rank: each(0), merit: each(0), silver: each(START_SILVER), arrows: each(ARROWS), waiting: each(false), gifted: each(false), owed: each(0), earned: each(0),
    bond: each(null), bonds: 0, invite: {}, sworn: each(false),
    tasks: [], seats: {}, draw: {}, acts: {}, bets: {}, spies: {}, guess: {}, notes: each(() => []),
    boss: null, bossPick: null, lastTarget: null, hot: null, event: null, lastEvent: null, eventData: null,
    results: null, log: [], was: null, shooters: [], truth: [], winner: null, winners: [], deadline: null,
  }
  newRound(st, ctx)
  return st
}

function pickEvent(st) {
  if (st.advanced ? st.round < 2 : st.round % 3 !== 0) return null
  const pool = (st.advanced ? Object.keys(EVENTS) : SIMPLE_EVENTS).filter((e) => e !== st.lastEvent && (e !== 'drunk' || st.round >= 3))
  return any(pool)
}

function newRound(st, ctx) {
  st.round += 1
  st.phase = 'pick'
  const tiers = st.advanced ? (st.round <= 2 ? ['safe', 'mid'] : ['safe', 'mid', 'risk']) : ['mid']
  st.tasks = shuffle(Object.keys(CARDS)).slice(0, taskCount(st.order.length)).map((card) => ({ card, tier: any(tiers) }))
  st.seats = {}; st.draw = {}; st.acts = {}; st.bets = {}; st.spies = {}; st.guess = {}
  st.event = pickEvent(st)
  if (st.event) st.lastEvent = st.event
  st.eventData = null
  if (st.event === 'letter') st.eventData = { p: ranking(st).at(-1) }
  if (st.event === 'soup') { const [a, b] = shuffle(st.order); st.eventData = { a, b } }
  if (st.event === 'doctor') st.eventData = { answer: any(['joy', 'gut']) }
  if (st.event === 'drunk') {
    const shot = st.shooters.length ? any(st.shooters) : null
    const other = shot && any(st.order.filter((p) => !st.shooters.includes(p)))
    st.eventData = { names: shot ? shuffle([shot, other].filter(Boolean)) : [] }
  }
  st.boss = st.round >= 2 ? ranking(st)[0] : null
  st.bossPick = null
  arm(st, PICK_MS, ctx)
}

function deal(st, ctx) {
  const n = st.order.length, slots = slotsFor(n)
  // anyone who did not choose goes where there is room, fewest first
  shuffle(st.order.filter((p) => st.seats[p] == null)).forEach((p) => {
    const open = st.tasks.map((_, k) => k).filter((k) => members(st, k).length < slots)
    st.seats[p] = shuffle(open).sort((a, b) => members(st, a).length - members(st, b).length)[0]
  })
  st.order.forEach((p) => { st.draw[p] = 1 + rnd(3) })
  if (st.event === 'letter') st.draw[st.eventData.p] += 1
  if (st.event === 'soup') { const { a, b } = st.eventData;[st.draw[a], st.draw[b]] = [st.draw[b], st.draw[a]] }
  st.phase = 'plan'
  arm(st, PLAN_MS, ctx)
}

const value = (st, p, a) => (a.do === 'boast' ? 1 : st.draw[p]) + (a.trick?.t === 'buff' ? 1 : 0)

function settle(st, ctx) {
  st.order.forEach((p) => { if (!st.acts[p]) st.acts[p] = { do: 'work', trick: null } }) // out of time means honest work
  const act = st.acts, before = { ...st.rank }
  const does = (p, t) => act[p].trick?.t === t
  const aimed = (t, k) => st.order.filter((p) => does(p, t) && act[p].trick.k === k)
  const gain = Object.fromEntries(st.order.map((p) => [p, st.owed[p]])) // last day's quiet rewards arrive now
  const arrived = { ...st.owed }
  st.order.forEach((p) => { st.owed[p] = 0 })
  const passed = {}, helped = {}, hit = {}
  const tasks = st.tasks.map((task, k) => {
    const team = members(st, k), tier = TIERS[task.tier], need = needFor(team.length, task.tier)
    const shots = aimed('shoot', k), helps = aimed('help', k)
    const total = team.reduce((n, p) => n + value(st, p, act[p]), 0) + helps.length - shots.length
    const pass = team.length > 0 && total >= need
    team.forEach((p) => {
      const a = act[p]
      passed[p] = pass
      if (pass) {
        // alone, nobody shares the work or spoils it from inside, so it counts for little
        if (team.length === 1) gain[p] += TRICK.solo
        else gain[p] += (a.do === 'boast' && st.event !== 'dowager' ? tier.boast : tier.work) + (st.rank[p] < PIN ? 1 : 0)
        if (st.event === 'letter' && st.eventData.p === p) gain[p] += 2
        return
      }
      let cost = tier.fail + (st.event === 'dowager' && a.do === 'boast' ? 2 : 0)
      const together = friends(st, p).some((x) => team.includes(x))
      if (together) cost = st.advanced ? Math.ceil(cost / 2) : Math.min(cost, 2)
      if (does(p, 'guard')) cost = Math.floor(cost / 2)
      gain[p] -= cost
    })
    if (pass) helps.forEach((p) => { gain[p] += TRICK.help; helped[p] = true })
    // an arrow scores only when the errand would have passed without the arrows
    else if (team.length && total + shots.length >= need) shots.forEach((p) => {
      hit[p] = true
      st.owed[p] = TRICK.hit + (st.hot && st.hot !== p && team.includes(st.hot) ? FAVOR.shot : 0)
    })
    return { card: task.card, tier: task.tier, team, total, need, pass }
  })
  const errand = Object.fromEntries(st.order.map((p) => [p, gain[p] - arrived[p] - (helped[p] ? TRICK.help : 0)]))
  const won = {}
  Object.entries(st.bets).forEach(([p, b]) => { won[p] = tasks[b.k].pass === b.win ? TRICK.bet : 0 })
  st.shooters = st.order.filter((p) => does(p, 'shoot'))
  // what the bank found out
  Object.entries(st.spies).forEach(([p, x]) => Object.assign(today(st, p, 'spy') || {}, { do: act[x].do, v: value(st, x, act[x]), trick: act[x].trick?.t || null }))
  Object.keys(st.bets).forEach((p) => Object.assign(today(st, p, 'bet') || {}, { gain: won[p] }))
  if (st.advanced) st.order.filter((p) => noble(st, p)).forEach((p) => st.notes[p].push({ round: st.round, k: 'ears', n: st.shooters.length }))
  // the Emperor turns one name tablet
  const tickets = st.order.map((p) => (p === st.hot ? 0 : 1 + (passed[p] ? 1 : 0) + (does(p, 'dress') ? FAVOR.dress : 0)))
  let x = Math.random() * tickets.reduce((a, b) => a + b, 0)
  st.hot = st.order.find((_, i) => (x -= tickets[i]) < 0) || st.order[0]
  gain[st.hot] += FAVOR.merit
  st.silver[st.hot] += FAVOR.silver
  st.was = { ...st.merit }
  st.order.forEach((p) => { st.merit[p] = Math.max(0, st.merit[p] + gain[p]) })
  // the day's silver, at the rank held during it
  const paid = {}, guessed = {}
  st.order.forEach((p) => {
    const pay = income(before[p], st.bossPick, p, st.event)
    guessed[p] = st.event === 'doctor' && st.guess[p] === st.eventData.answer ? GUESS_PAY : 0
    paid[p] = pay + (p === st.hot ? FAVOR.silver : 0) + guessed[p] + (won[p] || 0)
    st.silver[p] += paid[p] - (p === st.hot ? FAVOR.silver : 0)
    st.earned[p] += pay
  })
  st.truth.push({ round: st.round, acts: Object.fromEntries(st.order.map((p) => [p, { do: act[p].do, v: value(st, p, act[p]), trick: act[p].trick }])), tasks, hot: st.hot })
  st.results = { round: st.round, tasks, hot: st.hot, boss: st.bossPick, moves: [] }
  // what the whole table saw, round by round
  st.log.push({ round: st.round, event: st.event, eventData: st.eventData, boss: st.bossPick, tasks, hot: st.hot })

  // crowning comes before promotions: she had to be waiting already, and her own errand has to pass
  const top = needAt(EMPRESS, st.round, st.advanced)
  let crowned = shuffle(st.order.filter((p) => st.waiting[p] && passed[p] && st.merit[p] >= top)).sort((a, b) => st.merit[b] - st.merit[a] || st.earned[b] - st.earned[a])[0] || null
  st.order.forEach((p) => {
    if (p === crowned) return
    if (st.rank[p] < TOP && st.merit[p] >= needAt(st.rank[p] + 1, st.round, st.advanced)) {
      st.rank[p] += 1
      st.results.moves.push({ p, up: true })
      if (st.rank[p] === PIN && !st.gifted[p]) { st.gifted[p] = true; st.arrows[p] = Math.min(MAX_ARROWS, st.arrows[p] + 1) }
    } else if (st.rank[p] > 0 && st.merit[p] < needAt(st.rank[p], st.round, st.advanced)) {
      st.rank[p] -= 1
      st.results.moves.push({ p, up: false })
      if (st.rank[p] === PIN - 1) leave(st, p) // out of the back rooms
    }
    st.merit[p] = Math.min(st.merit[p], needAt(st.rank[p] + 1, st.round, st.advanced))
    st.waiting[p] = st.rank[p] === TOP && st.merit[p] >= top
  })
  if (!crowned && st.round >= paceOf(st.advanced).last) crowned = ranking(st)[0]
  // her own record of the day, for the notebook on her phone
  st.order.forEach((p) => {
    const move = st.results.moves.find((x) => x.p === p)
    st.notes[p].push({ round: st.round, k: 'result', pass: passed[p], owed: st.owed[p], from: st.was[p], to: st.merit[p], move: p === crowned ? true : move ? move.up : null, rank: p === crowned ? EMPRESS : st.rank[p], hot: st.hot === p, lots: tickets[st.order.indexOf(p)],
      errand: errand[p], arrived: arrived[p], help: helped[p] ? TRICK.help : 0, pay: paid[p], guess: guessed[p], wager: won[p] || 0,
      total: tickets.reduce((a, b) => a + b, 0), dressed: does(p, 'dress'), shot: does(p, 'shoot'), hit: !!hit[p],
      // what she put in, against what her errand came to
      did: act[p].do, v: value(st, p, act[p]), sum: tasks[st.seats[p]].total, need: tasks[st.seats[p]].need, mates: tasks[st.seats[p]].team.length - 1,
      shots: aimed('shoot', st.seats[p]).length, helps: aimed('help', st.seats[p]).length,
      ...(st.event === 'doctor' && { doctor: { said: st.guess[p] || null, answer: st.eventData.answer } }) })
  })
  if (crowned) return crown(st, crowned, ctx)
  st.phase = 'reveal'
  arm(st, REVEAL_MS, ctx)
}

function leave(st, p) {
  const g = st.bond[p]
  if (g == null) return
  st.bond[p] = null
  const rest = st.order.filter((x) => st.bond[x] === g)
  if (rest.length === 1) st.bond[rest[0]] = null
}

function crown(st, p, ctx) {
  st.rank[p] = EMPRESS
  st.results.moves.push({ p, up: true })
  st.order.forEach((x) => { st.waiting[x] = false })
  st.invite = {}
  st.winner = p
  st.winners = st.mode === 'faction' ? st.order.filter((x) => st.party[x] === st.party[p]) : [p]
  st.phase = 'over'
  arm(st, 0, ctx)
}

const picksDone = (st) => st.order.every((p) => st.seats[p] != null) && (!st.boss || !!st.bossPick) && (st.event !== 'doctor' || st.order.every((p) => st.guess[p]))

const jot = (st, p, note) => st.notes[p].push({ round: st.round, ...note })
const today = (st, p, k) => st.notes[p].find((n) => n.round === st.round && n.k === k)

const cooling = (st, pid) => st.boosted?.[pid] === st.round - 1

// The second action: at most one a day, sent with her errand choice so the day cannot close without it.
function trick(st, pid, x) {
  const { t } = x, adv = st.advanced
  const other = st.order.includes(x.p) && x.p !== pid ? x.p : null
  const errand = st.tasks[x.k] && members(st, x.k).length ? x.k : null
  const mine = errand === st.seats[pid]
  const pay = (k) => { if (st.silver[pid] < PRICE[k]) return false; st.silver[pid] -= PRICE[k]; return true }
  const poor = '银两不够 / Not enough silver'
  if (!TRICKS.includes(t) || (!adv && ['buff', 'spy', 'bet', 'arrow', 'party'].includes(t)) || (adv && t === 'sister')) return '这一版没有这个 / Not in this edition'
  if (['spy', 'bet', 'arrow', 'party', 'sister'].includes(t) && !noble(st, pid)) return '嫔位以上才能用 / From Concubine up'
  if (t === 'shoot') {
    if (errand == null) return '选一项有人办的宫务 / Pick an errand somebody is on'
    if (st.arrows[pid] < 1) return '没有冷箭了 / No arrows left'
    st.arrows[pid] -= 1
    jot(st, pid, { k: 'shoot', card: st.tasks[errand].card })
  } else if (t === 'help') {
    if (errand == null || mine) return '只能帮别人的宫务 / Help an errand you are not on'
    jot(st, pid, { k: 'help', card: st.tasks[errand].card })
  } else if (t === 'dress' || t === 'guard' || t === 'buff') {
    if (t === 'dress' && st.hot === pid) return '昨天刚得宠，今天不进抽签 / Favoured last day: not in today’s draw'
    if (t === 'buff' && cooling(st, pid)) return '昨天刚用过加成 / You boosted last day'
    if (!pay(t)) return poor
    if (t === 'buff') (st.boosted ||= {})[pid] = st.round // never two days running
    jot(st, pid, { k: 'item', t })
  } else if (t === 'spy') {
    if (!other) return '选一个人 / Pick someone'
    if (!pay('spy')) return poor
    st.spies[pid] = other
    jot(st, pid, { k: 'spy', p: other })
  } else if (t === 'bet') {
    if (errand == null || mine) return '只能押别人的宫务 / Bet on an errand you are not on'
    st.bets[pid] = { k: errand, win: !!x.win }
    jot(st, pid, { k: 'bet', card: st.tasks[errand].card, win: !!x.win })
  } else if (t === 'arrow') {
    if (st.arrows[pid] >= MAX_ARROWS) return '冷箭已经满了 / Your quiver is full'
    if (!pay('arrow')) return poor
    st.arrows[pid] += 1
    jot(st, pid, { k: 'arrow', n: st.arrows[pid] })
  } else {
    if (!other || st.rank[other] > st.rank[pid]) return '只能邀同级或更低的人 / Invite your rank or below'
    if (st.bond[other] != null) return 'TA 已经有人了 / She already has allies'
    if (t === 'sister' && (st.bond[pid] != null || st.sworn[pid])) return '金兰只能结一次 / Only one sworn sister'
    if (t === 'party' && friends(st, pid).length >= 2) return '暗党最多 3 人 / A faction holds three at most'
    st.invite[other] = pid
    jot(st, pid, { k: 'invite', p: other })
  }
  return null
}

function answer(st, pid, yes) {
  const from = st.invite[pid]
  delete st.invite[pid]
  if (!from) return
  const joined = yes && join(st, pid, from)
  const sent = [...st.notes[from]].reverse().find((n) => n.k === 'invite' && n.p === pid)
  if (sent) sent.joined = joined
  jot(st, pid, { k: 'answer', p: from, yes, joined })
}
function join(st, pid, from) {
  if (st.bond[pid] != null || !noble(st, from)) return false
  if (st.bond[from] == null) st.bond[from] = ++st.bonds
  else if (!st.advanced || friends(st, from).length >= 2) return false
  st.bond[pid] = st.bond[from]
  if (!st.advanced) { st.sworn[from] = true; st.sworn[pid] = true }
  return true
}

export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { onTimer(st, 't', ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (m.a === 'answer') { answer(st, pid, !!m.yes); return null }
  if (st.phase === 'pick') {
    if (m.a === 'seat') {
      if (!st.tasks[m.k]) return null
      if (st.seats[pid] !== m.k && members(st, m.k).length >= slotsFor(st.order.length)) return '这项人满了 / That errand is full'
      st.seats[pid] = m.k
    } else if (m.a === 'boss' && pid === st.boss) {
      if (!st.order.includes(m.p) || m.p === pid || !['reward', 'dock'].includes(m.kind)) return null
      if (m.p === st.lastTarget) return '不能连续两天对同一人 / Not the same person twice running'
      st.bossPick = { p: m.p, kind: m.kind }
      st.lastTarget = m.p
    } else if (m.a === 'guess' && st.event === 'doctor' && ['joy', 'gut'].includes(m.g)) st.guess[pid] = m.g
    else return null
    if (picksDone(st)) deal(st, ctx)
  } else if (st.phase === 'plan') {
    if (m.a === 'act') {
      if (st.acts[pid]) return null
      const team = members(st, st.seats[pid])
      if (!['work', 'boast'].includes(m.do)) return null
      if (m.do === 'boast' && team.length < 2) return '一个人办差没法邀功 / Nobody to take credit from'
      const x = m.trick || null
      if (x) {
        const refused = trick(st, pid, x)
        if (refused) return refused
      }
      st.acts[pid] = { do: m.do, trick: x && { t: x.t, ...(x.k != null && { k: x.k }), ...(x.p != null && { p: x.p }), ...(x.t === 'bet' && { win: !!x.win }) } }
      if (st.order.every((p) => st.acts[p])) settle(st, ctx)
    }
  }
  return null
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'pick') deal(st, ctx)
  else if (st.phase === 'plan') settle(st, ctx)
  else if (st.phase === 'reveal') newRound(st, ctx)
}

export function pub(st) {
  const over = st.phase === 'over'
  const e = st.event
  const eventData = e === 'doctor' ? (st.phase === 'reveal' || over ? st.eventData : {}) : st.eventData
  return {
    phase: st.phase, round: st.round, order: st.order, advanced: st.advanced, mode: st.mode,
    rank: st.rank, merit: st.merit, waiting: st.waiting, tasks: st.tasks.map((t, k) => ({ ...t, team: members(st, k), need: needFor(members(st, k).length, t.tier) })), slots: slotsFor(st.order.length),
    event: e, eventData, boss: st.boss, bossPick: st.bossPick, lastTarget: st.lastTarget, hot: st.hot,
    done: st.phase === 'plan' ? st.order.filter((p) => st.acts[p]).length : 0,
    results: st.results, log: st.log,
    deadline: st.deadline, winner: st.winner, winners: st.winners,
    ...(over && { party: st.party, truth: st.truth }),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const k = st.seats[pid]
  const mine = friends(st, pid)
  return {
    merit: st.merit[pid], was: st.was?.[pid] ?? null, silver: st.silver[pid], arrows: st.arrows[pid], owed: st.owed[pid],
    next: st.rank[pid] < EMPRESS ? needAt(st.rank[pid] + 1, st.round, st.advanced) : null,
    hold: needAt(st.rank[pid], st.round, st.advanced),
    seat: k ?? null, draw: st.phase === 'plan' ? st.draw[pid] : null, act: st.acts[pid] || null,
    party: st.party?.[pid] || null, mates: st.told.includes(pid) ? st.told.filter((p) => p !== pid) : [],
    friends: mine,
    // a faction sees each other's choice while the day is open
    friendActs: st.advanced && st.phase === 'plan' ? mine.filter((p) => st.acts[p]).map((p) => ({ p, do: st.acts[p].do, trick: st.acts[p].trick?.t || null })) : [],
    invite: st.invite[pid] || null, sworn: st.sworn[pid], cooling: cooling(st, pid), bet: st.bets[pid] || null, spy: st.spies[pid] || null,
    guess: st.guess[pid] || null, notes: st.notes[pid],
  }
}

// ---------- computer players ----------
export function botMove(st, pid) {
  if (st.phase === 'over' || !st.order.includes(pid)) return null
  if (st.invite[pid]) return { a: 'answer', yes: true }
  if (st.phase === 'pick') {
    if (st.boss === pid && !st.bossPick) {
      const others = ranking(st).filter((p) => p !== pid && p !== st.lastTarget && !st.told.includes(p))
      if (others.length) return Math.random() < 0.6 ? { a: 'boss', p: others[0], kind: 'dock' } : { a: 'boss', p: any(others), kind: 'reward' }
    }
    if (st.event === 'doctor' && !st.guess[pid]) return { a: 'guess', g: any(['joy', 'gut']) }
    if (st.seats[pid] == null) {
      const open = st.tasks.map((_, k) => k).filter((k) => members(st, k).length < slotsFor(st.order.length))
      // company pays better than sitting alone
      const busy = open.filter((k) => members(st, k).length)
      return open.length ? { a: 'seat', k: any(busy.length && Math.random() < 0.7 ? busy : open) } : null
    }
    return null
  }
  if (st.phase !== 'plan' || st.acts[pid]) return null
  const team = members(st, st.seats[pid])
  const leader = ranking(st)[0]
  const spare = [...friends(st, pid), ...(st.told.includes(pid) ? st.told : [])]
  const target = (p) => p !== pid && !spare.includes(p) && (st.waiting[p] || p === st.hot || p === leader)
  const others = st.tasks.map((_, k) => k).filter((k) => k !== st.seats[pid] && members(st, k).length)
  const hostile = others.filter((k) => members(st, k).some(target)), friendly = others.filter((k) => !hostile.includes(k))
  const lower = st.order.filter((p) => p !== pid && st.rank[p] <= st.rank[pid] && st.bond[p] == null && !st.invite[p])
  const how = team.length > 1 && !st.waiting[pid] && Math.random() < 0.25 ? 'boast' : 'work'
  const near = st.rank[pid] > 0 && st.merit[pid] - needAt(st.rank[pid], st.round, st.advanced) < TIERS.mid.fail
  const has = (k) => st.silver[pid] >= PRICE[k], chance = (x) => Math.random() < x
  let second = null
  if (st.arrows[pid] > 0 && hostile.length && chance(0.6)) second = { t: 'shoot', k: any(hostile) }
  else if ((st.waiting[pid] || near) && has('guard') && chance(0.7)) second = { t: 'guard' }
  else if (friendly.length && chance(0.3)) second = { t: 'help', k: any(friendly) }
  else if (noble(st, pid) && !st.advanced && !st.sworn[pid] && st.bond[pid] == null && lower.length && chance(0.4)) second = { t: 'sister', p: any(lower) }
  else if (noble(st, pid) && st.advanced && chance(0.4)) {
    const move = any(['party', 'arrow', 'bet', 'bet'])
    if (move === 'party' && lower.length && friends(st, pid).length < 2) second = { t: 'party', p: any(lower) }
    else if (move === 'arrow' && st.arrows[pid] < MAX_ARROWS && has('arrow')) second = { t: 'arrow' }
    else if (move === 'bet' && others.length) { const k = any(others); second = { t: 'bet', k, win: st.tasks[k].tier !== 'risk' } }
  }
  if (!second && st.advanced && !cooling(st, pid) && has('buff') && (team.length === 1 ? st.draw[pid] < needFor(1, st.tasks[st.seats[pid]].tier) : chance(0.3))) second = { t: 'buff' }
  if (!second && st.hot !== pid && has('dress') && chance(0.7)) second = { t: 'dress' }
  return { a: 'act', do: how, trick: second }
}
