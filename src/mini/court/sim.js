// Plays whole games between computer players on the real rules, to check neither side has it too easy.
// The simulated court reasons from what it can really see (claims, pass or fail, whether there was a raid,
// the chancellor's checks, the eunuch's reports); the traitor works for the enemy `habit` of the time.
import * as E from './engine'

const any = (l) => l[Math.floor(Math.random() * l.length)]
const combos = (list, k) => (k === 1 ? list.map((x) => [x]) : list.flatMap((x, i) => list.slice(i + 1).map((y) => [x, y])))

// the chance a team reaches `need`, when the people marked `bad` give nothing `habit` of the time
function chance(bonuses, bad, habit, need) {
  let dist = new Map([[0, 1]])
  bonuses.forEach((b, i) => {
    const next = new Map(), put = (t, p) => next.set(t, (next.get(t) || 0) + p)
    dist.forEach((p, t) => {
      const honest = bad[i] ? p * (1 - habit) : p
      if (bad[i]) put(t, p * habit)
      for (let r = 0; r < 4; r++) put(t + r + b, honest / 4)
    })
    dist = next
  })
  let sum = 0
  dist.forEach((p, t) => { if (t >= need) sum += p })
  return sum
}

export function play(n, habit, tweak = {}) {
  const ids = Array.from({ length: n }, (_, i) => 'p' + i), ctx = { timer() {}, bot: () => true }, host = { ...ctx, isHost: true }
  const st = E.create(ids, {}, ctx)
  if (tweak.start) st.stats = Object.fromEntries(E.STATS.map((s, i) => [s, [].concat(tweak.start)[i] ?? [].concat(tweak.start)[0]]))
  Object.assign(st, tweak.state)
  const { emperor, officials } = st
  const holder = (r) => officials.find((p) => st.roles[p] === r)
  const chancellor = holder('chancellor'), eunuch = holder('eunuch')
  const honest = (p) => !st.traitors.includes(p)
  let hyps = combos(officials, E.traitorCount(n)).map((set) => ({ set, p: 1 }))
  const susp = (p) => { const z = hyps.reduce((a, h) => a + h.p, 0) || 1; return hyps.reduce((a, h) => a + (h.set.includes(p) ? h.p : 0), 0) / z }
  const ranked = (list) => list.map((p) => [p, susp(p) + Math.random() * 1e-6]).sort((a, b) => a[1] - b[1]).map((x) => x[0])
  const drop = (keep) => { hyps = hyps.filter(keep) }

  while (st.phase !== 'over') {
    // morning
    if (st.day >= E.CHECK_DAY && st.checks > 0 && honest(chancellor)) {
      const worked = officials.filter((p) => p !== chancellor && E.gaveYesterday(st, p).length)
      const who = ranked(worked).pop()
      if (who) {
        const lied = E.gaveYesterday(st, who).some((g) => g.sab) // a traitor who gave nothing does not admit it
        E.handle(st, chancellor, { a: 'check', p: who }, ctx)
        if (lied) drop((h) => h.set.includes(who) || h.set.includes(chancellor))
      }
    }
    if (st.day >= E.ACCUSE_DAY) {
      const best = ranked(officials).pop()
      if (susp(best) >= 0.7) { E.handle(st, emperor, { a: 'accuse', p: best }, ctx); break }
    }
    const d = E.autoDecree(st)
    d.watch = ranked(officials).slice(0, 2)
    E.handle(st, emperor, { a: 'decree', ...d }, ctx)
    // the day's work
    officials.forEach((p) => st.jobs[p].slice().forEach((j) => E.handle(st, p, { a: 'work', k: j.k, sab: !honest(p) && Math.random() < habit }, ctx)))
    const { decree, results, sabotaged } = st
    E.handle(st, emperor, { a: 'next' }, host) // the results have been read
    if (st.phase === 'over') break
    // night: traitors agree on a gate
    const raid = E.likelyGate(st), spied = eunuch ? ranked(officials.filter((p) => p !== eunuch)).pop() : null
    if (spied) E.handle(st, eunuch, { a: 'spy', p: spied }, ctx)
    officials.forEach((p) => E.handle(st, p, { a: 'gate', gate: honest(p) ? E.likelyGate(st) : raid }, ctx))
    const news = st.news

    // what the court learns: pass or fail on both tasks, together with whether a raid followed
    const raided = news.kind !== 'quiet'
    hyps.forEach((h) => {
      let full = 1, none = 1
      results.tasks.forEach((t) => {
        const stat = E.CARDS[t.card].stat, bonuses = t.team.map((p) => E.bonus(st.roles[p], stat)), bad = t.team.map((p) => h.set.includes(p)), need = E.needFor(t.team)
        const mixed = chance(bonuses, bad, habit, need), clean = chance(bonuses, bad.map(() => false), 0, need)
        full *= t.pass ? mixed : 1 - mixed
        none *= (1 - habit) ** bad.filter(Boolean).length * (t.pass ? clean : 1 - clean)
      })
      h.p *= raided ? Math.max(0, full - none) : none
    })
    const report = eunuch && honest(eunuch) ? st.reports[st.reports.length - 1] : null
    if (raided && report) {
      const same = report.gate === news.gate
      hyps.forEach((h) => { if (!h.set.includes(eunuch)) h.p *= h.set.includes(report.p) ? (same ? 1 : 0.05) : same ? 1 / 3 : 2 / 3 })
    }
    if (st.history[st.history.length - 1].caught) drop((h) => h.set.some((p) => st.clue.includes(p)))
    if (!hyps.some((h) => h.p > 0)) hyps = combos(officials, E.traitorCount(n)).map((set) => ({ set, p: 1 }))
    E.handle(st, emperor, { a: 'next' }, host) // the night report has been read
  }
  return { winner: st.winner, why: st.why, days: st.day }
}

export function simulate(n, habit, games = 1000, tweak) {
  let court = 0, days = 0
  const why = { caught: 0, wrong: 0, collapse: 0, invasion: 0, survived: 0 }
  for (let i = 0; i < games; i++) {
    const r = play(n, habit, tweak)
    court += r.winner === 'court'; days += r.days; why[r.why] += 1
  }
  return { court: court / games, days: days / games, why }
}

// the traitor picks whichever habit serves them best
export function balance(n, games = 2000, tweak, habits = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1]) {
  return habits.map((habit) => ({ habit, ...simulate(n, habit, games, tweak) })).sort((a, b) => a.court - b.court)[0]
}
