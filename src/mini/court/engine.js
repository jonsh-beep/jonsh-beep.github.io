// 金銮晨会 (Morning Court). There is no emperor: everyone at the table is an official, and they take the day's
// decree in turns. A few of them (1 to 3, by table size) secretly work for the enemy. The whole table votes on each
// decree, and may lock someone up for a day or convict a traitor. The court wins by lasting seven days or by
// convicting a traitor; the traitor wins if the realm falls or the court convicts the wrong person.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const STATS = ['gold', 'army', 'heart'] // each stat also names the city gate the enemy can raid for it
export const START = 4, MAX_STAT = 10, ENEMY_MAX = 3, DAYS = 7, JAIL_DAY = 2, CHECK_DAY = 2
export const TASK_MS = 30000, RESULT_MS = 14000, NIGHT_MS = 25000, NEWS_MS = 10000, SAY_GAP = 3000

export const CARDS = {
  tax: { stat: 'gold', zh: '征收秋税', en: 'Collect the autumn tax' },
  vault: { stat: 'gold', zh: '清查库银', en: 'Audit the treasury' },
  canal: { stat: 'gold', zh: '疏通漕运', en: 'Clear the grain canal' },
  wall: { stat: 'army', zh: '修补城墙', en: 'Repair the city wall' },
  drill: { stat: 'army', zh: '校场练兵', en: 'Drill the troops' },
  forge: { stat: 'army', zh: '督造兵器', en: 'Forge new arms' },
  relief: { stat: 'heart', zh: '开仓赈灾', en: 'Send famine relief' },
  exam: { stat: 'heart', zh: '开科取士', en: 'Hold the civil exam' },
  cases: { stat: 'heart', zh: '重审冤案', en: 'Retry wronged cases' },
}
// the urgent news of a day, from the second day on: [icon, zh, en, what it changes zh, en]
export const BULLETINS = {
  border: ['🔥', '边关告急', 'War on the border', '今夜若城门失守，敌军 +2', 'If a gate falls tonight, the enemy meter rises by 2'],
  drought: ['☀️', '大旱', 'Drought', '民心的差事要多 1 点', 'Morale tasks need 1 more point'],
  harvest: ['🌾', '丰年', 'Bumper harvest', '国库的差事办成 +2', 'A treasury task gives +2 if it passes'],
  dark: ['🌑', '月黑风高', 'Moonless night', '今晚只能点 1 名更夫', 'Only one watchman tonight'],
}
export const SPECIALTY = { civil: ['gold', 'heart'], martial: ['army'] }
export const OFFICIALS = {
  4: ['chancellor', 'eunuch', 'civil', 'martial'],
  5: ['chancellor', 'eunuch', 'civil', 'civil', 'martial'],
  6: ['chancellor', 'eunuch', 'civil', 'civil', 'martial', 'martial'],
  7: ['chancellor', 'eunuch', 'civil', 'civil', 'civil', 'martial', 'martial'],
  8: ['chancellor', 'eunuch', 'civil', 'civil', 'civil', 'martial', 'martial', 'martial'],
  9: ['chancellor', 'eunuch', 'civil', 'civil', 'civil', 'civil', 'martial', 'martial', 'martial'],
  10: ['chancellor', 'eunuch', 'civil', 'civil', 'civil', 'civil', 'martial', 'martial', 'martial', 'martial'],
}
export const traitorCount = (n) => (n >= 9 ? 3 : n >= 6 ? 2 : 1)
export const checksFor = (n) => (n >= 6 ? 2 : 1)
// the realm opens by table size so that either side wins about half the time (sim.js): the army is one short at
// every table but 7, 9 and 10, morale too at six, and at nine the treasury has one to spare
// four officials have their own numbers (tuned by simulation: at seven days the court won too often)
export const startFor = (n) => (n === 4 ? { gold: START - 1, army: START + 1, heart: START }
  : { gold: n === 9 ? START + 1 : START, army: n === 7 || n >= 9 ? START : START - 1, heart: n === 6 ? START - 1 : START })
export const daysFor = (n) => (n === 4 ? DAYS + 1 : DAYS) // the night that ends the game for the court
export const messengerFor = (n) => n >= 7 // the first gate held captures a messenger, who names names
// from seven up there is more than one traitor to aim at, so the court must wait a day longer before it may convict
export const accuseDay = (n) => (n >= 7 ? 4 : 3)
export const majority = (n) => Math.floor(n / 2) + 1
export const watchFor = (bulletin) => (bulletin === 'dark' ? 1 : 2)
export const needFor = (team, card, bulletin) => team.length * 2 + (bulletin === 'drought' && CARDS[card]?.stat === 'heart' ? 1 : 0)
export const bonus = (role, stat) => (SPECIALTY[role]?.includes(stat) ? 1 : 0)
export const dutyOf = (st) => st.order[st.turn % st.order.length]

const rnd = (n) => Math.floor(Math.random() * n)
const any = (list) => list[rnd(list.length)]
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const isTraitor = (st, p) => st.traitors.includes(p)
const holder = (st, role) => st.officials.find((p) => st.roles[p] === role) || null
// whoever is not locked up today
export const free = (st) => st.officials.filter((p) => p !== st.jailed)
export const fallen = (st) => (STATS.some((s) => st.stats[s] <= 0) ? 'collapse' : st.enemy >= ENEMY_MAX ? 'invasion' : null)

export function create(ids, _s, ctx) {
  const roles = OFFICIALS[ids.length]
  if (!roles) return { error: '需要 4–10 人 / Needs 4–10 players' }
  const pool = shuffle(roles)
  const st = {
    phase: 'court', day: 1, order: [...ids], officials: [...ids], turn: rnd(ids.length),
    roles: Object.fromEntries(ids.map((p, i) => [p, pool[i]])),
    traitors: shuffle(ids).slice(0, traitorCount(ids.length)),
    stats: startFor(ids.length), enemy: 0,
    bulletins: shuffle(['border', 'drought', 'harvest', 'dark', null, null]), bulletin: null,
    cards: [], draft: null, decree: null, rejected: false, ballots: {}, voteLog: [], jailed: null, lastJailed: null,
    jobs: null, sabotaged: false, picks: {}, spy: null, claims: [], said: {}, claimLog: [],
    checks: checksFor(ids.length), messenger: messengerFor(ids.length), notes: [], reports: [], framed: null,
    results: null, news: null, clue: null, history: [], truth: [],
    winner: null, why: null, accused: null, deadline: null,
  }
  dawn(st, ctx)
  return st
}

function dawn(st, ctx) {
  st.phase = 'court'
  st.cards = STATS.map((s) => any(Object.keys(CARDS).filter((c) => CARDS[c].stat === s)))
  st.bulletin = st.day > 1 ? st.bulletins[st.day - 2] || null : null
  st.draft = null; st.decree = null; st.rejected = false; st.ballots = {}; st.jailed = null
  st.jobs = null; st.picks = {}; st.spy = null; st.claims = []; st.said = {}; st.results = null; st.news = null
  arm(st, 0, ctx) // no clock in the morning: the table talks it out
}
function finish(st, winner, why, ctx) { st.phase = 'over'; st.winner = winner; st.why = why; arm(st, 0, ctx) }

// What happens when nobody drafts: the two weakest matters, specialists where they fit.
export function autoDecree(st) {
  const tasks = shuffle(st.cards).sort((a, b) => st.stats[CARDS[a].stat] - st.stats[CARDS[b].stat]).slice(0, 2)
  const fit = (c, list) => shuffle(list).sort((a, b) => bonus(st.roles[b], CARDS[c].stat) - bonus(st.roles[a], CARDS[c].stat))
  const first = fit(tasks[0], st.officials).slice(0, Math.ceil(st.officials.length / 2))
  return { tasks, teams: [first, st.officials.filter((p) => !first.includes(p))], watch: shuffle(st.officials).slice(0, watchFor(st.bulletin)) }
}

export function checkDecree(st, d) {
  const tasks = [...new Set(d?.tasks || [])].filter((c) => st.cards.includes(c))
  if (tasks.length !== 2) return '请挑 2 张奏折 / Pick 2 petitions'
  const teams = [0, 1].map((k) => [...new Set(d.teams?.[k] || [])].filter((p) => st.officials.includes(p)))
  if (teams.some((t) => t.length < 2)) return '每份奏折至少派 2 人 / Send at least 2 on each'
  if (st.officials.some((p) => !teams[0].includes(p) && !teams[1].includes(p))) return '每位官员都要派出去 / Every official must go'
  if (teams[0].some((p) => teams[1].includes(p))) return '一位官员只能办一份 / One task each'
  const watch = [...new Set(d.watch || [])].filter((p) => st.officials.includes(p)), n = watchFor(st.bulletin)
  if (watch.length !== n) return `请点 ${n} 名更夫 / Name ${n} night watch${n > 1 ? 'men' : 'man'}`
  return { tasks, teams, watch, ignored: st.cards.find((c) => !tasks.includes(c)) }
}

function propose(st, draft, ctx) {
  st.draft = draft
  st.ballots = {}
  st.phase = 'vote'
  arm(st, 0, ctx)
}

// ballots are opened once everyone has voted: conviction first, then a rejection, then the cells
function tally(st, ctx) {
  const need = majority(st.officials.length), votes = Object.values(st.ballots)
  const winnerOf = (key) => st.officials.find((p) => votes.filter((b) => b[key] === p).length >= need) || null
  const convicted = st.day >= accuseDay(st.officials.length) ? winnerOf('convict') : null
  const rejected = !convicted && !st.rejected && votes.filter((b) => b.ok === false).length >= need
  const jail = !convicted && !rejected && st.day >= JAIL_DAY ? winnerOf('jail') : null
  st.voteLog.push({ day: st.day, duty: dutyOf(st), ballots: { ...st.ballots }, rejected, jail, convicted })
  if (convicted) {
    st.accused = convicted
    const hit = isTraitor(st, convicted)
    return finish(st, hit ? 'court' : 'traitor', hit ? 'caught' : 'wrong', ctx)
  }
  if (rejected) {
    st.rejected = true
    st.turn += 1
    st.draft = null; st.ballots = {}
    st.phase = 'court'
    return arm(st, 0, ctx)
  }
  st.jailed = jail
  issue(st, ctx)
}

function issue(st, ctx) {
  const decree = { ...st.draft, teams: st.draft.teams.map((team) => team.filter((p) => p !== st.jailed)) }
  st.decree = decree
  st.claimLog.push({ day: st.day, claims: st.claims })
  st.jobs = Object.fromEntries(st.officials.map((p) => [p, []]))
  decree.teams.forEach((team, k) => team.forEach((p) => st.jobs[p].push({ k, base: rnd(4), sab: null })))
  st.phase = 'task'
  arm(st, TASK_MS, ctx)
}

// a traitor working for the enemy throws away the draw but keeps the skill point, so it looks like bad luck
const worth = (st, p, job) => (job.sab ? 0 : job.base) + bonus(st.roles[p], CARDS[st.decree.tasks[job.k]].stat)

function resolve(st, ctx) {
  const d = st.decree
  Object.values(st.jobs).forEach((list) => list.forEach((j) => { if (j.sab === null) j.sab = false })) // out of time counts as honest work
  const given = Object.fromEntries(st.officials.map((p) => [p, st.jobs[p].map((j) => ({ k: j.k, card: d.tasks[j.k], v: worth(st, p, j), sab: j.sab }))]))
  const tasks = d.tasks.map((card, k) => {
    const team = d.teams[k]
    const total = team.reduce((n, p) => n + given[p].find((g) => g.k === k).v, 0)
    const need = needFor(team, card, st.bulletin)
    const pass = total >= need
    st.stats[CARDS[card].stat] += pass ? (st.bulletin === 'harvest' && CARDS[card].stat === 'gold' ? 2 : 1) : -1
    return { card, team, pass, total, need }
  })
  st.stats[CARDS[d.ignored].stat] -= 1
  STATS.forEach((s) => { st.stats[s] = Math.max(0, Math.min(MAX_STAT, st.stats[s])) })
  st.sabotaged = Object.values(st.jobs).some((list) => list.some((j) => j.sab))
  st.results = { day: st.day, tasks, ignored: d.ignored }
  st.truth.push({ day: st.day, given, picks: {}, raid: null })
  st.history.push({ day: st.day, duty: dutyOf(st), bulletin: st.bulletin, tasks, ignored: d.ignored, watch: d.watch, jailed: st.jailed, night: null, stats: null })
  st.phase = 'result'
  arm(st, RESULT_MS, ctx)
}

function nightFalls(st, ctx) {
  st.phase = 'night'; st.picks = {}; st.spy = null
  arm(st, NIGHT_MS, ctx)
}

const nightDone = (st) => free(st).every((p) => st.picks[p]) && (!free(st).includes(holder(st, 'eunuch')) || !!st.spy)

// The raid only happens on a day somebody worked for the enemy; a loyal watchman at that gate turns it back.
function dusk(st, ctx) {
  const raiders = st.traitors.filter((p) => st.picks[p])
  const gate = st.sabotaged && raiders.length ? st.picks[any(raiders)] : null
  let news = { kind: 'quiet' }, caught = null
  if (gate) {
    if (st.decree.watch.some((p) => !isTraitor(st, p) && st.picks[p] === gate)) {
      news = { kind: 'guarded', gate }
      if (st.messenger && !st.clue) st.clue = caught = shuffle([any(st.traitors), any(st.officials.filter((p) => !isTraitor(st, p)))])
    } else {
      news = { kind: 'raid', gate, worse: st.bulletin === 'border' }
      st.stats[gate] = Math.max(0, st.stats[gate] - 1)
      st.enemy = Math.min(ENEMY_MAX, st.enemy + (st.bulletin === 'border' ? 2 : 1))
    }
  }
  if (st.spy && free(st).includes(holder(st, 'eunuch'))) st.reports.push({ day: st.day, p: st.spy, gate: st.picks[st.spy] || null })
  Object.assign(st.truth[st.truth.length - 1], { picks: { ...st.picks }, raid: gate })
  Object.assign(st.history[st.history.length - 1], { night: news, caught, stats: { ...st.stats, enemy: st.enemy } })
  st.news = news
  st.phase = 'news'
  arm(st, NEWS_MS, ctx)
}

function afterNews(st, ctx) {
  const f = fallen(st)
  if (f) return finish(st, 'traitor', f, ctx)
  if (st.day >= daysFor(st.officials.length)) return finish(st, 'court', 'survived', ctx)
  st.day += 1
  st.turn += 1
  st.lastJailed = st.jailed
  dawn(st, ctx)
}

const yesterday = (st) => st.history.find((h) => h.day === st.day - 1) || null
export const gaveYesterday = (st, p) => st.truth.find((t) => t.day === st.day - 1)?.given[p] || []
// what the Chancellor's check turns up: a framed official reads as having given nothing
export const checkedValues = (st, p) => gaveYesterday(st, p).map((g) => ({ task: g.k, card: g.card, v: st.framed?.p === p && st.framed.day === st.day - 1 ? 0 : g.v }))

function addClaim(st, claim) {
  st.claims = [...st.claims.filter((c) => !(c.pid === claim.pid && c.k === claim.k && c.task === claim.task)), claim]
}

function say(st, pid, m) {
  const now = Date.now()
  if (now - (st.said[pid] || 0) < SAY_GAP) return '慢一点 / Slow down'
  const last = yesterday(st)
  if (m.k === 'gave') {
    const job = gaveYesterday(st, pid).find((g) => g.k === m.task)
    const v = Math.floor(m.v)
    if (!job || !(v >= 0 && v <= 3 + bonus(st.roles[pid], CARDS[job.card].stat))) return null
    addClaim(st, { pid, k: 'gave', task: m.task, card: job.card, v })
  } else if (m.k === 'guard') {
    if (!last?.watch.includes(pid) || !STATS.includes(m.gate)) return null
    addClaim(st, { pid, k: 'guard', gate: m.gate })
  } else if (m.k === 'blame') {
    if (!st.officials.includes(m.p) || m.p === pid) return null
    addClaim(st, { pid, k: 'blame', p: m.p })
  } else return null
  st.said[pid] = now
  return null
}

// talk is allowed both while the decree is being written and while it is being voted on
function talk(st, pid, m) {
  if (m.a === 'say') return say(st, pid, m)
  if (m.a === 'check' && st.roles[pid] === 'chancellor') {
    const values = checkedValues(st, m.p)
    if (st.day < CHECK_DAY || st.checks < 1 || m.p === pid || !values.length) return null
    st.checks -= 1
    st.notes.push({ day: st.day, p: m.p, values, read: false })
  } else if (m.a === 'read' && st.roles[pid] === 'chancellor') {
    const note = st.notes[m.i], line = note?.values.find((x) => x.task === m.task), v = Math.floor(m.v)
    if (!note || note.day !== st.day || note.read || !line || !(v >= 0 && v <= 4)) return null
    note.read = true
    addClaim(st, { pid, k: 'read', p: note.p, task: m.task, card: line.card, v })
  }
  return null
}

export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { onTimer(st, 't', ctx); return null }
  if (!st.order.includes(pid)) return null
  if (st.phase === 'court' || st.phase === 'vote') {
    if (m.a === 'decree' && st.phase === 'court') {
      if (pid !== dutyOf(st)) return '今天不是你值日 / It is not your turn'
      const d = checkDecree(st, m)
      if (typeof d === 'string') return d
      propose(st, d, ctx)
    } else if (m.a === 'vote' && st.phase === 'vote') {
      const pick = (p) => (st.officials.includes(p) && p !== pid ? p : null)
      if (m.jail && st.day < JAIL_DAY) return '第 2 天起才能下狱 / Not before day 2'
      if (m.jail && m.jail === st.lastJailed) return '不能连续两天关同一人 / Not the same one two days running'
      const open = accuseDay(st.officials.length)
      if (m.convict && st.day < open) return `第 ${open} 天起才能定罪 / Not before day ${open}`
      // nobody can turn down their own decree, and a decree can only be turned down once a day
      st.ballots[pid] = { ok: pid === dutyOf(st) || st.rejected ? true : m.ok !== false, jail: pick(m.jail), convict: pick(m.convict) }
      if (st.officials.every((p) => st.ballots[p])) tally(st, ctx)
    } else return talk(st, pid, m)
  } else if (st.phase === 'task' && m.a === 'work') {
    const job = st.jobs[pid]?.find((j) => j.k === m.k)
    if (!job || job.sab !== null) return null
    job.sab = !!m.sab && isTraitor(st, pid)
    if (Object.values(st.jobs).every((list) => list.every((j) => j.sab !== null))) resolve(st, ctx)
  } else if (st.phase === 'night') {
    // once a game the traitors may make somebody's work today read as nothing
    if (m.a === 'frame' && isTraitor(st, pid)) {
      if (st.framed || m.p === pid || !st.jobs[m.p]?.length) return null
      st.framed = { day: st.day, p: m.p, by: pid }
      return null
    }
    if (!free(st).includes(pid)) return null
    if (m.a === 'gate' && STATS.includes(m.gate)) st.picks[pid] = m.gate
    else if (m.a === 'spy' && st.roles[pid] === 'eunuch' && st.officials.includes(m.p) && m.p !== pid) st.spy = m.p
    else return null
    if (nightDone(st)) dusk(st, ctx)
  }
  return null
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'court') propose(st, checkDecree(st, autoDecree(st)), ctx)
  else if (st.phase === 'vote') tally(st, ctx)
  else if (st.phase === 'task') resolve(st, ctx)
  else if (st.phase === 'result') { const f = fallen(st); if (f) finish(st, 'traitor', f, ctx); else nightFalls(st, ctx) }
  else if (st.phase === 'night') dusk(st, ctx)
  else if (st.phase === 'news') afterNews(st, ctx)
}

// Claims the public record already shows to be wrong: the totals are read out, so claims that come to more than
// the total, or a whole team's claims that do not add up to it, cannot all be true.
export function doubts(st, claims = st.claims, last = yesterday(st)) {
  return claims.map((c) => {
    if (!last) return false
    if (c.k === 'guard') return last.night?.kind === 'raid' && last.night.gate === c.gate
    if (c.k !== 'gave') return false
    const task = last.tasks[c.task]
    if (!task) return false
    const said = claims.filter((x) => x.k === 'gave' && x.task === c.task)
    const sum = said.reduce((n, x) => n + x.v, 0)
    return sum > task.total || (said.length === task.team.length && sum !== task.total)
  })
}

// what was said aloud on a past day, checked against the record as it stood then
const saidOn = (st, day) => {
  const claims = st.claimLog.find((l) => l.day === day)?.claims || []
  const flags = doubts(st, claims, st.history.find((h) => h.day === day - 1))
  return claims.map((c, i) => ({ ...c, doubt: flags[i] }))
}

// the three titles read out at the end: they score nothing, they are there to be argued about
export function titles(st) {
  const best = (list, score) => list.map((p) => [p, score(p)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1])[0]?.[0] || null
  const ballots = st.voteLog.flatMap((v) => Object.entries(v.ballots))
  const loyal = st.officials.filter((p) => !isTraitor(st, p))
  const said = [...st.claimLog, ...(st.claimLog.some((l) => l.day === st.day) ? [] : [{ day: st.day, claims: st.claims }])]
  return {
    merit: best(loyal, (p) => st.history.reduce((n, h) => n + h.tasks.filter((t) => t.pass && t.team.includes(p)).length, 0)
      + 2 * ballots.filter(([voter, b]) => voter === p && [b.jail, b.convict].some((x) => x && isTraitor(st, x))).length),
    liar: best(st.officials, (p) => said.reduce((n, l) => n + l.claims.filter((c) => c.pid === p && c.k === 'gave' && st.truth.find((t) => t.day === l.day - 1)?.given[p]?.some((g) => g.k === c.task && g.v !== c.v)).length, 0)),
    wronged: best(loyal, (p) => ballots.reduce((n, [, b]) => n + (b.jail === p ? 1 : 0) + (b.convict === p ? 1 : 0), 0)),
  }
}

export function pub(st) {
  const over = st.phase === 'over', flags = doubts(st)
  return {
    phase: st.phase, day: st.day, order: st.order, officials: st.officials, roles: st.roles,
    duty: dutyOf(st), bulletin: st.bulletin, draft: st.draft, rejected: st.rejected, jailed: st.jailed, lastJailed: st.lastJailed,
    voted: st.phase === 'vote' ? st.officials.filter((p) => st.ballots[p]) : [], voteLog: st.voteLog,
    stats: st.stats, enemy: st.enemy, cards: st.cards, decree: st.decree, results: st.results, news: st.news, clue: st.clue,
    history: st.history.map((h) => ({ ...h, claims: saidOn(st, h.day) })),
    claims: st.claims.map((c, i) => ({ ...c, doubt: flags[i] })),
    done: st.phase === 'task' ? free(st).filter((p) => st.jobs[p].every((j) => j.sab !== null)).length : 0,
    picked: st.phase === 'night' ? free(st).filter((p) => st.picks[p]).length : 0,
    deadline: st.deadline, winner: st.winner, why: st.why, accused: st.accused,
    ...(over && { traitors: st.traitors, truth: st.truth, claimLog: st.claimLog, notes: st.notes, reports: st.reports, framed: st.framed, titles: titles(st) }),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const role = st.roles[pid], traitor = isTraitor(st, pid)
  const mates = traitor ? st.traitors.filter((p) => p !== pid) : []
  return {
    role, traitor, mates,
    jobs: st.phase === 'task' ? st.jobs[pid].map((j) => ({ k: j.k, card: st.decree.tasks[j.k], base: j.base, plus: bonus(role, CARDS[st.decree.tasks[j.k]].stat), sab: j.sab })) : [],
    gave: st.phase === 'court' || st.phase === 'vote' ? gaveYesterday(st, pid) : [],
    ballot: st.phase === 'vote' ? st.ballots[pid] || null : null,
    gate: st.picks[pid] || null,
    mateGates: st.phase === 'night' ? mates.map((p) => ({ p, gate: st.picks[p] || null })) : [],
    checks: role === 'chancellor' ? st.checks : 0,
    notes: role === 'chancellor' ? st.notes : [],
    spy: role === 'eunuch' ? st.spy : null,
    reports: role === 'eunuch' ? st.reports : [],
    framed: traitor ? st.framed : null,
  }
}

// ---------- computer players ----------
// a weak stat is a likelier target, for the raider and for whoever guards
export function likelyGate(st) {
  const weight = STATS.map((s) => (11 - st.stats[s]) ** 2)
  let x = Math.random() * weight.reduce((a, b) => a + b, 0)
  return STATS.find((s, i) => (x -= weight[i]) < 0) || STATS[0]
}

// how much the open record points at someone: failed teams, small draws they claimed themselves, false talk
export function suspicion(st, p) {
  let score = 0
  st.history.forEach((h) => h.tasks.forEach((t) => { if (t.team.includes(p)) score += t.pass ? -0.5 / t.team.length : 1.2 / t.team.length }))
  const flags = doubts(st)
  const said = st.history.flatMap((h) => saidOn(st, h.day)).concat(st.claims.map((c, i) => ({ ...c, doubt: flags[i] })))
  said.forEach((c) => {
    if (c.pid !== p) { if (c.k === 'blame' && c.p === p) score += 0.15; return }
    if (c.doubt) score += 0.5
    if (c.k === 'gave') score += c.v <= 1 ? 0.25 : -0.15
  })
  return score
}

function botBallot(st, pid) {
  const traitor = isTraitor(st, pid)
  const others = st.officials.filter((p) => p !== pid && (!traitor || !isTraitor(st, p)))
  const ranked = others.map((p) => [p, suspicion(st, p) + Math.random() * 0.1]).sort((a, b) => b[1] - a[1])
  const [top, score] = ranked[0] || [null, 0]
  const ok = !(score > 0.9 && st.draft.watch.includes(top) && !traitor)
  const jail = st.day >= JAIL_DAY && score > (traitor ? 0.4 : 0.9) && top !== st.lastJailed ? top : null
  const convict = st.day >= accuseDay(st.officials.length) && score > (traitor ? 1.6 : 2.4) ? top : null
  return { a: 'vote', ok, jail, convict }
}

export function botMove(st, pid) {
  if (st.phase === 'court' || st.phase === 'vote') {
    const traitor = isTraitor(st, pid)
    if (Date.now() - (st.said[pid] || 0) >= SAY_GAP) {
      const unsaid = gaveYesterday(st, pid).find((g) => !st.claims.some((c) => c.pid === pid && c.k === 'gave' && c.task === g.k))
      // a traitor mostly tells the truth, because the total is read out
      if (unsaid) return { a: 'say', k: 'gave', task: unsaid.k, v: unsaid.sab && Math.random() < 0.25 ? unsaid.v + 1 : unsaid.v }
      if (st.roles[pid] === 'chancellor') {
        const unread = st.notes.findIndex((n) => n.day === st.day && !n.read)
        if (unread >= 0) {
          const n = st.notes[unread], line = n.values[0]
          return { a: 'read', i: unread, task: line.task, v: traitor && isTraitor(st, n.p) ? Math.min(4, line.v + 2) : line.v }
        }
        if (st.day >= CHECK_DAY && st.checks > 0 && !st.notes.some((n) => n.day === st.day)) {
          const failed = yesterday(st)?.tasks.filter((t) => !t.pass).flatMap((t) => t.team).filter((p) => p !== pid) || []
          const who = any(failed.length ? failed : st.officials.filter((p) => p !== pid))
          if (gaveYesterday(st, who).length) return { a: 'check', p: who }
        }
      }
    }
    if (st.phase === 'court') return pid === dutyOf(st) ? { a: 'decree', ...autoDecree(st) } : null
    return st.ballots[pid] ? null : botBallot(st, pid)
  }
  if (st.phase === 'task') {
    const job = st.jobs[pid]?.find((j) => j.sab === null)
    return job ? { a: 'work', k: job.k, sab: isTraitor(st, pid) && Math.random() < 0.45 } : null
  }
  if (st.phase === 'night') {
    if (isTraitor(st, pid) && !st.framed && st.sabotaged && Math.random() < 0.1) {
      const targets = st.officials.filter((p) => !isTraitor(st, p) && st.jobs[p].length)
      if (targets.length) return { a: 'frame', p: any(targets) }
    }
    if (!free(st).includes(pid)) return null
    if (st.roles[pid] === 'eunuch' && !st.spy) return { a: 'spy', p: any(st.officials.filter((p) => p !== pid)) }
    return st.picks[pid] ? null : { a: 'gate', gate: likelyGate(st) }
  }
  return null
}
