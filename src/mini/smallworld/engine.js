// 灵境争霸: pick a race + power, overrun the realm, let a tired race decline, and end up with the most coins.
import { pickOne, nextIn, arm, tell, hostSkip, isIdx } from '../six'
import { REGIONS, openFor, isEdge } from './map'

export const defaults = { rounds: 8 }
export const ROUND_CHOICES = [8, 9, 10]
export const DIE = [0, 0, 0, 1, 2, 3]
export const START_COINS = 5
export const ROW_SIZE = 5
export const TERRAINS = { plain: ['平原', 'Plain'], forest: ['森林', 'Forest'], hill: ['丘陵', 'Hills'], mountain: ['高山', 'Mountain'], marsh: ['沼泽', 'Marsh'] }

// n = tokens this half of the combo brings
export const RACES = {
  dwarf: { zh: '石矮人', en: 'Dwarves', n: 4, ez: '丘陵和高山每块 +1 金（衰落后仍有效）', ee: '+1 coin per hill or mountain, even in decline' },
  elf: { zh: '林精灵', en: 'Elves', n: 5, ez: '被攻占时不损失兵', ee: 'Lose no token when conquered' },
  orc: { zh: '蛮兽人', en: 'Orcs', n: 5, ez: '本回合每攻下 1 块有守军的地 +1 金', ee: '+1 coin per defended territory taken this turn' },
  halfling: { zh: '半身人', en: 'Halflings', n: 6, ez: '最先占的 2 块地挖洞，无法被进攻', ee: 'First 2 territories get burrows: cannot be attacked' },
  human: { zh: '耕田人', en: 'Farmers', n: 5, ez: '平原每块 +1 金', ee: '+1 coin per plain' },
  giant: { zh: '山巨人', en: 'Giants', n: 5, ez: '进攻与己方高山相邻的地，费用 -1', ee: 'Attacks next to your mountain cost 1 less' },
  ratfolk: { zh: '鼠人', en: 'Ratfolk', n: 8, ez: '没有异能，就是兵多', ee: 'No trick, just lots of them' },
  troll: { zh: '石怪', en: 'Trolls', n: 4, ez: '进攻石怪的地费用 +1（衰落后仍有效）', ee: 'Their land costs 1 more to attack, even in decline' },
}
export const POWERS = {
  flying: { zh: '飞翔', en: 'Flying', n: 4, ez: '可进攻任意地区，无需相邻', ee: 'Attack any territory, no adjacency needed' },
  berserk: { zh: '狂战', en: 'Berserk', n: 3, ez: '每次进攻前掷骰，点数直接减费用', ee: 'A die rolled before each attack lowers its cost' },
  wealthy: { zh: '富裕', en: 'Wealthy', n: 4, ez: '第一回合结束额外得 7 金', ee: '+7 coins once, after your first turn' },
  commando: { zh: '奇袭', en: 'Commando', n: 3, ez: '所有进攻费用 -1', ee: 'Every attack costs 1 less' },
  mounted: { zh: '骑乘', en: 'Mounted', n: 4, ez: '进攻平原和丘陵费用 -1', ee: 'Plains and hills cost 1 less' },
  merchant: { zh: '行商', en: 'Merchant', n: 2, ez: '每块现役领地额外 +1 金', ee: '+1 extra coin per active territory' },
  forest: { zh: '护林', en: 'Woodland', n: 4, ez: '森林每块 +1 金', ee: '+1 coin per forest' },
  swamp: { zh: '沼居', en: 'Swamp', n: 4, ez: '沼泽每块 +1 金', ee: '+1 coin per marsh' },
}

const T = { pick: 45000, conquer: 60000, deploy: 30000 }
const bare = () => ({ owner: null, n: 0, declined: false, burrow: false })

export const regionsOf = (st, pid, declined = false) => st.land.map((l, i) => (l.owner === pid && l.declined === declined ? i : -1)).filter((i) => i >= 0)
export const raceOf = (st, l) => (l.owner ? (l.declined ? st.p[l.owner].declined?.race : st.p[l.owner].active?.race) : null)
const terrain = (i) => REGIONS[i].terrain

function newCombo(st) {
  const draw = (all, key, held) => {
    const pool = Object.keys(all).filter((k) => !st.row.some((c) => c[key] === k))
    const fresh = pool.filter((k) => !held.includes(k))
    return pickOne(fresh.length ? fresh : pool)
  }
  const seats = Object.values(st.p)
  return {
    race: draw(RACES, 'race', seats.flatMap((s) => [s.active?.race, s.declined?.race])),
    power: draw(POWERS, 'power', seats.map((s) => s.active?.power)),
    coins: 0,
  }
}

export function create(ids, { rounds = defaults.rounds } = {}, ctx) {
  if (ids.length < 2 || ids.length > 5) return { error: '灵境争霸需要 2-5 人 / Needs 2-5 players' }
  const st = {
    order: ids.slice(), rounds: ROUND_CHOICES.includes(rounds) ? rounds : defaults.rounds, turns: 0, turn: ids[0], phase: 'pick',
    open: openFor(ids.length), land: REGIONS.map(bare), row: [],
    p: Object.fromEntries(ids.map((id) => [id, { coins: START_COINS, hand: 0, active: null, declined: null, gain: 0 }])),
    die: 0, roll: null, last: null, taken: 0, acted: 0, seq: 0, events: [],
  }
  while (st.row.length < ROW_SIZE) st.row.push(newCombo(st))
  tell(st, `灵境开战！${st.rounds}轮后金币最多者获胜。`, `The realms are at war! Most coins after ${st.rounds} rounds wins.`, { voice: true })
  startTurn(st, ctx)
  return st
}

const rollBerserk = (st) => { st.die = st.p[st.turn].active?.power === 'berserk' ? pickOne(DIE) : 0 }

function startTurn(st, ctx) {
  const me = st.p[st.turn]
  Object.assign(st, { taken: 0, acted: 0, roll: null })
  if (me.active) {
    const own = regionsOf(st, st.turn)
    for (const i of own) { me.hand += st.land[i].n - 1; st.land[i].n = 1 } // troops muster, one stays home
    if (!own.length && !me.hand) me.active = null
  }
  st.phase = me.active ? 'conquer' : 'pick'
  rollBerserk(st)
  arm(st, ctx, T[st.phase])
}

export function cost(st, pid, r) {
  const me = st.p[pid].active, l = st.land[r], land = terrain(r)
  let c = 2 + l.n + (land === 'mountain' ? 1 : 0)
  if (raceOf(st, l) === 'troll') c++
  if (me?.power === 'commando') c--
  if (me?.power === 'mounted' && (land === 'plain' || land === 'hill')) c--
  if (me?.race === 'giant' && REGIONS[r].adj.some((a) => st.land[a].owner === pid && !st.land[a].declined && terrain(a) === 'mountain')) c--
  if (me?.power === 'berserk') c -= st.die
  return Math.max(1, c)
}

export function canReach(st, pid, r) {
  const l = st.land[r], me = st.p[pid].active
  if (!me || !st.open[r] || (l.owner === pid && !l.declined) || l.burrow) return false
  if (me.power === 'flying') return true
  const own = regionsOf(st, pid)
  return own.length ? REGIONS[r].adj.some((a) => own.includes(a)) : isEdge(r, st.open)
}

// what the player may attack right now; die = a last-chance roll is needed to make up the difference
export function targets(st, pid) {
  const me = st.p[pid], out = []
  if (!me.active || !me.hand) return out
  for (let r = 0; r < st.land.length; r++) {
    if (!canReach(st, pid, r)) continue
    const c = cost(st, pid, r), short = c - me.hand
    if (short <= 0) out.push({ r, cost: c, die: false })
    else if (short <= 3 && me.active.power !== 'berserk') out.push({ r, cost: c, die: true })
  }
  return out
}

// spread spare tokens over your own land, thinnest front line first
function spread(st, pid) {
  const me = st.p[pid], own = regionsOf(st, pid)
  if (!me.active || !own.length) return
  const weight = (i) => st.land[i].n - (REGIONS[i].adj.some((a) => st.open[a] && st.land[a].owner !== pid) ? 0.5 : 0)
  for (; me.hand > 0; me.hand--) st.land[own.reduce((a, b) => (weight(b) < weight(a) ? b : a))].n++
}

export function income(st, pid) {
  const me = st.p[pid], own = regionsOf(st, pid), old = regionsOf(st, pid, true)
  const count = (list, ...kinds) => list.filter((i) => kinds.includes(terrain(i))).length
  let gain = own.length + old.length
  if (me.declined?.race === 'dwarf') gain += count(old, 'hill', 'mountain')
  const a = me.active
  if (!a) return gain
  if (a.race === 'dwarf') gain += count(own, 'hill', 'mountain')
  if (a.race === 'human') gain += count(own, 'plain')
  if (a.race === 'orc') gain += st.taken
  if (a.power === 'forest') gain += count(own, 'forest')
  if (a.power === 'swamp') gain += count(own, 'marsh')
  if (a.power === 'merchant') gain += own.length
  if (a.power === 'wealthy' && !a.paid) gain += 7
  return gain
}

function finish(st, ctx) {
  st.phase = 'over'
  const held = (id) => st.land.filter((l) => l.owner === id).length
  st.winner = st.order.slice().sort((a, b) => st.p[b].coins - st.p[a].coins || held(b) - held(a))[0]
  arm(st, ctx, 0)
  tell(st, '{a}称霸灵境！', '{a} rules the spirit realms!', { a: st.winner, voice: true })
}

function endTurn(st, ctx) {
  const pid = st.turn, me = st.p[pid]
  for (const id of st.order) spread(st, id) // includes beaten defenders regrouping
  me.gain = income(st, pid)
  me.coins += me.gain
  if (me.active) me.active.paid = true
  tell(st, `{a}本回合进账${me.gain}金币。`, `{a} earns ${me.gain} coins.`, { a: pid })
  st.turns++
  if (st.turns >= st.rounds * st.order.length) return finish(st, ctx)
  st.turn = nextIn(st.order, pid)
  startTurn(st, ctx)
}

function toDeploy(st, ctx) {
  if (!st.p[st.turn].hand || !regionsOf(st, st.turn).length) return endTurn(st, ctx)
  st.phase = 'deploy'
  arm(st, ctx, T.deploy)
}

function pickCombo(st, pid, i, ctx) {
  const me = st.p[pid]
  for (let j = 0; j < i; j++) { st.row[j].coins++; me.coins-- }
  const [c] = st.row.splice(i, 1)
  me.coins += c.coins
  me.active = { race: c.race, power: c.power, burrows: 0, paid: false }
  me.hand = RACES[c.race].n + POWERS[c.power].n
  st.row.push(newCombo(st))
  st.phase = 'conquer'
  rollBerserk(st)
  arm(st, ctx, T.conquer)
  tell(st, `{a}召来了${POWERS[c.power].zh}${RACES[c.race].zh}！`, `{a} summons the ${POWERS[c.power].en} ${RACES[c.race].en}!`, { a: pid, voice: true })
}

function attack(st, pid, target, ctx) {
  const me = st.p[pid], { r } = target
  let spend = target.cost
  st.roll = null
  st.acted++
  if (target.die) {
    const v = pickOne(DIE), ok = me.hand + v >= target.cost
    st.roll = { pid, v, ok, r }
    if (!ok) {
      tell(st, `{a}掷出${v}，进攻失败。`, `{a} rolls ${v}: the attack fails.`, { a: pid })
      return toDeploy(st, ctx)
    }
    spend = me.hand
  }
  const l = st.land[r], foe = l.owner
  if (foe) {
    if (!l.declined) st.p[foe].hand += Math.max(0, l.n - (raceOf(st, l) === 'elf' ? 0 : 1))
    st.taken++
  }
  const burrow = me.active.race === 'halfling' && me.active.burrows < 2
  if (burrow) me.active.burrows++
  st.land[r] = { owner: pid, n: spend, declined: false, burrow }
  me.hand -= spend
  st.last = r
  if (foe && !regionsOf(st, foe, true).length) st.p[foe].declined = null
  const [zh, en] = TERRAINS[terrain(r)]
  if (foe && foe !== pid) tell(st, `{a}从{b}手中夺下一处${zh}！`, `{a} seizes a ${en.toLowerCase()} from {b}!`, { a: pid, b: foe, voice: true })
  else tell(st, `{a}占领了一处${zh}。`, `{a} takes a ${en.toLowerCase()}.`, { a: pid })
  rollBerserk(st)
  if (target.die) return toDeploy(st, ctx)
  if (!me.hand) return endTurn(st, ctx)
  arm(st, ctx, T.conquer)
}

function decline(st, pid, ctx) {
  const me = st.p[pid], race = me.active.race
  for (const i of regionsOf(st, pid, true)) st.land[i] = bare() // only one declined race at a time
  const own = regionsOf(st, pid)
  for (const i of own) st.land[i] = { owner: pid, n: 1, declined: true, burrow: false }
  me.declined = own.length ? { race } : null
  me.active = null
  me.hand = 0
  st.die = 0
  tell(st, `{a}的${RACES[race].zh}进入衰落。`, `{a}'s ${RACES[race].en} go into decline.`, { a: pid, voice: true })
  endTurn(st, ctx)
}

export const canDecline = (st, pid) => st.phase === 'conquer' && st.turn === pid && !st.acted && !!st.p[pid].active?.paid

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (st.phase === 'over' || st.turn !== pid) return '还没轮到你 / Not your turn'
  const me = st.p[pid]
  if (st.phase === 'pick') {
    if (msg?.a !== 'pick' || !isIdx(msg.i, st.row)) return '请先选一个组合 / Pick a combo first'
    if (msg.i > me.coins) return '金币不够跳过 / Not enough coins to skip that far'
    pickCombo(st, pid, msg.i, ctx)
    return null
  }
  if (st.phase === 'conquer') {
    if (msg?.a === 'done') { toDeploy(st, ctx); return null }
    if (msg?.a === 'decline') {
      if (!canDecline(st, pid)) return '现在不能衰落 / You cannot decline now'
      decline(st, pid, ctx)
      return null
    }
    const target = msg?.a === 'attack' && targets(st, pid).find((x) => x.r === msg.r)
    if (!target) return '无法进攻那里 / Cannot attack that'
    attack(st, pid, target, ctx)
    return null
  }
  if (msg?.a === 'end') { endTurn(st, ctx); return null }
  if (msg?.a === 'place' && regionsOf(st, pid).includes(msg.r) && me.hand > 0) {
    st.land[msg.r].n++
    me.hand--
    if (!me.hand) endTurn(st, ctx)
    else arm(st, ctx, T.deploy)
    return null
  }
  return '无效操作 / Invalid action'
}

// timeout or host skip: play the rest of this turn for them (never declining on their behalf)
export function onTimer(st, _name, ctx) {
  if (st.phase === 'over') return
  const pid = st.turn, turns = st.turns
  for (let i = 0; i < 80 && st.phase !== 'over' && st.turns === turns; i++) {
    if (handle(st, pid, botMove(st, pid, { auto: true }), { ...ctx, isHost: false })) break
  }
  if (st.phase !== 'over' && st.turns === turns) endTurn(st, ctx)
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, turn: st.turn, rounds: st.rounds, round: Math.min(st.rounds, Math.floor(st.turns / st.order.length) + 1),
    open: st.open, land: st.land, p: st.p, row: st.row, die: st.die, roll: st.roll, last: st.last, winner: st.winner ?? null,
    scores: Object.fromEntries(st.order.map((id) => [id, st.p[id].coins])), events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.phase !== 'over' && st.turn === pid
  return {
    mine,
    targets: mine && st.phase === 'conquer' ? targets(st, pid) : [],
    places: mine && st.phase === 'deploy' ? regionsOf(st, pid) : [],
    canDecline: canDecline(st, pid),
  }
}

export function botMove(st, pid, { auto = false } = {}) {
  if (st.phase === 'over' || st.turn !== pid) return null
  const me = st.p[pid]
  if (st.phase === 'pick') {
    const score = (c, i) => RACES[c.race].n + POWERS[c.power].n + c.coins * 1.2 - i * 1.4 + Math.random() * 4
    const best = st.row.map((c, i) => [i, score(c, i)]).filter(([i]) => i <= me.coins).sort((a, b) => b[1] - a[1])[0]
    return { a: 'pick', i: best[0] }
  }
  if (st.phase === 'deploy') return { a: 'end' }
  const roundsLeft = st.rounds - Math.floor(st.turns / st.order.length) - 1
  // a spent race: too few spare troops to grow
  if (!auto && canDecline(st, pid) && me.hand <= 2 && roundsLeft >= 1) return { a: 'decline' }
  const list = targets(st, pid)
  if (!list.length) return { a: 'done' }
  const value = ({ r, cost: c, die }) => (st.land[r].owner && st.land[r].owner !== pid ? 1.5 : 0) - c - (die ? 6 + (c - me.hand) : 0) + Math.random() * 1.5
  return { a: 'attack', r: list.map((x) => [x.r, value(x)]).sort((a, b) => b[1] - a[1])[0][0] }
}
