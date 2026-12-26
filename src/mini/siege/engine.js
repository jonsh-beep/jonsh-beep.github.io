// 灯城攻防 / Lane Siege: one team builds towers, the other sends troops down the lanes at the lantern core.
import { arm, tell, rand, pickOne } from '../six'
import { note, forTV, forMe } from '../money.js'
import { TOWERS, UNITS, NUDGES, MODES, LEVEL, SLOT_AT, SELL, laneCount, laneName, onLane } from './cards'

export const defaults = { rounds: 6 }
export const TICK = 200
export const SECS = { pick: 30, prep: 30, next: 22, clash: 35, pay: 6 }
// each side's pay per round is counted per lane and shared inside the team, so odd teams and big tables stay even
export const PAY = { core: 30, def: 38, defStart: 60, defUp: 5, atk: 31, atkUp: 6, spread: 0.68, lane: 8, catchUp: 8, perDamage: 2, zap: 8 }
const DT = TICK / 1000
const SIDES = ['def', 'atk']

export const teamOf = (st, side) => st.order.filter((p) => st.side[p] === side)
export const sideCap = (st) => Math.ceil(st.order.length / 2)
export const roomOn = (st, side, pid) => st.side[pid] === side || teamOf(st, side).length < sideCap(st)
export const towerAt = (st, lane, slot) => st.towers.find((t) => t.lane === lane && t.slot === slot)
// selling gives everyone back their own share of what they put in; this is the builder's
export const sellValue = (t) => Math.round((t.paid[t.by] || 0) * SELL)
export const upCost = (t) => (t.lvl < 3 ? TOWERS[t.kind].cost : 0)
const wallMax = (t) => TOWERS.wall.hp * LEVEL[t.lvl].hp

export function create(ids, settings, ctx) {
  if (ids.length < 2 || ids.length > 10) return { error: '灯城攻防需要 2-10 人 / Needs 2-10 players' }
  const lanes = laneCount(ids.length), each = (f) => Object.fromEntries(ids.map((p) => [p, f()]))
  const rounds = [4, 6, 8].includes(Number(settings?.rounds)) ? Number(settings.rounds) : 6
  const st = {
    order: ids.slice(), phase: 'pick', lanes, rounds, round: 0, core: PAY.core * lanes, coreMax: PAY.core * lanes,
    side: each(() => null), ready: each(() => false), coins: each(() => 0), charge: each(() => 0),
    towers: [], queue: [], units: [], shots: [], pops: [], nextId: 1, t: 0, winner: null,
    stats: each(() => ({ kills: 0, dmg: 0, built: 0, sent: 0 })), earn: each(() => ({ bounty: 0, hit: 0, zap: 0 })), last: null, events: [], seq: 0, book: [],
  }
  tell(st, '灯城告急！请在手机上选择守城还是攻城。', 'The lantern city calls. Pick defence or attack on your phone.', { voice: true })
  arm(st, ctx, SECS.pick * 1000)
  return st
}

function fillSides(st) {
  for (const p of st.order) if (!st.side[p]) st.side[p] = teamOf(st, 'def').length <= teamOf(st, 'atk').length ? 'def' : 'atk'
}

// how far the attack is ahead of an even game, in core points
const lead = (st) => Math.round(st.coreMax * (1 - (st.round - 1) / st.rounds)) - st.core

function startRound(st, ctx) {
  st.round++
  st.phase = 'prep'
  st.queue = []; st.units = []; st.shots = []; st.pops = []; st.t = 0
  const gap = lead(st), margin = st.coreMax * 0.2
  const trailing = st.round > 1 && gap > margin ? 'def' : st.round > 1 && gap < -margin ? 'atk' : null
  for (const side of SIDES) {
    const team = teamOf(st, side), r = st.round - 1
    // the attack picks where to strike, so its pay grows more slowly than the number of lanes the defence has to cover
    const budget = side === 'def' ? st.lanes * (PAY.def + PAY.defUp * r + (r ? 0 : PAY.defStart)) : 3 * (st.lanes / 3) ** PAY.spread * (PAY.atk + PAY.atkUp * r)
    for (const p of team) {
      const pay = Math.round(budget / team.length), extra = trailing === side ? Math.round((PAY.catchUp * st.lanes) / team.length) : 0
      st.coins[p] += pay + extra
      note(st, st.round, p, pay, ['回合收入', 'Round income'])
      note(st, st.round, p, extra, ['落后补贴', 'Catch-up'])
    }
  }
  st.order.forEach((p) => { st.ready[p] = false; st.charge[p] = st.side[p] === 'atk' ? 1 : 0; st.earn[p] = { bounty: 0, hit: 0, zap: 0 } })
  st.towers.forEach((t) => { t.off = 0; t.cd = 0; if (t.kind === 'wall') t.hp = wallMax(t) })
  tell(st, `第 ${st.round} 回合：布阵！`, `Round ${st.round}: get ready!`, { voice: true })
  arm(st, ctx, (st.round === 1 ? SECS.prep : SECS.next) * 1000)
}

function startClash(st, ctx) {
  st.phase = 'clash'
  st.t = 0
  // each lane sends its queue one behind another
  const gone = Array(st.lanes).fill(0)
  st.units = st.queue.map((q) => {
    const d = UNITS[q.kind]
    return { id: st.nextId++, kind: q.kind, lane: q.lane, by: q.pid, x: 0, hp: d.hp, max: d.hp, wait: 0.9 * gone[q.lane]++, slow: 0, rush: 0, shield: 0, zapped: [] }
  })
  st.queue = []
  st.deadline = Date.now() + SECS.clash * 1000
  tell(st, st.units.length ? '开战！' : '攻方按兵不动。', st.units.length ? 'Clash!' : 'The attack holds back.', { voice: true })
  ctx?.timer('t', TICK)
}

function popAt(st, lane, x, text, bad = false) {
  st.pops.push({ id: st.nextId++, lane, x, text, bad, ttl: 0.9 })
  if (st.pops.length > 24) st.pops.shift()
}

function hit(st, tower, u, raw, splash) {
  if (u.hp <= 0) return
  const d = UNITS[u.kind]
  let dmg = d.pack ? (splash ? raw * 2.2 : Math.min(raw, d.pack)) : Math.max(1, raw - d.armor)
  const soak = Math.min(u.shield, dmg)
  u.shield -= soak; dmg -= soak
  u.hp -= dmg
  if (u.hp > 0 || !tower) return
  st.coins[tower.by] += d.bounty
  st.earn[tower.by].bounty += d.bounty
  st.stats[tower.by].kills++
  popAt(st, u.lane, u.x, `+${d.bounty}`)
}

function moveUnit(st, u) {
  const d = UNITS[u.kind]
  if (u.slow > 0) u.slow -= DT
  if (u.rush > 0) u.rush -= DT
  let nx = u.x + d.speed * (u.slow > 0 ? 0.55 : 1) * (u.rush > 0 ? 1.7 : 1) * DT
  // a standing barricade stops troops just short of its slot until they break it
  const wall = st.towers.filter((t) => t.kind === 'wall' && t.lane === u.lane && t.hp > 0 && t.off <= 0)
    .find((t) => { const at = SLOT_AT[t.slot] - 0.035; return u.x <= at + 1e-9 && nx >= at })
  if (wall) { nx = SLOT_AT[wall.slot] - 0.035; wall.hp -= d.bite * DT; if (wall.hp <= 0) popAt(st, u.lane, SLOT_AT[wall.slot], '💥') }
  u.x = nx
  if (d.zaps) {
    for (const t of st.towers) {
      if (t.lane !== u.lane || u.zapped.includes(t.id) || Math.abs(SLOT_AT[t.slot] - u.x) > 0.09) continue
      u.zapped.push(t.id)
      t.off = d.zaps
      st.coins[u.by] += PAY.zap
      st.earn[u.by].zap += PAY.zap
      popAt(st, u.lane, SLOT_AT[t.slot], '⚡', true)
    }
  }
  if (u.x >= 1) {
    const dmg = d.pack ? Math.max(1, Math.ceil((d.core * u.hp) / u.max)) : d.core
    const done = Math.min(st.core, dmg)
    st.core -= done
    st.coins[u.by] += done * PAY.perDamage
    st.earn[u.by].hit += done * PAY.perDamage
    st.stats[u.by].dmg += done
    popAt(st, u.lane, 0.99, `-${done}`, true)
    u.hp = 0
  }
}

function fire(st, t) {
  const d = TOWERS[t.kind]
  if (t.kind === 'wall' || t.off > 0 || t.cd > 0) return
  const at = SLOT_AT[t.slot]
  const near = st.units.filter((u) => u.hp > 0 && u.wait <= 0 && u.lane === t.lane && Math.abs(u.x - at) <= d.range)
  if (!near.length) return
  const by = t.mode === 'strong' ? (a, b) => b.hp - a.hp : t.mode === 'close' ? (a, b) => Math.abs(a.x - at) - Math.abs(b.x - at) : (a, b) => b.x - a.x
  const target = near.sort(by)[0], dmg = d.dmg * LEVEL[t.lvl].dmg
  t.cd = d.every
  st.shots.push({ lane: t.lane, slot: t.slot, x: target.x, kind: t.kind })
  if (d.splash) st.units.filter((u) => u.lane === t.lane && u.wait <= 0 && Math.abs(u.x - target.x) <= d.splash).forEach((u) => hit(st, t, u, dmg, true))
  else hit(st, t, target, dmg, false)
  if (d.slows) st.units.filter((u) => u.lane === t.lane && u.wait <= 0 && Math.abs(u.x - target.x) <= 0.07).forEach((u) => { u.slow = d.slows })
}

export function tick(st, ctx) {
  st.t += DT
  st.shots = []
  st.pops = st.pops.filter((p) => (p.ttl -= DT) > 0)
  for (const t of st.towers) { t.off = Math.max(0, t.off - DT); t.cd = Math.max(0, t.cd - DT) }
  for (const u of st.units) { if (u.wait > 0) u.wait -= DT; else if (u.hp > 0) moveUnit(st, u) }
  for (const t of st.towers) fire(st, t)
  st.units = st.units.filter((u) => u.hp > 0)
  if (st.core <= 0) return finish(st, ctx, 'atk')
  if (!st.units.length || st.t >= SECS.clash - 1e-6) return payout(st, ctx)
  ctx?.timer('t', TICK)
}

function payout(st, ctx) {
  st.phase = 'pay'
  st.units = []; st.shots = []; st.pops = []
  let leaked = 0, kills = 0
  for (const p of st.order) {
    const e = st.earn[p]
    note(st, st.round, p, e.bounty, ['击杀赏金', 'Bounties'])
    note(st, st.round, p, e.hit, ['攻到灯心', 'Core damage'])
    note(st, st.round, p, e.zap, ['让塔停火', 'Towers silenced'])
    leaked += e.hit / PAY.perDamage
    kills += e.bounty
  }
  st.last = { leaked, bounty: kills }
  tell(st, leaked ? `本回合灯心受损 ${leaked}。` : '本回合灯心毫发无伤！', leaked ? `The core lost ${leaked} this round.` : 'The core is untouched this round!', { voice: true })
  arm(st, ctx, SECS.pay * 1000)
}

function finish(st, ctx, winner) {
  // a core that falls mid-clash never reaches the payout, so that round is written down here
  if (st.phase === 'clash') for (const p of st.order) note(st, st.round, p, st.earn[p].hit + st.earn[p].bounty + st.earn[p].zap, ['最后一战', 'Last clash'])
  st.phase = 'over'
  st.winner = winner
  st.units = []; st.shots = []
  arm(st, ctx, 0)
  tell(st, winner === 'atk' ? '灯心熄灭，攻方获胜！' : '灯城守住了，守方获胜！', winner === 'atk' ? 'The core goes dark. Attack wins!' : 'The city stands. Defence wins!', { voice: true })
}

function advance(st, ctx) {
  if (st.phase === 'pick') { fillSides(st); return startRound(st, ctx) }
  if (st.phase === 'prep') return startClash(st, ctx)
  if (st.phase === 'pay') return st.round >= st.rounds ? finish(st, ctx, 'def') : startRound(st, ctx)
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'over') return
  if (st.phase !== 'clash') return advance(st, ctx)
  tick(st, ctx)
  return st.phase === 'clash' ? 'frame' : undefined // a picture-only change: each phone hears only when its own view moves
}
// after the TV page reloads, the clock starts again where the phase was
export function resume(st, ctx) {
  if (st.phase === 'over') return
  if (st.phase === 'clash') { ctx?.timer('t', TICK); return }
  arm(st, ctx, { pick: SECS.pick, prep: SECS.next, pay: SECS.pay }[st.phase] * 1000)
}

const allReady = (st) => st.order.every((p) => st.ready[p])
const laneOk = (st, lane) => Number.isInteger(lane) && lane >= 0 && lane < st.lanes
const slotOk = (slot) => slot === 0 || slot === 1 || slot === 2
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k)

export function handle(st, pid, msg, ctx) {
  const a = msg?.a
  if (a === 'next') {
    if (!ctx?.isHost) return '只有房主可以跳过 / Host only'
    if (st.phase === 'clash') { let guard = 0; while (st.phase === 'clash' && guard++ < 400) tick(st, ctx) } else if (st.phase !== 'over') advance(st, ctx)
    return null
  }
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (st.phase === 'pick') {
    if (a !== 'side' || !SIDES.includes(msg.side)) return '请先选边 / Pick a side first'
    if (!roomOn(st, msg.side, pid)) return '这一边满了 / That side is full'
    st.side[pid] = msg.side
    st.ready[pid] = true
    if (allReady(st)) advance(st, ctx)
    return null
  }
  const side = st.side[pid], lane = msg?.lane, slot = msg?.slot
  if (a === 'mode' && side === 'def' && (st.phase === 'prep' || st.phase === 'clash')) {
    const t = towerAt(st, lane, slot)
    if (!t || !own(MODES, msg.mode)) return '无效操作 / Invalid action'
    t.mode = msg.mode
    return null
  }
  if (a === 'nudge') {
    if (side !== 'atk' || st.phase !== 'clash') return '现在不能用号令 / Not now'
    if (!st.charge[pid]) return '本回合号令已用完 / No command left'
    if (!laneOk(st, lane) || !own(NUDGES, msg.kind)) return '无效操作 / Invalid action'
    const mine = st.units.filter((u) => u.lane === lane)
    if (!mine.length) return '这一路没有兵 / No troops in that lane'
    st.charge[pid]--
    mine.forEach((u) => { if (msg.kind === 'rally') u.rush = NUDGES.rally.secs; else u.shield = NUDGES.shield.hp })
    tell(st, `{a}${onLane(lane, st.lanes)}下令${NUDGES[msg.kind].zh}！`, `{a} calls ${NUDGES[msg.kind].en} on ${laneName(lane, st.lanes)[1]}!`, { a: pid, voice: true })
    return null
  }
  if (st.phase !== 'prep') return '等下一回合 / Wait for the next round'
  if (a === 'ready') {
    st.ready[pid] = true
    if (allReady(st)) advance(st, ctx)
    return null
  }
  if (side === 'atk') {
    if (a === 'queue') {
      if (!laneOk(st, lane) || !own(UNITS, msg.kind)) return '无效操作 / Invalid action'
      const cost = UNITS[msg.kind].cost
      if (st.coins[pid] < cost) return '灯币不够 / Not enough coins'
      if (st.queue.filter((q) => q.lane === lane).length >= PAY.lane) return '这一路排满了 / That lane is full'
      st.coins[pid] -= cost
      st.queue.push({ pid, lane, kind: msg.kind })
      st.stats[pid].sent++
      st.ready[pid] = false
      return null
    }
    if (a === 'undo') {
      const i = st.queue.findLastIndex((q) => q.pid === pid)
      if (i < 0) return '没有可撤销的 / Nothing to undo'
      st.coins[pid] += UNITS[st.queue[i].kind].cost
      st.queue.splice(i, 1)
      st.stats[pid].sent--
      st.ready[pid] = false
      return null
    }
    return '无效操作 / Invalid action'
  }
  if (!laneOk(st, lane) || !slotOk(slot)) return '无效位置 / Invalid spot'
  const t = towerAt(st, lane, slot)
  if (a === 'build') {
    if (t) return '这里已经有塔了 / That slot is taken'
    if (!own(TOWERS, msg.kind)) return '无效操作 / Invalid action'
    const cost = TOWERS[msg.kind].cost
    if (st.coins[pid] < cost) return '灯币不够 / Not enough coins'
    st.coins[pid] -= cost
    const tower = { id: st.nextId++, lane, slot, kind: msg.kind, lvl: 1, by: pid, spent: cost, paid: { [pid]: cost }, mode: 'first', off: 0, cd: 0 }
    if (msg.kind === 'wall') tower.hp = wallMax(tower)
    st.towers.push(tower)
    st.stats[pid].built++
    st.ready[pid] = false
    return null
  }
  if (!t) return '这里没有塔 / Nothing built there'
  if (a === 'up') {
    const cost = upCost(t)
    if (!cost) return '已经满级 / Already level 3'
    if (st.coins[pid] < cost) return '灯币不够 / Not enough coins'
    st.coins[pid] -= cost
    t.spent += cost; t.lvl++
    t.paid[pid] = (t.paid[pid] || 0) + cost
    if (t.kind === 'wall') t.hp = wallMax(t)
    return null
  }
  if (a === 'sell') {
    if (t.by !== pid) return '只能拆自己的塔 / You can only sell your own'
    for (const [who, put] of Object.entries(t.paid)) {
      st.coins[who] += Math.round(put * SELL)
      if (who !== pid) note(st, st.round, who, Math.round(put * SELL), ['队友拆塔退款', 'Tower sold, your share'])
    }
    st.towers = st.towers.filter((o) => o !== t)
    return null
  }
  return '无效操作 / Invalid action'
}

// the lane the biggest queued push is heading down (shown to everyone), or during a clash the lanes about to reach the core
export function warnings(st) {
  if (st.phase === 'prep') {
    const cost = Array(st.lanes).fill(0)
    st.queue.forEach((q) => { cost[q.lane] += UNITS[q.kind].cost })
    const top = Math.max(...cost)
    return top >= 60 ? [cost.indexOf(top)] : []
  }
  return [...new Set(st.units.filter((u) => u.wait <= 0 && u.x > 0.78).map((u) => u.lane))]
}

const towerView = (t) => ({ id: t.id, lane: t.lane, slot: t.slot, kind: t.kind, lvl: t.lvl, by: t.by, mode: t.mode, off: t.off > 0, broken: t.kind === 'wall' && t.hp <= 0, sell: sellValue(t), up: upCost(t) })
const common = (st) => ({
  phase: st.phase, lanes: st.lanes, round: st.round, rounds: st.rounds, core: st.core, coreMax: st.coreMax, side: st.side, ready: st.ready,
  towers: st.towers.map(towerView), warn: warnings(st), deadline: st.deadline, winner: st.winner, stats: st.stats,
})

export function pub(st) {
  return {
    ...common(st), order: st.order, coins: st.coins, queued: st.queue.length, last: st.last,
    units: st.units.filter((u) => u.wait <= 0).map((u) => ({ id: u.id, kind: u.kind, lane: u.lane, x: Math.round(u.x * 1000) / 1000, hp: Math.max(0, u.hp / u.max), slow: u.slow > 0, guard: u.shield > 0, by: u.by })),
    shots: st.shots, pops: st.pops, events: st.events, book: forTV(st),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const side = st.side[pid]
  return {
    ...common(st), mySide: side, coins: st.coins[pid], charge: st.charge[pid], cap: sideCap(st), count: { def: teamOf(st, 'def').length, atk: teamOf(st, 'atk').length },
    // only attackers may see what is queued
    queue: side === 'atk' ? st.queue : [], troops: side === 'atk' && st.phase === 'clash' ? [...new Set(st.units.map((u) => u.lane))] : [], book: forMe(st, pid),
  }
}

export function botMove(st, pid) {
  const side = st.side[pid]
  if (st.phase === 'pick') {
    if (side) return null
    const open = SIDES.filter((s) => roomOn(st, s, pid)).sort((a, b) => teamOf(st, a).length - teamOf(st, b).length || Math.random() - 0.5)
    return { a: 'side', side: open[0] }
  }
  if (st.phase === 'clash') {
    if (side !== 'atk' || !st.charge[pid] || Math.random() > 0.2) return null
    const lanes = [...new Set(st.units.filter((u) => u.by === pid && u.wait <= 0 && u.x > 0.15).map((u) => u.lane))]
    return lanes.length ? { a: 'nudge', lane: pickOne(lanes), kind: pickOne(['rally', 'shield']) } : null
  }
  if (st.phase !== 'prep' || st.ready[pid]) return null
  const coins = st.coins[pid]
  const guard = (l) => st.towers.filter((t) => t.lane === l).reduce((s, t) => s + t.spent, 0)
  if (side === 'atk') {
    const kinds = Object.keys(UNITS).filter((k) => UNITS[k].cost <= coins)
    const lanes = [...Array(st.lanes).keys()].filter((l) => st.queue.filter((q) => q.lane === l).length < PAY.lane)
    if (!kinds.length || !lanes.length) return { a: 'ready' }
    const queued = (l) => st.queue.filter((q) => q.lane === l).reduce((s, q) => s + UNITS[q.kind].cost, 0)
    // gang up on a thin lane: little defence, and friends already heading there
    const lane = Math.random() < 0.15 ? pickOne(lanes) : lanes.map((l) => [guard(l) - queued(l) * 0.6 + rand(50), l]).sort((a, b) => a[0] - b[0])[0][1]
    const rich = kinds.filter((k) => UNITS[k].cost >= 30)
    return { a: 'queue', lane, kind: pickOne(rich.length && Math.random() < 0.6 ? rich : kinds) }
  }
  const empty = []
  const danger = warnings(st)
  for (let l = 0; l < st.lanes; l++) for (let s = 0; s < 3; s++) if (!towerAt(st, l, s)) empty.push([guard(l) + rand(40) - (danger.includes(l) ? 60 : 0), l, s])
  const ups = st.towers.filter((t) => upCost(t) && upCost(t) <= coins)
  const kinds = Object.keys(TOWERS).filter((k) => TOWERS[k].cost <= coins)
  if (ups.length && (!empty.length || Math.random() < 0.3)) {
    const t = ups.sort((a, b) => a.lvl - b.lvl || guard(a.lane) - guard(b.lane))[0]
    return { a: 'up', lane: t.lane, slot: t.slot }
  }
  if (empty.length && kinds.length) {
    const [, lane, slot] = empty.sort((a, b) => a[0] - b[0])[0]
    const shooter = st.towers.some((t) => t.lane === lane && t.kind !== 'wall')
    const wanted = shooter ? pickOne(['pulse', 'pulse', 'mortar', 'mortar', 'frost', 'wall']) : pickOne(['pulse', 'pulse', 'mortar'])
    return { a: 'build', lane, slot, kind: kinds.includes(wanted) ? wanted : kinds.includes('pulse') ? 'pulse' : kinds[0] }
  }
  return { a: 'ready' }
}
