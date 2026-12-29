// 凤位争夺战 (Battle for the Phoenix Throne). Everyone is a palace woman climbing nine ranks by running palace
// errands. Each day: pick an errand, then in secret work or take credit and play at most one card. The first to
// gather enough favour is crowned Empress, and from then on the whole table is against her: she has three points
// of standing, and if they are gone she falls. If she holds for five days she becomes Empress Dowager and wins.
import { shuffle } from '../../poker/engine'
import { CARDS, buildDeck } from './cards'

export { CARDS, KINDS, deckKinds } from './cards'
export const defaults = { edition: 'simple' }
export const RANKS = [
  { zh: '答应', en: 'Attendant', pay: 50 },
  { zh: '常在', en: 'Lady', pay: 80 },
  { zh: '贵人', en: 'Noble Lady', pay: 100 },
  { zh: '嫔', en: 'Concubine', pay: 150 },
  { zh: '妃', en: 'Consort', pay: 200 },
  { zh: '贵妃', en: 'Noble Consort', pay: 250 },
  { zh: '皇贵妃', en: 'Imperial Consort', pay: 300 },
  { zh: '皇后', en: 'Empress', pay: 300 },
  { zh: '太后', en: 'Empress Dowager', pay: 300 },
]
// Favour that holds each rank up to Empress, and when overtime starts.
export const PACE = {
  simple: { need: [0, 5, 9, 14, 18, 23, 27, 31], overtime: 14, drop: 3, last: 22 },
  advanced: { need: [0, 13, 26, 39, 52, 65, 76, 87], overtime: 20, drop: 4, last: 30 },
}
export const paceOf = (advanced) => PACE[advanced ? 'advanced' : 'simple']
export const PIN = 3, TOP = 6, EMPRESS = 7, DOWAGER = 8 // 嫔 is where schemes and alliances begin
export const PICK_MS = 25000, PLAN_MS = 60000, REVEAL_MS = 35000
export const HAND = 5, START_HAND = 3, START_SILVER = 100, BUY = 100
export const WARDS = 2 // wards in one hand at most, so they cannot clog it
export const REIGN = 5                  // days an Empress must last
// her standing, and how many different blows it takes in one day to cost her a point: a bigger table has to act
// together. With five days to hold, most reigns are now toppled (players found it too hard with three); nine and
// ten have a point more, or hardly any reign would last there.
export const powerFor = (n, advanced) => (n === 4 ? (advanced ? 2 : 3) : n >= 9 ? 4 : n >= 7 ? 3 : 2)
export const knocksFor = (n) => (n <= 4 ? 1 : 2)
// one deck cannot deal nine or ten hands, so a table that size plays with two
export const decksFor = (n) => (n >= 9 ? 2 : 1)
export const SIGN = 3, LAST_BLOW = 5    // a petition pays or costs its signers; whoever finishes her is rewarded
export const FAVOR = { merit: 4, silver: 100, dress: 3, pillow: 5, shot: 2 }
export const GUESS_PAY = 100
// What silver buys besides a card, once a day each: `add` is points on the errand, or extra lots for the Emperor.
// The two highest ranks cannot buy them, and savings stop at PURSE, so money never helps a runaway leader.
export const TIPS = { push: { price: 300, add: 1 }, lots: { price: 200, add: 2 } }
export const PURSE = 1000
export const GAIN = { solo: 2, trip: 3, help: 2, pearl: 2, dance: 4, tattle: 3, bite: 3, contest: 3, snack: 100, bet: 150 }
export const TIERS = {
  safe: { zh: '稳妥', en: 'Safe', d: -1, work: 3, boast: 5, fail: 3 },
  mid: { zh: '争锋', en: 'Contested', d: 0, work: 4, boast: 7, fail: 3 },
  risk: { zh: '暗箭', en: 'Perilous', d: 1, work: 6, boast: 9, fail: 4 },
}
export const ERRANDS = {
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

const rnd = (n) => Math.floor(Math.random() * n)
const any = (list) => list[rnd(list.length)]
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export const taskCount = (n) => (n <= 4 ? 2 : 3)
export const slotsFor = (n) => Math.ceil(n / taskCount(n))
export const needFor = (size, tier = 'mid') => Math.max(2, 2 * size - 1 + TIERS[tier].d)
// more than half of everyone but the Empress; at nine and ten exactly half is enough, or nine reigns almost
// always lasted (tuned by simulation)
export const petitionNeed = (n) => (n >= 9 ? Math.ceil((n - 1) / 2) : Math.floor((n - 1) / 2) + 1)
// after the overtime day every rank gets cheaper each day, so somebody is always crowned
export const needAt = (rank, round, advanced) => {
  const { need, overtime, drop } = paceOf(advanced)
  const r = Math.min(rank, EMPRESS)
  return r === 0 ? 0 : Math.max(r, need[r] - drop * Math.max(0, round - overtime))
}
// the silver a day brings, after the seal and any shortage
export const income = (rank, money, p, event) => Math.floor(RANKS[rank].pay * (money?.p === p ? (money.kind === 'reward' ? 2 : 0) : 1) * (event === 'poor' ? 0.5 : 1))
export const members = (st, k) => st.order.filter((p) => st.seats[p] === k)
const above = (st) => (a, b) => st.rank[b] - st.rank[a] || st.merit[b] - st.merit[a]
export const ranking = (st) => shuffle(st.order).sort(above(st))
export const noble = (st, p) => st.rank[p] >= PIN
export const friends = (st, p) => (st.bond[p] == null ? [] : st.order.filter((x) => x !== p && st.bond[x] === st.bond[p]))
const capOf = (st, p) => needAt(Math.min(st.rank[p] + 1, EMPRESS), st.round, st.advanced)
const note = (st, p, n) => st.notes[p].push({ round: st.round, ...n })

function drawCard(st, p, mayEvent) {
  if (st.hand[p].length >= HAND) return null
  for (let tries = 0; tries < 80; tries++) {
    if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = [] }
    const c = st.deck.pop()
    if (!c) return null
    if (CARDS[c.k].kind === 'event') {
      // one event a day, and only at the morning draw
      if (mayEvent && !st.event) st.event = c.k
      st.discard.push(c)
      continue
    }
    if (CARDS[c.k].kind === 'ward' && st.hand[p].filter((x) => CARDS[x.k].kind === 'ward').length >= WARDS) { st.discard.push(c); continue }
    st.hand[p].push(c)
    return c
  }
  return null
}
const spend = (st, p, u) => {
  const i = st.hand[p].findIndex((c) => c.u === u)
  if (i < 0) return null
  const [c] = st.hand[p].splice(i, 1)
  st.discard.push(c)
  return c
}
const holding = (st, p, k) => st.hand[p].find((c) => c.k === k)

export function create(ids, settings = {}, ctx) {
  const n = ids.length
  if (n < 3 || n > 10) return { error: '需要 3–10 人 / Needs 3–10 players' }
  const advanced = { ...defaults, ...settings }.edition === 'advanced'
  const each = (v) => Object.fromEntries(ids.map((p) => [p, typeof v === 'function' ? v(p) : v]))
  const st = {
    phase: 'pick', round: 0, order: [...ids], advanced,
    rank: each(0), merit: each(0), silver: each(START_SILVER), hand: each(() => []), owed: each(0), earned: each(0),
    bond: each(null), bonds: 0, invite: {}, sworn: each(false), invited: {}, bought: {}, tips: {},
    deck: shuffle(buildDeck(advanced, decksFor(n))), discard: [],
    empress: null, power: 0, reign: 0, seal: null, confined: null, lastConfined: null,
    tasks: [], seats: {}, draw: {}, acts: {}, guess: {}, notes: each(() => []),
    hot: null, event: null, eventData: null,
    results: null, log: [], was: null, shooters: [], truth: [], winner: null, winners: [], deadline: null,
  }
  ids.forEach((p) => { while (st.hand[p].length < START_HAND) drawCard(st, p, false) })
  newRound(st, ctx)
  return st
}

function newRound(st, ctx) {
  st.round += 1
  st.phase = 'pick'
  const tiers = st.advanced ? (st.round <= 2 ? ['safe', 'mid'] : ['safe', 'mid', 'risk']) : ['mid']
  st.tasks = shuffle(Object.keys(ERRANDS)).slice(0, taskCount(st.order.length)).map((card) => ({ card, tier: any(tiers) }))
  st.seats = {}; st.draw = {}; st.acts = {}; st.guess = {}; st.bought = {}; st.tips = {}; st.invited = {}
  st.seal = null; st.confined = null
  st.event = null; st.eventData = null
  if (st.round > 1) {
    // one card each morning, and one more for whoever is furthest behind
    const low = Math.min(...st.order.map((p) => st.rank[p])), high = Math.max(...st.order.map((p) => st.rank[p]))
    shuffle(st.order).forEach((p) => {
      drawCard(st, p, true)
      if (st.rank[p] === low && low < high) drawCard(st, p, true)
    })
  }
  setUpEvent(st)
  arm(st, PICK_MS, ctx)
}

function setUpEvent(st) {
  const e = st.event
  if (e === 'letter') st.eventData = { p: ranking(st).at(-1) }
  if (e === 'soup') { const [a, b] = shuffle(st.order); st.eventData = { a, b } }
  if (e === 'doctor') st.eventData = { answer: any(['joy', 'gut']) }
  if (e === 'drunk') {
    const shot = st.shooters.length ? any(st.shooters) : null
    const other = shot && any(st.order.filter((p) => !st.shooters.includes(p)))
    st.eventData = { names: shot ? shuffle([shot, other].filter(Boolean)) : [] }
  }
  if (e === 'amnesty') st.order.forEach((p) => { st.merit[p] = Math.max(st.merit[p], Math.min(capOf(st, p), st.merit[p] + 3)) })
  if (e === 'fire') st.order.forEach((p) => {
    if (!st.hand[p].length) return
    const c = spend(st, p, any(st.hand[p]).u)
    note(st, p, { k: 'burnt', card: c.k })
  })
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
  st.confined = st.seal?.confine || null
  st.phase = 'plan'
  arm(st, PLAN_MS, ctx)
}

function leave(st, p) {
  const g = st.bond[p]
  if (g == null) return
  st.bond[p] = null
  const rest = st.order.filter((x) => st.bond[x] === g)
  if (rest.length === 1) st.bond[rest[0]] = null
}

function settle(st, ctx) {
  st.order.forEach((p) => { if (!st.acts[p]) st.acts[p] = { do: 'work', card: null, sign: false } }) // out of time means honest work
  const act = st.acts, before = { ...st.rank }, reigning = st.empress
  const cardOf = (p) => act[p].card
  const playing = (k) => st.order.filter((p) => cardOf(p)?.k === k)
  // every change of favour and silver is kept by name, so the phone can show where it came from
  const parts = Object.fromEntries(st.order.map((p) => [p, {}])), coins = Object.fromEntries(st.order.map((p) => [p, {}]))
  const add = (p, key, n) => { if (n) parts[p][key] = (parts[p][key] || 0) + n }
  const coin = (p, key, n) => { if (n) coins[p][key] = (coins[p][key] || 0) + n }
  st.order.forEach((p) => { add(p, 'arrived', st.owed[p]); st.owed[p] = 0 }) // last day's quiet rewards arrive now

  // 1. wards answer schemes before anything else happens
  const schemes = shuffle(st.order.filter((p) => cardOf(p) && CARDS[cardOf(p).k].kind === 'scheme')).map((by) => ({ by, ...cardOf(by) }))
  schemes.forEach((s) => {
    const targets = s.k === 'trip' ? members(st, s.errand).filter((p) => p !== s.by).sort(above(st)) : [s.p]
    const holder = targets.find((p) => holding(st, p, 'charm') || holding(st, p, 'bite'))
    if (!holder) return
    const ward = holding(st, holder, 'bite') || holding(st, holder, 'charm')
    spend(st, holder, ward.u)
    s.blocked = true
    if (ward.k === 'bite') add(s.by, 'bite', -GAIN.bite)
    note(st, holder, { k: 'warded', card: s.k, with: ward.k })
    note(st, s.by, { k: 'blocked', card: s.k, with: ward.k })
  })
  const live = schemes.filter((s) => !s.blocked)

  // 2. the draws
  live.filter((s) => s.k === 'bean').forEach((s) => { st.draw[s.p] = 0 })
  playing('swap').forEach((by) => { const p = cardOf(by).p;[st.draw[by], st.draw[p]] = [st.draw[p], st.draw[by]] })

  // 3. the errands
  const tipped = (p, kind) => (st.tips[p]?.[kind] ? TIPS[kind].add : 0)
  const value = (p) => (act[p].do === 'boast' ? 1 : st.draw[p]) + tipped(p, 'push')
  const passed = {}, sunkBy = {}
  const tasks = st.tasks.map((task, k) => {
    const team = members(st, k), tier = TIERS[task.tier], need = needFor(team.length, task.tier)
    const shots = live.filter((s) => s.k === 'trip' && s.errand === k), helps = playing('help').filter((p) => cardOf(p).errand === k)
    const total = team.reduce((n, p) => n + value(p), 0) + helps.length - shots.length
    const pass = team.length > 0 && total >= need
    // sabotage scores only when the errand would have passed without it
    if (!pass && team.length && total + shots.length >= need) {
      team.forEach((p) => { sunkBy[p] = shots.map((s) => s.by) })
      shots.forEach((s) => { st.owed[s.by] += GAIN.trip + (st.hot && st.hot !== s.by && team.includes(st.hot) ? FAVOR.shot : 0) })
    }
    team.forEach((p) => {
      passed[p] = pass
      if (pass) {
        // alone, nobody shares the work or spoils it from inside, so it counts for little
        if (team.length === 1) add(p, 'errand', GAIN.solo)
        else add(p, 'errand', (act[p].do === 'boast' && st.event !== 'dowager' ? tier.boast : tier.work) + (st.rank[p] < PIN ? 1 : 0))
        if (st.event === 'letter' && st.eventData.p === p) add(p, 'letter', 2)
        return
      }
      let cost = tier.fail + (st.event === 'dowager' && act[p].do === 'boast' ? 2 : 0)
      if (friends(st, p).some((x) => team.includes(x))) cost = st.advanced ? Math.ceil(cost / 2) : Math.min(cost, 2)
      add(p, 'errand', -cost)
    })
    if (pass) helps.forEach((p) => add(p, 'help', GAIN.help))
    return { card: task.card, tier: task.tier, team, total, need, pass }
  })

  // 4. favour cards
  playing('pearl').forEach((p) => add(p, 'pearl', GAIN.pearl))
  playing('dance').forEach((p) => { if (passed[p]) add(p, 'dance', GAIN.dance) })

  // 5. schemes aimed at one person
  live.forEach((s) => {
    if (s.k === 'tattle') add(s.p, 'tattle', -GAIN.tattle)
    else if (s.k === 'rift') { if (friends(st, s.p).length) { leave(st, s.p); note(st, s.p, { k: 'torn' }) } else add(s.p, 'rift', -GAIN.tattle) }
    else if (s.k === 'steal' && st.hand[s.p].length) {
      const i = rnd(st.hand[s.p].length), [c] = st.hand[s.p].splice(i, 1)
      if (st.hand[s.by].length < HAND) st.hand[s.by].push(c); else st.discard.push(c)
      note(st, s.p, { k: 'robbed', card: c.k })
      note(st, s.by, { k: 'took', card: c.k, p: s.p })
    }
  })

  // 6. contests, fought in the open
  const contests = st.order.filter((p) => cardOf(p) && CARDS[cardOf(p).k].kind === 'contest').map((a) => {
    const { k, p: b } = cardOf(a), card = CARDS[k], av = st.draw[a], bv = st.draw[b]
    const winner = av === bv ? null : (card.low ? av < bv : av > bv) ? a : b
    if (winner) {
      const loser = winner === a ? b : a
      if (card.silver) { const pay = Math.min(GAIN.snack, st.silver[loser]); coin(loser, 'snack', -pay); coin(winner, 'snack', pay) }
      else { add(loser, 'contest', -GAIN.contest); add(winner, 'contest', GAIN.contest) }
    }
    return { a, b, card: k, av, bv, winner }
  })

  // 7. the petition against the Empress
  let petition = null
  if (reigning) {
    const signers = st.order.filter((p) => p !== reigning && act[p].sign)
    const need = petitionNeed(st.order.length), carried = signers.length >= need
    signers.forEach((p) => add(p, 'petition', carried ? SIGN : -SIGN))
    // names come out only when a petition fails
    petition = { count: signers.length, need, carried, signers: carried ? [] : signers }
  }

  // 8. wagers and spies
  playing('bet').forEach((p) => { if (tasks[cardOf(p).errand].pass === !!cardOf(p).win) coin(p, 'bet', GAIN.bet) })
  playing('spy').forEach((p) => { const x = cardOf(p).p; note(st, p, { k: 'spy', p: x, do: act[x].do, v: value(x), card: cardOf(x)?.k || null }) })
  st.shooters = schemes.filter((s) => s.k === 'trip').map((s) => s.by)

  // 9. the Emperor turns one name tablet
  const tickets = st.order.map((p) => (p === st.hot ? 0 : 1 + (passed[p] ? 1 : 0) + (cardOf(p)?.k === 'dress' ? FAVOR.dress : 0) + (cardOf(p)?.k === 'pillow' ? FAVOR.pillow : 0) + tipped(p, 'lots')))
  const allLots = tickets.reduce((a, b) => a + b, 0)
  let x = Math.random() * allLots
  st.hot = st.order.find((_, i) => (x -= tickets[i]) < 0) || st.order[0]
  add(st.hot, 'favour', FAVOR.merit)
  coin(st.hot, 'favour', FAVOR.silver)

  // 10. the Empress's standing: one knock at most from each of the four ways
  let dethroned = null, saved = false
  const knocks = []
  if (reigning) {
    if (passed[reigning] === false) knocks.push({ kind: 'errand', by: sunkBy[reigning] || [] })
    const hits = live.filter((s) => s.k !== 'trip' && s.p === reigning)
    if (hits.length) knocks.push({ kind: 'card', by: hits.map((s) => s.by) })
    const beaten = contests.filter((c) => c.winner && c.winner !== reigning && (c.a === reigning || c.b === reigning))
    if (beaten.length) knocks.push({ kind: 'contest', by: beaten.map((c) => c.winner) })
    if (petition.carried) knocks.push({ kind: 'petition', by: [] })
    // a point is lost at most once a day, and only when enough different blows land together
    const felt = knocks.length >= knocksFor(st.order.length)
    if (felt) st.power -= 1
    const blow = felt && st.power <= 0 ? knocks[knocks.length - 1] : null
    if (blow) {
      const pardon = holding(st, reigning, 'pardon')
      if (pardon) { spend(st, reigning, pardon.u); st.power = 1; saved = true; note(st, reigning, { k: 'saved' }) }
      else {
        const by = [...new Set(knocks.flatMap((k) => k.by))].filter((p) => p !== reigning)
        by.forEach((p) => add(p, 'blow', LAST_BLOW))
        dethroned = { p: reigning, by: blow.kind }
      }
    }
  }

  // 11. favour and silver are paid
  st.was = { ...st.merit }
  st.order.forEach((p) => { st.merit[p] = Math.max(0, st.merit[p] + Object.values(parts[p]).reduce((a, b) => a + b, 0)) })
  st.order.forEach((p) => {
    const pay = income(before[p], st.seal?.money, p, st.event)
    coin(p, 'pay', pay)
    if (st.event === 'doctor' && st.guess[p] === st.eventData.answer) coin(p, 'guess', GUESS_PAY)
    const over = st.silver[p] + Object.values(coins[p]).reduce((a, b) => a + b, 0) - PURSE
    if (over > 0) coin(p, 'full', -over)
    st.silver[p] = Math.max(0, st.silver[p] + Object.values(coins[p]).reduce((a, b) => a + b, 0))
    st.earned[p] += pay
  })

  // 12. ranks move
  const moves = []
  if (dethroned) {
    st.rank[reigning] = TOP - 1
    st.merit[reigning] = needAt(TOP - 1, st.round, st.advanced)
    st.empress = null; st.power = 0; st.reign = 0
    moves.push({ p: reigning, up: false })
  }
  st.order.forEach((p) => {
    if (p === reigning) return
    if (st.rank[p] < TOP && st.merit[p] >= needAt(st.rank[p] + 1, st.round, st.advanced)) {
      st.rank[p] += 1
      moves.push({ p, up: true })
    } else if (st.rank[p] > 0 && st.merit[p] < needAt(st.rank[p], st.round, st.advanced)) {
      const pardon = holding(st, p, 'pardon')
      if (pardon) { spend(st, p, pardon.u); st.merit[p] = needAt(st.rank[p], st.round, st.advanced); note(st, p, { k: 'saved' }) }
      else {
        st.rank[p] -= 1
        moves.push({ p, up: false })
        if (st.rank[p] === PIN - 1) leave(st, p)
      }
    }
    st.merit[p] = Math.min(st.merit[p], capOf(st, p))
  })
  if (st.empress) {
    st.merit[st.empress] = Math.min(st.merit[st.empress], needAt(EMPRESS, st.round, st.advanced))
    st.reign += 1
  }

  // 13. a new Empress, if the throne is empty: she had to be an Imperial Consort already this morning
  let crowned = null
  if (!st.empress && !dethroned) {
    const top = needAt(EMPRESS, st.round, st.advanced)
    crowned = shuffle(st.order.filter((p) => before[p] === TOP && st.rank[p] === TOP && st.merit[p] >= top)).sort((a, b) => st.merit[b] - st.merit[a] || st.earned[b] - st.earned[a])[0] || null
    if (crowned) {
      st.rank[crowned] = EMPRESS; st.empress = crowned; st.power = powerFor(st.order.length, st.advanced); st.reign = 0
      moves.push({ p: crowned, up: true })
    }
  }

  st.truth.push({ round: st.round, acts: Object.fromEntries(st.order.map((p) => [p, { do: act[p].do, v: value(p), card: cardOf(p), sign: act[p].sign }])) })
  const throne = reigning && { p: reigning, knocks: knocks.map((k) => k.kind), need: knocksFor(st.order.length), power: st.power, saved }
  st.results = { round: st.round, tasks, hot: st.hot, moves, contests, petition, throne, dethroned, crowned, schemes: schemes.length }
  st.log.push({ round: st.round, event: st.event, eventData: st.eventData, seal: st.seal, tasks, hot: st.hot, contests, petition, throne, dethroned, crowned, schemes: schemes.length })

  // each player's own record of the day
  st.order.forEach((p) => {
    const move = moves.find((m) => m.p === p), k = st.seats[p]
    note(st, p, {
      k: 'result', pass: passed[p], parts: parts[p], coins: coins[p], from: st.was[p], to: st.merit[p], move: move ? move.up : null, rank: st.rank[p],
      owed: st.owed[p], hot: st.hot === p, lots: tickets[st.order.indexOf(p)], total: allLots,
      did: act[p].do, v: value(p), sum: tasks[k].total, need: tasks[k].need, mates: tasks[k].team.length - 1,
      shots: live.filter((s) => s.k === 'trip' && s.errand === k).length, helps: playing('help').filter((q) => cardOf(q).errand === k).length,
      signed: act[p].sign, ...(st.event === 'doctor' && { doctor: { said: st.guess[p] || null, answer: st.eventData.answer } }),
    })
  })

  // the end: enough days on the throne (REIGN), or the last day of all
  let winner = st.empress && st.reign >= REIGN ? st.empress : null
  if (winner) { st.rank[winner] = DOWAGER; st.results.moves.push({ p: winner, up: true }) }
  if (!winner && st.round >= paceOf(st.advanced).last) winner = st.empress || ranking(st)[0]
  if (winner) {
    st.winner = winner; st.winners = [winner]; st.invite = {}
    st.phase = 'over'
    return arm(st, 0, ctx)
  }
  st.phase = 'reveal'
  arm(st, REVEAL_MS, ctx)
}

const picksDone = (st) => st.order.every((p) => st.seats[p] != null) && (!st.empress || !!st.seal?.confine) && (st.event !== 'doctor' || st.order.every((p) => st.guess[p]))

// a card she wants to play: the reason it cannot be, or the tidy form of it
export function checkCard(st, pid, card) {
  const held = st.hand[pid].find((c) => c.u === card?.u)
  if (!held) return '手里没有这张牌 / You do not hold that card'
  const k = held.k, c = CARDS[k], out = { u: held.u, k }
  if (c.auto) return '这张牌会自己生效 / This one plays by itself'
  if (st.confined === pid) return '你被禁足了，今天不能出牌 / Confined: no cards today'
  if (k === 'dress' && st.hot === pid) return '昨天刚得宠，今天不进抽签 / Favoured last day: not in today’s draw'
  if (c.target === 'errand') {
    const team = st.tasks[card.errand] ? members(st, card.errand) : []
    if (!team.length) return '选一项有人办的宫务 / Pick an errand somebody is on'
    if (k !== 'trip' && card.errand === st.seats[pid]) return '只能选别人的宫务 / Pick an errand you are not on'
    if (k === 'trip' && !team.some((p) => p !== pid && noble(st, p))) return '只有嫔位以上的差事能使绊子 / Only errands with a Concubine or higher'
    out.errand = card.errand
    if (k === 'bet') out.win = !!card.win
  }
  if (c.target === 'player') {
    if (!st.order.includes(card.p) || card.p === pid) return '选一个人 / Pick someone'
    if (c.kind === 'scheme' && !noble(st, card.p)) return '嫔位以下受保护 / Below Concubine is protected'
    out.p = card.p
  }
  return out
}

function invite(st, pid, p) {
  if (!noble(st, pid)) return '嫔位以上才能用 / From Concubine up'
  if (!st.order.includes(p) || p === pid || st.rank[p] > st.rank[pid]) return '只能邀同级或更低的人 / Invite your rank or below'
  if (st.bond[p] != null) return 'TA 已经有人了 / She already has allies'
  if (!st.advanced && (st.bond[pid] != null || st.sworn[pid])) return '金兰只能结一次 / Only one sworn sister'
  if (st.advanced && friends(st, pid).length >= 2) return '暗党最多 3 人 / A faction holds three at most'
  if (st.invited[pid]) return '今天已经邀过了 / One invitation a day'
  st.invited[pid] = true
  st.invite[p] = pid
  note(st, pid, { k: 'invite', p })
  return null
}
function answer(st, pid, yes) {
  const from = st.invite[pid]
  delete st.invite[pid]
  if (!from) return
  const joined = yes && join(st, pid, from)
  const sent = [...st.notes[from]].reverse().find((n) => n.k === 'invite' && n.p === pid)
  if (sent) sent.joined = joined
  note(st, pid, { k: 'answer', p: from, yes, joined })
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
  const open = st.phase === 'pick' || (st.phase === 'plan' && !st.acts[pid])
  if (m.a === 'invite') return open ? invite(st, pid, m.p) : null
  if (m.a === 'buy') {
    if (!open) return null
    if (st.confined === pid) return '你被禁足了 / You are confined'
    if (st.bought[pid]) return '一天只能加抽一张 / One extra card a day'
    if (st.hand[pid].length >= HAND) return `手牌最多 ${HAND} 张 / ${HAND} cards at most`
    if (st.silver[pid] < BUY) return '银两不够 / Not enough silver'
    st.silver[pid] -= BUY
    st.bought[pid] = true
    const c = drawCard(st, pid, false)
    if (c) note(st, pid, { k: 'buy', card: c.k })
    return null
  }
  if (m.a === 'tip') {
    if (!open || !TIPS[m.kind] || st.tips[pid]?.[m.kind]) return null
    if (st.confined === pid) return '你被禁足了 / You are confined'
    if (m.kind === 'lots' && st.hot === pid) return '你昨天刚得宠，今天不进抽签 / You were favoured yesterday'
    if (st.rank[pid] >= TOP) return '位份太高，不必打点 / Too high to need it'
    const { price } = TIPS[m.kind]
    if (st.silver[pid] < price) return '银两不够 / Not enough silver'
    st.silver[pid] -= price
    st.tips[pid] = { ...st.tips[pid], [m.kind]: true }
    note(st, pid, { k: 'tip', what: m.kind, price })
    return null
  }
  if (st.phase === 'pick') {
    if (m.a === 'seat') {
      if (!st.tasks[m.k]) return null
      if (st.seats[pid] !== m.k && members(st, m.k).length >= slotsFor(st.order.length)) return '这项人满了 / That errand is full'
      st.seats[pid] = m.k
    } else if (m.a === 'confine' && pid === st.empress) {
      if (!st.order.includes(m.p) || m.p === pid) return null
      if (m.p === st.lastConfined) return '不能连续两天禁足同一人 / Not the same one two days running'
      st.seal = { ...st.seal, confine: m.p }
    } else if (m.a === 'money' && pid === st.empress) {
      if (!st.order.includes(m.p) || m.p === pid || !['reward', 'dock'].includes(m.kind)) return null
      st.seal = { ...st.seal, money: { p: m.p, kind: m.kind } }
    } else if (m.a === 'guess' && st.event === 'doctor' && ['joy', 'gut'].includes(m.g)) st.guess[pid] = m.g
    else return null
    if (picksDone(st)) deal(st, ctx)
  } else if (st.phase === 'plan' && m.a === 'act') {
    if (st.acts[pid]) return null
    if (!['work', 'boast'].includes(m.do)) return null
    if (m.do === 'boast' && members(st, st.seats[pid]).length < 2) return '一个人办差没法邀功 / Nobody to take credit from'
    let card = null
    if (m.card) {
      card = checkCard(st, pid, m.card)
      if (typeof card === 'string') return card
      spend(st, pid, card.u)
      note(st, pid, { k: 'card', card: card.k, ...(card.p != null && { p: card.p }), ...(card.errand != null && { errand: st.tasks[card.errand].card }), ...(card.k === 'bet' && { win: card.win }) })
    }
    st.acts[pid] = { do: m.do, card, sign: !!m.sign && !!st.empress && pid !== st.empress && st.confined !== pid }
    if (st.order.every((p) => st.acts[p])) settle(st, ctx)
  }
  return null
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'pick') deal(st, ctx)
  else if (st.phase === 'plan') settle(st, ctx)
  else if (st.phase === 'reveal') { st.lastConfined = st.confined; newRound(st, ctx) }
}

export function pub(st) {
  const over = st.phase === 'over'
  const e = st.event
  const eventData = e === 'doctor' ? (st.phase === 'reveal' || over ? st.eventData : {}) : st.eventData
  return {
    phase: st.phase, round: st.round, order: st.order, advanced: st.advanced,
    rank: st.rank, merit: st.merit, empress: st.empress, power: st.power, reign: st.reign,
    tasks: st.tasks.map((t, k) => ({ ...t, team: members(st, k), need: needFor(members(st, k).length, t.tier) })), slots: slotsFor(st.order.length),
    event: e, eventData, seal: st.seal, confined: st.confined, lastConfined: st.lastConfined, hot: st.hot,
    cards: Object.fromEntries(st.order.map((p) => [p, st.hand[p].length])),
    done: st.phase === 'plan' ? st.order.filter((p) => st.acts[p]).length : 0,
    results: st.results, log: st.log,
    deadline: st.deadline, winner: st.winner, winners: st.winners,
    ...(over && { truth: st.truth }),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = friends(st, pid)
  return {
    merit: st.merit[pid], was: st.was?.[pid] ?? null, silver: st.silver[pid], hand: st.hand[pid], owed: st.owed[pid],
    next: st.rank[pid] < EMPRESS ? needAt(st.rank[pid] + 1, st.round, st.advanced) : null,
    hold: needAt(st.rank[pid], st.round, st.advanced),
    seat: st.seats[pid] ?? null, draw: st.phase === 'plan' ? st.draw[pid] : null, act: st.acts[pid] || null,
    bought: !!st.bought[pid], tips: st.tips[pid] || {}, rank: st.rank[pid], invited: !!st.invited[pid], friends: mine,
    // allies in an advanced game see each other's choice while the day is open
    friendActs: st.advanced && st.phase === 'plan' ? mine.filter((p) => st.acts[p]).map((p) => ({ p, do: st.acts[p].do, card: st.acts[p].card?.k || null })) : [],
    invite: st.invite[pid] || null, sworn: st.sworn[pid],
    guess: st.guess[pid] || null, notes: st.notes[pid],
  }
}

// ---------- computer players ----------
// the card a computer plays today, if any
function botCard(st, pid) {
  const hand = st.hand[pid].filter((c) => !CARDS[c.k].auto)
  if (!hand.length || st.confined === pid) return null
  const allies = friends(st, pid)
  const queen = st.empress && st.empress !== pid ? st.empress : null
  const leader = ranking(st).find((p) => p !== pid && !allies.includes(p))
  const mark = queen || (st.rank[leader] >= st.rank[pid] ? leader : null)
  const tries = []
  hand.forEach((c) => {
    const card = CARDS[c.k]
    const push = (weight, extra = {}) => tries.push({ weight: weight + Math.random() * 0.3, card: { u: c.u, k: c.k, ...extra } })
    if (card.kind === 'scheme') {
      if (c.k === 'trip') {
        const k = st.tasks.findIndex((_, i) => i !== st.seats[pid] && members(st, i).includes(mark))
        if (k >= 0) push(queen ? 2 : 0.9, { errand: k })
      } else if (mark) push(queen ? 1.8 : 0.7, { p: mark })
    } else if (card.kind === 'contest') {
      const good = card.low ? st.draw[pid] <= 1 : st.draw[pid] >= 3
      if (mark && good) push(queen ? 1.9 : 0.8, { p: mark })
    } else if (c.k === 'help') {
      const k = st.tasks.findIndex((_, i) => i !== st.seats[pid] && members(st, i).some((p) => p !== mark))
      if (k >= 0) push(0.5, { errand: k })
    } else if (c.k === 'bet') {
      const k = st.tasks.findIndex((_, i) => i !== st.seats[pid] && members(st, i).length)
      if (k >= 0) push(0.3, { errand: k, win: st.tasks[k].tier !== 'risk' })
    } else if (c.k === 'swap') {
      if (mark && st.draw[pid] === 1) push(0.8, { p: mark })
    } else if (c.k === 'spy') {
      if (mark) push(0.3, { p: mark })
    } else push(c.k === 'pearl' ? 0.75 : c.k === 'dance' ? 0.85 : 0.65) // pearl, dance, dress, pillow
  })
  const legal = tries.sort((a, b) => b.weight - a.weight).filter((t) => typeof checkCard(st, pid, t.card) !== 'string')
  // a full hand is used; otherwise a weak card waits for a better day
  if (!legal.length) return null
  return legal[0].weight > 0.6 || st.hand[pid].length >= HAND - 1 ? legal[0].card : null
}

export function botMove(st, pid) {
  if (st.phase === 'over' || !st.order.includes(pid)) return null
  if (st.invite[pid]) return { a: 'answer', yes: true }
  if (st.phase === 'pick') {
    if (st.empress === pid) {
      const others = ranking(st).filter((p) => p !== pid)
      if (!st.seal?.confine) return { a: 'confine', p: others.find((p) => p !== st.lastConfined) }
      if (!st.seal?.money && Math.random() < 0.5) return { a: 'money', p: others[0], kind: 'dock' }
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
  if (!st.bought[pid] && st.confined !== pid && st.silver[pid] >= BUY * 2 && st.hand[pid].length < HAND - 1) return { a: 'buy' }
  // a low draw is worth topping up; a spare purse goes to the Emperor's attendants
  const tip = st.confined !== pid && st.rank[pid] < TOP && ['push', 'lots'].find((kind) => !(kind in (st.tips[pid] || {})) && st.silver[pid] >= TIPS[kind].price && (kind === 'push' ? st.draw[pid] < 3 : st.hot !== pid))
  if (tip) return { a: 'tip', kind: tip }
  if (noble(st, pid) && !st.invited[pid] && Math.random() < 0.1 && (st.advanced ? friends(st, pid).length < 2 : !st.sworn[pid] && st.bond[pid] == null)) {
    const lower = st.order.filter((p) => p !== pid && p !== st.empress && st.rank[p] <= st.rank[pid] && st.bond[p] == null && !st.invite[p])
    if (lower.length) return { a: 'invite', p: any(lower) }
  }
  const team = members(st, st.seats[pid])
  const careful = st.empress === pid || st.rank[pid] === TOP
  const how = team.length > 1 && !careful && Math.random() < 0.25 ? 'boast' : 'work'
  const sign = !!st.empress && st.empress !== pid && !friends(st, pid).includes(st.empress) && Math.random() < 0.6
  return { a: 'act', do: how, card: botCard(st, pid), sign }
}
