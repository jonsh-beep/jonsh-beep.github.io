// 灯城攻防 / Lane Siege: red against blue. Everyone builds on their own half of the lanes and sends troops at the other side.
import { arm, tell, rand, pickOne } from '../six'
import { note, forMe } from '../money.js'
import { TEAMS, TEAM, BUILDINGS, UNITS, NUDGES, MODES, MAX_LVL, BUILD_LVL, TROOP_LVL, SELL, RAZE_PAY, enemyOf, slotX, troopUpCost, laneCount, laneName, onLane } from './cards'

export const defaults = { rounds: 8, prep: 90 }
export const TICK = 200
export const SECS = { pick: 40, clash: 45 }
export const ROUND_CHOICES = [6, 8, 12]
export const PREP_CHOICES = [60, 90, 150]
export const OVERTIME = 3
// each team's pay per round is counted per lane and shared inside the team, so odd teams and big tables stay even
export const PAY = { core: 40, base: 40, up: 6, start: 55, catchUp: 8, perDamage: 2, queue: 10 }
const DT = TICK / 1000
const REACH = 0.035

export const teamOf = (st, team) => st.order.filter((p) => st.team[p] === team)
export const teamCap = (st) => Math.ceil(st.order.length / 2)
export const roomOn = (st, team, pid) => st.team[pid] === team || teamOf(st, team).length < teamCap(st)
export const buildingAt = (st, team, lane, slot) => st.builds.find((b) => b.team === team && b.lane === lane && b.slot === slot)
export const upCost = (b) => (b.lvl < MAX_LVL ? BUILDINGS[b.kind].cost : 0)
// selling gives everyone back their own share of what they put in; this is the builder's
export const sellValue = (b) => Math.round((b.paid[b.by] || 0) * SELL)
const maxHp = (b) => Math.round(BUILDINGS[b.kind].hp * BUILD_LVL[b.lvl].hp)
const isBot = (p) => p.startsWith('bot-')

export function create(ids, settings, ctx) {
  if (ids.length < 2 || ids.length > 10) return { error: '灯城攻防需要 2-10 人 / Needs 2-10 players' }
  const lanes = laneCount(ids.length), each = (f) => Object.fromEntries(ids.map((p) => [p, f()]))
  const rounds = ROUND_CHOICES.includes(Number(settings?.rounds)) ? Number(settings.rounds) : defaults.rounds
  const prep = PREP_CHOICES.includes(Number(settings?.prep)) ? Number(settings.prep) : defaults.prep
  const st = {
    order: ids.slice(), phase: 'pick', lanes, rounds, prep, round: 0, coreMax: PAY.core * lanes, core: { red: PAY.core * lanes, blue: PAY.core * lanes },
    team: each(() => null), ready: each(() => false), coins: each(() => 0), charge: each(() => 0), troops: each(() => ({ runner: 1, bruiser: 1, swarm: 1, sapper: 1 })),
    builds: [], queue: [], units: [], shots: [], pops: [], nextId: 1, t: 0, winner: null,
    stats: each(() => ({ kills: 0, dmg: 0, razed: 0, sent: 0 })), earn: each(() => ({ kill: 0, raze: 0, hit: 0 })), last: null, events: [], seq: 0, book: [],
  }
  tell(st, '两盏灯，两支队。请在手机上选红队或蓝队。', 'Two lanterns, two teams. Pick red or blue on your phone.', { voice: true })
  arm(st, ctx, SECS.pick * 1000)
  return st
}

function fillTeams(st) {
  for (const p of st.order) if (!st.team[p]) st.team[p] = teamOf(st, 'red').length <= teamOf(st, 'blue').length ? 'red' : 'blue'
}

function startPrep(st, ctx) {
  st.round++
  st.phase = 'prep'
  st.units = []; st.shots = []; st.pops = []; st.queue = []; st.t = 0
  const r = st.round - 1
  for (const team of TEAMS) {
    const members = teamOf(st, team), budget = st.lanes * (PAY.base + PAY.up * r + (r ? 0 : PAY.start))
    const behind = st.core[enemyOf(team)] - st.core[team] > st.coreMax * 0.2
    for (const p of members) {
      const pay = Math.round(budget / members.length), extra = behind ? Math.round((PAY.catchUp * st.lanes) / members.length) : 0
      const mint = st.builds.filter((b) => b.by === p && b.kind === 'mint').reduce((a, b) => a + BUILDINGS.mint.coins * b.lvl, 0)
      st.coins[p] += pay + extra + mint
      note(st, st.round, p, pay, ['回合收入', 'Round income'])
      note(st, st.round, p, mint, ['聚宝箱', 'Treasury'])
      note(st, st.round, p, extra, ['落后补贴', 'Catch-up'])
    }
  }
  st.order.forEach((p) => { st.ready[p] = false; st.charge[p] = 1; st.earn[p] = { kill: 0, raze: 0, hit: 0 } })
  // whatever survived the last clash is repaired
  st.builds.forEach((b) => { b.off = 0; b.cd = 0; b.hp = maxHp(b) })
  tell(st, `第 ${st.round} 回合：布阵！`, `Round ${st.round}: get ready!`, { voice: true })
  arm(st, ctx, st.prep * 1000)
}

function spawn(st, team, lane, kind, by, gone) {
  const d = UNITS[kind], mult = TROOP_LVL[st.troops[by][kind]], hp = Math.round(d.hp * mult)
  st.units.push({ id: st.nextId++, team, kind, lane, by, x: team === 'red' ? 0 : 1, hp, max: hp, lvl: st.troops[by][kind], wait: 0.8 * gone[team][lane]++, slow: 0, rush: 0, shield: 0, zapped: [] })
}

function startClash(st, ctx) {
  st.phase = 'clash'
  st.t = 0
  st.units = []
  const gone = { red: Array(st.lanes).fill(0), blue: Array(st.lanes).fill(0) }
  // camps march first, then whatever was queued, one behind another
  for (const b of st.builds) {
    const d = BUILDINGS[b.kind]
    if (d.unit) for (let i = 0; i < b.lvl; i++) spawn(st, b.team, b.lane, d.unit, b.by, gone)
  }
  for (const q of st.queue) spawn(st, q.team, q.lane, q.kind, q.pid, gone)
  st.queue = []
  st.deadline = Date.now() + SECS.clash * 1000
  tell(st, st.units.length ? '开战！' : '双方按兵不动。', st.units.length ? 'Clash!' : 'Both sides hold back.', { voice: true })
  ctx?.timer('t', TICK)
}

function popAt(st, lane, x, text, team) {
  st.pops.push({ id: st.nextId++, lane, x, text, team, ttl: 0.9 })
  if (st.pops.length > 30) st.pops.shift()
}
function earn(st, pid, coins, key) {
  st.coins[pid] += coins
  st.earn[pid][key] += coins
}

const auraOn = (st, team, lane, kind) => st.builds.filter((b) => b.team === team && b.lane === lane && b.kind === kind).reduce((a, b) => a + BUILDINGS[kind].power * b.lvl, 0)

// damage is collected for the whole tick and dealt together, so neither side gets to strike first
function damage(st, u, raw, by, hits, { splash = false, blade = false } = {}) {
  const d = UNITS[u.kind]
  let dmg = raw * (1 - d.armor)
  if (d.pack && !blade) dmg = splash ? raw * 2.2 : Math.min(raw, d.pack)
  hits.push({ u, dmg, by })
}
function land(st, hits) {
  for (const { u, dmg, by } of hits) {
    if (u.hp <= 0) continue
    const soak = Math.min(u.shield, dmg)
    u.shield -= soak
    u.hp -= dmg - soak
    if (u.hp > 0) continue
    const pay = UNITS[u.kind].bounty
    earn(st, by, pay, 'kill')
    st.stats[by].kills++
    popAt(st, u.lane, u.x, `+${pay}`, st.team[by])
  }
}
function wreck(st, b, amount, by) {
  if (b.hp <= 0) return
  b.hp -= amount * (1 - Math.min(0.5, b.kind === 'ward' ? 0 : auraOn(st, b.team, b.lane, 'ward')))
  if (b.hp > 0) return
  const spent = Object.values(b.paid).reduce((a, n) => a + n, 0), pay = Math.round(spent * RAZE_PAY)
  earn(st, by, pay, 'raze')
  st.stats[by].razed++
  popAt(st, b.lane, slotX(b.team, b.slot), `💥+${pay}`, st.team[by])
}

function march(st, u, hits) {
  const d = UNITS[u.kind], dir = u.team === 'red' ? 1 : -1, foe = enemyOf(u.team)
  const drum = auraOn(st, u.team, u.lane, 'drum'), power = TROOP_LVL[u.lvl] * (1 + drum)
  if (u.slow > 0) u.slow -= DT
  if (u.rush > 0) u.rush -= DT
  // an enemy troop in reach: stop and fight it
  let near = null, gap = 9
  for (const o of st.units) {
    if (o.team === u.team || o.lane !== u.lane || o.wait > 0 || o.hp <= 0) continue
    const g = (o.x - u.x) * dir
    if (g >= -0.02 && g <= REACH && g < gap) { near = o; gap = g }
  }
  if (near) { damage(st, near, d.dps * power * DT, u.by, hits, { blade: true }); return }
  const step = d.speed * (1 + drum * 0.5) * (u.slow > 0 ? 0.55 : 1) * (u.rush > 0 ? 1.7 : 1) * DT
  const enemies = st.builds.filter((b) => b.team === foe && b.lane === u.lane && b.hp > 0)
  // a barricade is in the road: break it to get past
  const wall = enemies.find((b) => { if (b.kind !== 'wall' || b.off > 0) return false; const g = (slotX(foe, b.slot) - u.x) * dir - 0.03; return g >= -0.015 && g <= step })
  if (wall) { u.x = slotX(foe, wall.slot) - 0.03 * dir; wreck(st, wall, d.raze * power * DT, u.by); return }
  const beside = enemies.filter((b) => b.kind !== 'wall')
  const smashing = d.smash && beside.find((b) => Math.abs(slotX(foe, b.slot) - u.x) <= 0.02)
  if (smashing) { wreck(st, smashing, d.raze * power * DT, u.by); return }
  u.x += dir * step
  for (const b of beside) {
    const off = Math.abs(slotX(foe, b.slot) - u.x)
    if (!d.smash && off <= 0.05) wreck(st, b, d.raze * power * DT, u.by)
    if (d.zaps && off <= 0.09 && BUILDINGS[b.kind].range && !u.zapped.includes(b.id)) {
      u.zapped.push(b.id)
      b.off = d.zaps
      popAt(st, u.lane, slotX(foe, b.slot), '⚡', u.team)
    }
  }
  if (u.team === 'red' ? u.x >= 1 : u.x <= 0) {
    const full = d.core * TROOP_LVL[u.lvl], done = Math.min(st.core[foe], Math.max(1, Math.round(d.pack ? (full * u.hp) / u.max : full)))
    st.core[foe] -= done
    earn(st, u.by, done * PAY.perDamage, 'hit')
    st.stats[u.by].dmg += done
    popAt(st, u.lane, u.team === 'red' ? 0.98 : 0.02, `-${done}`, u.team)
    u.gone = true
  }
}

function fire(st, b, hits) {
  const d = BUILDINGS[b.kind]
  if (!d.range || b.hp <= 0 || b.off > 0 || b.cd > 1e-6) return // the slack absorbs 0.2+0.2+0.2 not quite making 0.6
  const at = slotX(b.team, b.slot)
  const near = st.units.filter((u) => u.team !== b.team && u.hp > 0 && !u.gone && u.wait <= 0 && u.lane === b.lane && Math.abs(u.x - at) <= d.range)
  if (!near.length) return
  const forward = b.team === 'red' ? 1 : -1 // "first" is the one closest to my lantern
  const by = b.mode === 'strong' ? (p, q) => q.hp - p.hp : b.mode === 'close' ? (p, q) => Math.abs(p.x - at) - Math.abs(q.x - at) : (p, q) => (p.x - q.x) * forward
  const target = near.sort(by)[0], dmg = d.dmg * BUILD_LVL[b.lvl].dmg * (1 + auraOn(st, b.team, b.lane, 'ward'))
  b.cd = d.every
  st.shots.push({ lane: b.lane, team: b.team, slot: b.slot, x: target.x, kind: b.kind })
  const around = (reach) => st.units.filter((u) => u.team !== b.team && u.lane === b.lane && u.wait <= 0 && !u.gone && Math.abs(u.x - target.x) <= reach)
  if (d.splash) around(d.splash).forEach((u) => damage(st, u, dmg, b.by, hits, { splash: true }))
  else damage(st, target, dmg, b.by, hits)
  if (d.slows) around(0.06).forEach((u) => { u.slow = d.slows })
}

export function tick(st, ctx) {
  st.t += DT
  st.shots = []
  st.pops = st.pops.filter((p) => (p.ttl -= DT) > 0)
  for (const b of st.builds) { b.off = Math.max(0, b.off - DT); b.cd = Math.max(0, b.cd - DT) }
  const hits = []
  for (const u of st.units) { if (u.wait > 0) u.wait -= DT; else march(st, u, hits) }
  for (const b of st.builds) fire(st, b, hits)
  land(st, hits)
  st.units = st.units.filter((u) => u.hp > 0 && !u.gone)
  st.builds = st.builds.filter((b) => b.hp > 0)
  if (st.core.red <= 0 || st.core.blue <= 0) return endRound(st, ctx, true)
  if (!st.units.length || st.t >= SECS.clash - 1e-6) return endRound(st, ctx)
  ctx?.timer('t', TICK)
}

function finish(st, ctx, winner) {
  st.phase = 'over'
  st.winner = winner
  st.units = []; st.shots = []
  arm(st, ctx, 0)
  if (winner === 'draw') tell(st, '两盏灯一样亮，打成平手！', 'The lanterns burn equally bright. A draw!', { voice: true })
  else tell(st, `${TEAM[winner].zh}获胜！`, `${TEAM[winner].en} wins!`, { voice: true })
}

function endRound(st, ctx, fallen = false) {
  st.units = []; st.shots = []; st.pops = []
  const lost = { red: 0, blue: 0 }
  for (const p of st.order) {
    const e = st.earn[p]
    note(st, st.round, p, e.kill, ['击杀赏金', 'Takedowns'])
    note(st, st.round, p, e.raze, ['拆掉敌方建筑', 'Buildings razed'])
    note(st, st.round, p, e.hit, ['攻到敌灯', 'Lantern damage'])
    lost[enemyOf(st.team[p])] += e.hit / PAY.perDamage
  }
  st.last = lost
  const { red, blue } = st.core
  if (fallen) return finish(st, ctx, red === blue ? 'draw' : red > blue ? 'red' : 'blue')
  if (st.round >= st.rounds) {
    if (red !== blue) return finish(st, ctx, red > blue ? 'red' : 'blue')
    if (st.round >= st.rounds + OVERTIME) return finish(st, ctx, 'draw')
    tell(st, '平手，加时！', 'Level. Overtime!', { voice: true })
  }
  startPrep(st, ctx)
}

function advance(st, ctx) {
  if (st.phase === 'pick') { fillTeams(st); return startPrep(st, ctx) }
  if (st.phase === 'prep') return startClash(st, ctx)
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
  arm(st, ctx, (st.phase === 'pick' ? SECS.pick : st.prep) * 1000)
}

// once every person has said they are done, the computer players finish at once instead of keeping people waiting
function settle(st, ctx) {
  const people = st.order.filter((p) => !isBot(p))
  if (people.length && people.every((p) => st.ready[p])) {
    let guard = 0
    while (st.phase === 'prep' && guard++ < 400) {
      const p = st.order.find((q) => isBot(q) && !st.ready[q])
      if (!p) break
      const m = botMove(st, p)
      if (!m || m.a === 'ready' || apply(st, p, m, ctx)) st.ready[p] = true
    }
  }
  if (st.phase === 'prep' && st.order.every((p) => st.ready[p])) advance(st, ctx)
}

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
    if (a !== 'team' || !TEAMS.includes(msg.team)) return '请先选队 / Pick a team first'
    if (!roomOn(st, msg.team, pid)) return '这一队满了 / That team is full'
    st.team[pid] = msg.team
    st.ready[pid] = true
    if (st.order.every((p) => st.ready[p])) advance(st, ctx)
    return null
  }
  if (a === 'ready' && st.phase === 'prep') {
    st.ready[pid] = msg.on !== false
    settle(st, ctx)
    return null
  }
  return apply(st, pid, msg, ctx)
}

// everything that changes the field
function apply(st, pid, msg) {
  const a = msg?.a, team = st.team[pid], lane = msg?.lane, slot = msg?.slot
  if (a === 'mode' && (st.phase === 'prep' || st.phase === 'clash')) {
    const b = buildingAt(st, team, lane, slot)
    if (!b || !own(MODES, msg.mode)) return '无效操作 / Invalid action'
    b.mode = msg.mode
    return null
  }
  if (a === 'nudge') {
    if (st.phase !== 'clash') return '现在不能用号令 / Not now'
    if (!st.charge[pid]) return '本回合号令已用完 / No command left'
    if (!laneOk(st, lane) || !own(NUDGES, msg.kind)) return '无效操作 / Invalid action'
    const mine = st.units.filter((u) => u.team === team && u.lane === lane)
    if (!mine.length) return '这一路没有兵 / No troops in that lane'
    st.charge[pid]--
    mine.forEach((u) => { if (msg.kind === 'rally') u.rush = NUDGES.rally.secs; else u.shield = NUDGES.shield.hp })
    tell(st, `{a}${onLane(lane, st.lanes)}下令${NUDGES[msg.kind].zh}！`, `{a} calls ${NUDGES[msg.kind].en} on ${laneName(lane, st.lanes)[1]}!`, { a: pid, voice: true })
    return null
  }
  if (st.phase !== 'prep') return '等下一回合 / Wait for the next round'
  const pay = (cost) => { if (st.coins[pid] < cost) return false; st.coins[pid] -= cost; return true }
  const poor = '灯币不够 / Not enough coins'
  if (a === 'send') {
    if (!laneOk(st, lane) || !own(UNITS, msg.kind)) return '无效操作 / Invalid action'
    if (st.queue.filter((q) => q.team === team && q.lane === lane).length >= PAY.queue) return '这一路排满了 / That lane is full'
    if (!pay(UNITS[msg.kind].cost)) return poor
    st.queue.push({ pid, team, lane, kind: msg.kind })
    st.stats[pid].sent++
    return null
  }
  if (a === 'undo') {
    const i = st.queue.findLastIndex((q) => q.pid === pid)
    if (i < 0) return '没有可撤销的 / Nothing to undo'
    st.coins[pid] += UNITS[st.queue[i].kind].cost
    st.queue.splice(i, 1)
    st.stats[pid].sent--
    return null
  }
  if (a === 'train') {
    if (!own(UNITS, msg.kind)) return '无效操作 / Invalid action'
    const cost = troopUpCost(msg.kind, st.troops[pid][msg.kind])
    if (!cost) return '已经满级 / Already level 3'
    if (!pay(cost)) return poor
    st.troops[pid][msg.kind]++
    return null
  }
  if (!laneOk(st, lane) || !slotOk(slot)) return '无效位置 / Invalid spot'
  const b = buildingAt(st, team, lane, slot)
  if (a === 'build') {
    if (b) return '这里已经有建筑了 / That spot is taken'
    if (!own(BUILDINGS, msg.kind)) return '无效操作 / Invalid action'
    const cost = BUILDINGS[msg.kind].cost
    if (!pay(cost)) return poor
    const nb = { id: st.nextId++, team, lane, slot, kind: msg.kind, lvl: 1, by: pid, paid: { [pid]: cost }, mode: 'first', off: 0, cd: 0 }
    nb.hp = maxHp(nb)
    st.builds.push(nb)
    return null
  }
  if (!b) return '这里没有建筑 / Nothing built there'
  if (a === 'up') {
    const cost = upCost(b)
    if (!cost) return '已经满级 / Already level 3'
    if (!pay(cost)) return poor
    b.paid[pid] = (b.paid[pid] || 0) + cost
    b.lvl++
    b.hp = maxHp(b)
    return null
  }
  if (a === 'sell') {
    if (b.by !== pid) return '只能拆自己的 / You can only sell your own'
    for (const [who, put] of Object.entries(b.paid)) {
      st.coins[who] += Math.round(put * SELL)
      if (who !== pid) note(st, st.round, who, Math.round(put * SELL), ['队友拆除退款', 'Sold, your share'])
    }
    st.builds = st.builds.filter((o) => o !== b)
    return null
  }
  return '无效操作 / Invalid action'
}

// lanes to watch, shown to everyone: while preparing, where each team is massing; in a clash, where a lantern is threatened
export function warnings(st) {
  if (st.phase === 'prep') {
    return TEAMS.flatMap((team) => {
      const cost = Array(st.lanes).fill(0)
      st.queue.filter((q) => q.team === team).forEach((q) => { cost[q.lane] += UNITS[q.kind].cost })
      const top = Math.max(...cost)
      return top >= 60 ? [{ lane: cost.indexOf(top), team }] : []
    })
  }
  const near = st.units.filter((u) => u.wait <= 0 && (u.team === 'red' ? u.x > 0.8 : u.x < 0.2))
  return [...new Map(near.map((u) => [`${u.team}${u.lane}`, { lane: u.lane, team: u.team }])).values()]
}

const view = (b) => ({ id: b.id, team: b.team, lane: b.lane, slot: b.slot, kind: b.kind, lvl: b.lvl, by: b.by, mode: b.mode, off: b.off > 0, hp: Math.max(0, b.hp / maxHp(b)), sell: sellValue(b), up: upCost(b) })
const common = (st) => ({
  phase: st.phase, lanes: st.lanes, round: st.round, rounds: st.rounds, core: st.core, coreMax: st.coreMax, team: st.team, ready: st.ready,
  warn: warnings(st), deadline: st.deadline, winner: st.winner, stats: st.stats,
})

export function pub(st) {
  return {
    ...common(st), order: st.order, coins: st.coins, last: st.last, builds: st.builds.map(view),
    queued: Object.fromEntries(TEAMS.map((t) => [t, st.queue.filter((q) => q.team === t).length])),
    units: st.units.filter((u) => u.wait <= 0).map((u) => ({ id: u.id, team: u.team, kind: u.kind, lane: u.lane, lvl: u.lvl, x: Math.round(u.x * 1000) / 1000, hp: Math.max(0, u.hp / u.max), slow: u.slow > 0, guard: u.shield > 0, by: u.by })),
    shots: st.shots, pops: st.pops, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const team = st.team[pid]
  return {
    // health changes every tick of a clash and the phone does not draw it, so it stays out: that keeps the phones quiet
    ...common(st), builds: st.builds.map((b) => ({ ...view(b), hp: undefined })),
    mine: team, coins: st.coins[pid], charge: st.charge[pid], troops: st.troops[pid], cap: teamCap(st), count: { red: teamOf(st, 'red').length, blue: teamOf(st, 'blue').length },
    queue: st.queue.filter((q) => q.team === team), marching: st.phase === 'clash' ? [...new Set(st.units.filter((u) => u.team === team).map((u) => u.lane))] : [], book: forMe(st, pid),
  }
}

export function botMove(st, pid) {
  const team = st.team[pid]
  if (st.phase === 'pick') {
    if (team) return null
    const open = TEAMS.filter((t) => roomOn(st, t, pid)).sort((a, b) => teamOf(st, a).length - teamOf(st, b).length || Math.random() - 0.5)
    return { a: 'team', team: open[0] }
  }
  if (st.phase === 'clash') {
    if (!st.charge[pid] || Math.random() > 0.15) return null
    const lanes = [...new Set(st.units.filter((u) => u.by === pid && u.wait <= 0 && Math.abs(u.x - 0.5) < 0.3).map((u) => u.lane))]
    return lanes.length ? { a: 'nudge', lane: pickOne(lanes), kind: pickOne(['rally', 'shield']) } : null
  }
  if (st.phase !== 'prep' || st.ready[pid]) return null
  const coins = st.coins[pid], foe = enemyOf(team), all = [...Array(st.lanes).keys()]
  const worth = (side, l) => st.builds.filter((b) => b.team === side && b.lane === l).reduce((s, b) => s + BUILDINGS[b.kind].cost * b.lvl, 0)
  const threat = (l) => st.builds.filter((b) => b.team === foe && b.lane === l && BUILDINGS[b.kind].unit).length * 80
  const free = all.flatMap((l) => [0, 1, 2].filter((s) => !buildingAt(st, team, l, s)).map((s) => ({ l, s })))
  const can = (group) => Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].group === group && BUILDINGS[k].cost <= coins)
  const build = (kinds, score, slot) => {
    if (!kinds.length || !free.length) return null
    const spot = free.map((f) => [score(f.l) + rand(40) + Math.abs(f.s - slot) * 15, f]).sort((a, b) => a[0] - b[0])[0][1]
    return { a: 'build', lane: spot.l, slot: spot.s, kind: pickOne(kinds) }
  }
  // shore up the weakest lane first, then invest, then attack
  const roll = Math.random()
  if (roll < 0.34) { const m = build(can('tower'), (l) => worth(team, l) - threat(l), 2); if (m) return m }
  else if (roll < 0.46) { const m = build(can('camp'), (l) => worth(foe, l) - worth(team, l) * 0.3, 0); if (m) return m }
  else if (roll < 0.53) { const m = build(can('aura'), (l) => -worth(team, l), 0); if (m) return m }
  else if (roll < 0.62) {
    const ups = st.builds.filter((b) => b.team === team && upCost(b) && upCost(b) <= coins)
    if (ups.length) { const b = pickOne(ups); return { a: 'up', lane: b.lane, slot: b.slot } }
  } else if (roll < 0.66) {
    const kinds = Object.keys(UNITS).filter((k) => { const c = troopUpCost(k, st.troops[pid][k]); return c && c <= coins })
    if (kinds.length) return { a: 'train', kind: pickOne(kinds) }
  }
  const kinds = Object.keys(UNITS).filter((k) => UNITS[k].cost <= coins)
  const lanes = all.filter((l) => st.queue.filter((q) => q.team === team && q.lane === l).length < PAY.queue)
  if (!kinds.length || !lanes.length) return { a: 'ready' }
  const queued = (l) => st.queue.filter((q) => q.team === team && q.lane === l).reduce((s, q) => s + UNITS[q.kind].cost, 0)
  // gang up on a thin lane, where friends are already heading
  const lane = Math.random() < 0.2 ? pickOne(lanes) : lanes.map((l) => [worth(foe, l) - queued(l) * 0.6 + rand(60), l]).sort((a, b) => a[0] - b[0])[0][1]
  return { a: 'send', lane, kind: pickOne(kinds) }
}
