// 金銮晨会 (Morning Court). A real player is the emperor and sends the officials out on the day's business.
// One official (two at a big table) secretly works for the enemy. The court wins by lasting seven days or by
// the emperor naming a traitor; the traitor wins if the realm falls or the emperor names the wrong person.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const STATS = ['gold', 'army', 'heart'] // each stat also names the city gate the enemy can raid for it
export const START = 4, MAX_STAT = 10, ENEMY_MAX = 3, DAYS = 7, ACCUSE_DAY = 3, CHECK_DAY = 2
export const TASK_MS = 30000, RESULT_MS = 10000, NIGHT_MS = 25000, NEWS_MS = 10000, SAY_GAP = 3000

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
export const SPECIALTY = { civil: ['gold', 'heart'], martial: ['army'] }
export const OFFICIALS = {
  4: ['chancellor', 'civil', 'martial'],
  5: ['chancellor', 'eunuch', 'civil', 'martial'],
  6: ['chancellor', 'eunuch', 'civil', 'civil', 'martial'],
  7: ['chancellor', 'eunuch', 'civil', 'civil', 'martial', 'martial'],
  8: ['chancellor', 'eunuch', 'civil', 'civil', 'civil', 'martial', 'martial'],
}
export const traitorCount = (n) => (n >= 7 ? 2 : 1)
export const checksFor = (n) => (n >= 5 ? 2 : 1)
// from five players up the treasury starts one higher, so the court is not outpaced by the bigger table
export const startFor = (n) => ({ gold: n >= 5 ? START + 1 : START, army: START, heart: START })
export const messengerFor = (n) => n >= 7 // the first gate held captures a messenger, who names names
export const needFor = (team) => team.length * 2
export const bonus = (role, stat) => (SPECIALTY[role]?.includes(stat) ? 1 : 0)

const rnd = (n) => Math.floor(Math.random() * n)
const any = (list) => list[rnd(list.length)]
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const isTraitor = (st, p) => st.traitors.includes(p)
const holder = (st, role) => st.officials.find((p) => st.roles[p] === role) || null
export const fallen = (st) => (STATS.some((s) => st.stats[s] <= 0) ? 'collapse' : st.enemy >= ENEMY_MAX ? 'invasion' : null)

export function create(ids, _s, ctx) {
  const roles = OFFICIALS[ids.length]
  if (!roles) return { error: '需要 4–8 人 / Needs 4–8 players' }
  // the emperor is always a real person: a computer cannot run the court
  const people = ids.filter((p) => !ctx?.bot?.(p))
  const emperor = any(people.length ? people : ids)
  const officials = ids.filter((p) => p !== emperor), pool = shuffle(roles)
  const st = {
    phase: 'court', day: 1, order: [...ids], emperor, officials,
    roles: Object.fromEntries(officials.map((p, i) => [p, pool[i]])),
    traitors: shuffle(officials).slice(0, traitorCount(ids.length)),
    stats: startFor(ids.length), enemy: 0,
    cards: [], decree: null, jobs: null, sabotaged: false, picks: {}, spy: null, claims: [], said: {}, claimLog: [],
    checks: checksFor(ids.length), messenger: messengerFor(ids.length), notes: [], reports: [], results: null, news: null, clue: null, history: [], truth: [],
    winner: null, why: null, accused: null, deadline: null,
  }
  dawn(st, ctx)
  return st
}

function dawn(st, ctx) {
  st.phase = 'court'
  st.cards = STATS.map((s) => any(Object.keys(CARDS).filter((c) => CARDS[c].stat === s)))
  st.decree = null; st.jobs = null; st.picks = {}; st.spy = null; st.claims = []; st.said = {}; st.results = null; st.news = null
  arm(st, 0, ctx) // no clock in the morning: the emperor is a real person and takes as long as she likes
}
function finish(st, winner, why, ctx) { st.phase = 'over'; st.winner = winner; st.why = why; arm(st, 0, ctx) }

// What the court does when the emperor runs out of time: the two weakest matters, specialists where they fit.
export function autoDecree(st) {
  const tasks = shuffle(st.cards).sort((a, b) => st.stats[CARDS[a].stat] - st.stats[CARDS[b].stat]).slice(0, 2)
  const size = Math.max(2, Math.ceil(st.officials.length / 2))
  const fit = (c) => shuffle(st.officials).sort((a, b) => bonus(st.roles[b], CARDS[c].stat) - bonus(st.roles[a], CARDS[c].stat))
  const first = fit(tasks[0]).slice(0, size)
  const rest = st.officials.filter((p) => !first.includes(p))
  const second = [...rest, ...fit(tasks[1]).filter((p) => !rest.includes(p))].slice(0, Math.max(2, rest.length))
  return { tasks, teams: [first, second], watch: shuffle(st.officials).slice(0, 2) }
}

export function checkDecree(st, d) {
  const tasks = [...new Set(d?.tasks || [])].filter((c) => st.cards.includes(c))
  if (tasks.length !== 2) return '请挑 2 张奏折 / Pick 2 petitions'
  const teams = [0, 1].map((k) => [...new Set(d.teams?.[k] || [])].filter((p) => st.officials.includes(p)))
  if (teams.some((t) => t.length < 2)) return '每份奏折至少派 2 人 / Send at least 2 on each'
  if (st.officials.some((p) => !teams[0].includes(p) && !teams[1].includes(p))) return '每位官员都要派出去 / Every official must go'
  if (st.officials.length > 3 && teams[0].some((p) => teams[1].includes(p))) return '一位官员只能办一份 / One task each'
  const watch = [...new Set(d.watch || [])].filter((p) => st.officials.includes(p))
  if (watch.length !== 2) return '请点 2 名更夫 / Name 2 night watchmen'
  return { tasks, teams, watch, ignored: st.cards.find((c) => !tasks.includes(c)) }
}

function issue(st, decree, ctx) {
  st.decree = decree
  st.claimLog.push({ day: st.day, claims: st.claims })
  st.jobs = Object.fromEntries(st.officials.map((p) => [p, []]))
  decree.teams.forEach((team, k) => team.forEach((p) => st.jobs[p].push({ k, base: rnd(4), sab: null })))
  st.phase = 'task'
  arm(st, TASK_MS, ctx)
}

const worth = (st, p, job) => job.base + bonus(st.roles[p], CARDS[st.decree.tasks[job.k]].stat)

function resolve(st, ctx) {
  const d = st.decree
  Object.values(st.jobs).forEach((list) => list.forEach((j) => { if (j.sab === null) j.sab = false })) // out of time counts as honest work
  const given = Object.fromEntries(st.officials.map((p) => [p, st.jobs[p].map((j) => ({ k: j.k, card: d.tasks[j.k], v: j.sab ? 0 : worth(st, p, j), sab: j.sab }))]))
  const tasks = d.tasks.map((card, k) => {
    const team = d.teams[k]
    const total = team.reduce((n, p) => n + given[p].find((g) => g.k === k).v, 0)
    const pass = total >= needFor(team)
    st.stats[CARDS[card].stat] += pass ? 1 : -1
    return { card, team, pass }
  })
  st.stats[CARDS[d.ignored].stat] -= 1
  STATS.forEach((s) => { st.stats[s] = Math.max(0, Math.min(MAX_STAT, st.stats[s])) })
  st.sabotaged = Object.values(st.jobs).some((list) => list.some((j) => j.sab))
  st.results = { day: st.day, tasks, ignored: d.ignored }
  st.truth.push({ day: st.day, given, picks: {}, raid: null })
  st.history.push({ day: st.day, tasks, ignored: d.ignored, watch: d.watch, night: null, stats: null })
  st.phase = 'result'
  arm(st, RESULT_MS, ctx)
}

function nightFalls(st, ctx) {
  st.phase = 'night'; st.picks = {}; st.spy = null
  arm(st, NIGHT_MS, ctx)
}

const nightDone = (st) => st.officials.every((p) => st.picks[p]) && (!holder(st, 'eunuch') || !!st.spy)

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
      news = { kind: 'raid', gate }
      st.stats[gate] = Math.max(0, st.stats[gate] - 1)
      st.enemy += 1
    }
  }
  if (st.spy && holder(st, 'eunuch')) st.reports.push({ day: st.day, p: st.spy, gate: st.picks[st.spy] || null })
  Object.assign(st.truth[st.truth.length - 1], { picks: { ...st.picks }, raid: gate })
  Object.assign(st.history[st.history.length - 1], { night: news, caught, stats: { ...st.stats, enemy: st.enemy } })
  st.news = news
  st.phase = 'news'
  arm(st, NEWS_MS, ctx)
}

function afterNews(st, ctx) {
  const f = fallen(st)
  if (f) return finish(st, 'traitor', f, ctx)
  if (st.day >= DAYS) return finish(st, 'court', 'survived', ctx)
  st.day += 1
  dawn(st, ctx)
}

const yesterday = (st) => st.history.find((h) => h.day === st.day - 1) || null
export const gaveYesterday = (st, p) => st.truth.find((t) => t.day === st.day - 1)?.given[p] || []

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

export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { onTimer(st, 't', ctx); return null }
  if (!st.order.includes(pid)) return null
  const official = st.officials.includes(pid)
  if (st.phase === 'court') {
    if (m.a === 'decree' && pid === st.emperor) {
      const d = checkDecree(st, m)
      if (typeof d === 'string') return d
      issue(st, d, ctx)
    } else if (m.a === 'accuse' && pid === st.emperor) {
      if (st.day < ACCUSE_DAY) return '第 3 天起才能定罪 / Not before day 3'
      if (!st.officials.includes(m.p)) return null
      st.accused = m.p
      const hit = isTraitor(st, m.p)
      finish(st, hit ? 'court' : 'traitor', hit ? 'caught' : 'wrong', ctx)
    } else if (m.a === 'say' && official) {
      return say(st, pid, m)
    } else if (m.a === 'check' && st.roles[pid] === 'chancellor') {
      const values = gaveYesterday(st, m.p)
      if (st.day < CHECK_DAY || st.checks < 1 || m.p === pid || !values.length) return null
      st.checks -= 1
      st.notes.push({ day: st.day, p: m.p, values: values.map((g) => ({ task: g.k, card: g.card, v: g.v })), read: false })
    } else if (m.a === 'read' && st.roles[pid] === 'chancellor') {
      const note = st.notes[m.i], line = note?.values.find((x) => x.task === m.task), v = Math.floor(m.v)
      if (!note || note.day !== st.day || note.read || !line || !(v >= 0 && v <= 4)) return null
      note.read = true
      addClaim(st, { pid, k: 'read', p: note.p, task: m.task, card: line.card, v })
    }
  } else if (st.phase === 'task' && m.a === 'work') {
    const job = st.jobs[pid]?.find((j) => j.k === m.k)
    if (!job || job.sab !== null) return null
    job.sab = !!m.sab && isTraitor(st, pid)
    if (Object.values(st.jobs).every((list) => list.every((j) => j.sab !== null))) resolve(st, ctx)
  } else if (st.phase === 'night' && official) {
    if (m.a === 'gate' && STATS.includes(m.gate)) st.picks[pid] = m.gate
    else if (m.a === 'spy' && st.roles[pid] === 'eunuch' && st.officials.includes(m.p) && m.p !== pid) st.spy = m.p
    else return null
    if (nightDone(st)) dusk(st, ctx)
  }
  return null
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'court') issue(st, checkDecree(st, autoDecree(st)), ctx)
  else if (st.phase === 'task') resolve(st, ctx)
  else if (st.phase === 'result') { const f = fallen(st); if (f) finish(st, 'traitor', f, ctx); else nightFalls(st, ctx) }
  else if (st.phase === 'night') dusk(st, ctx)
  else if (st.phase === 'news') afterNews(st, ctx)
}

// Claims the public record already shows to be wrong. It never looks at anything secret.
export function doubts(st, claims = st.claims, last = yesterday(st)) {
  return claims.map((c) => {
    if (!last) return false
    if (c.k === 'guard') return last.night?.kind === 'raid' && last.night.gate === c.gate
    if (c.k !== 'gave') return false
    const task = last.tasks[c.task]
    if (!task || task.pass) return false
    const claimed = claims.filter((x) => x.k === 'gave' && x.task === c.task).reduce((n, x) => n + x.v, 0)
    return claimed >= needFor(task.team)
  })
}

// what was said aloud on a past day, checked against the record as it stood then
const saidOn = (st, day) => {
  const claims = st.claimLog.find((l) => l.day === day)?.claims || []
  const flags = doubts(st, claims, st.history.find((h) => h.day === day - 1))
  return claims.map((c, i) => ({ ...c, doubt: flags[i] }))
}

export function pub(st) {
  const over = st.phase === 'over', flags = doubts(st)
  return {
    phase: st.phase, day: st.day, order: st.order, emperor: st.emperor, officials: st.officials, roles: st.roles,
    stats: st.stats, enemy: st.enemy, cards: st.cards, decree: st.decree, results: st.results, news: st.news, clue: st.clue, history: st.history.map((h) => ({ ...h, claims: saidOn(st, h.day) })),
    claims: st.claims.map((c, i) => ({ ...c, doubt: flags[i] })),
    done: st.phase === 'task' ? st.officials.filter((p) => st.jobs[p].every((j) => j.sab !== null)).length : 0,
    picked: st.phase === 'night' ? st.officials.filter((p) => st.picks[p]).length : 0,
    deadline: st.deadline, winner: st.winner, why: st.why, accused: st.accused,
    ...(over && { traitors: st.traitors, truth: st.truth, claimLog: st.claimLog, notes: st.notes, reports: st.reports }),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const role = pid === st.emperor ? 'emperor' : st.roles[pid], traitor = isTraitor(st, pid)
  const mates = traitor ? st.traitors.filter((p) => p !== pid) : []
  return {
    role, traitor, mates,
    jobs: st.phase === 'task' && st.jobs[pid] ? st.jobs[pid].map((j) => ({ k: j.k, card: st.decree.tasks[j.k], base: j.base, plus: worth(st, pid, j) - j.base, sab: j.sab })) : [],
    gave: st.phase === 'court' ? gaveYesterday(st, pid) : [],
    gate: st.picks[pid] || null,
    mateGates: st.phase === 'night' ? mates.map((p) => ({ p, gate: st.picks[p] || null })) : [],
    checks: role === 'chancellor' ? st.checks : 0,
    notes: role === 'chancellor' ? st.notes : [],
    spy: role === 'eunuch' ? st.spy : null,
    reports: role === 'eunuch' ? st.reports : [],
  }
}

// ---------- computer players ----------
// a weak stat is a likelier target, for the raider and for whoever guards
export function likelyGate(st) {
  const weight = STATS.map((s) => (11 - st.stats[s]) ** 2)
  let x = Math.random() * weight.reduce((a, b) => a + b, 0)
  return STATS.find((s, i) => (x -= weight[i]) < 0) || STATS[0]
}

export function botMove(st, pid) {
  const emperor = pid === st.emperor
  if (st.phase === 'court') {
    if (emperor) return { a: 'decree', ...autoDecree(st) }
    if (Date.now() - (st.said[pid] || 0) < SAY_GAP) return null
    const traitor = isTraitor(st, pid)
    const unsaid = gaveYesterday(st, pid).find((g) => !st.claims.some((c) => c.pid === pid && c.k === 'gave' && c.task === g.k))
    if (unsaid) {
      const role = st.roles[pid], lie = unsaid.sab ? bonus(role, CARDS[unsaid.card].stat) + 1 + rnd(2) : unsaid.v
      return { a: 'say', k: 'gave', task: unsaid.k, v: lie }
    }
    if (st.roles[pid] === 'chancellor') {
      const unread = st.notes.findIndex((n) => n.day === st.day && !n.read)
      if (unread >= 0) {
        const n = st.notes[unread], line = n.values[0]
        return { a: 'read', i: unread, task: line.task, v: traitor && isTraitor(st, n.p) ? Math.max(1, line.v + 2) : line.v }
      }
      if (st.day >= CHECK_DAY && st.checks > 0 && !st.notes.some((n) => n.day === st.day)) {
        const failed = yesterday(st)?.tasks.filter((t) => !t.pass).flatMap((t) => t.team).filter((p) => p !== pid) || []
        const who = any(failed.length ? failed : st.officials.filter((p) => p !== pid))
        if (gaveYesterday(st, who).length) return { a: 'check', p: who }
      }
    }
    return null
  }
  if (st.phase === 'task') {
    const job = st.jobs[pid]?.find((j) => j.sab === null)
    return job ? { a: 'work', k: job.k, sab: isTraitor(st, pid) && Math.random() < 0.45 } : null
  }
  if (st.phase === 'night' && !emperor) {
    if (st.roles[pid] === 'eunuch' && !st.spy) return { a: 'spy', p: any(st.officials.filter((p) => p !== pid)) }
    return st.picks[pid] ? null : { a: 'gate', gate: likelyGate(st) }
  }
  return null
}
