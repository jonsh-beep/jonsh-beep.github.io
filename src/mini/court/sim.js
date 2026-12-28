// Plays whole games between computer players on the real rules, to check neither side has it too easy.
// The simulated court is as sharp as a table can be: everybody says what they gave (the totals are read out, so
// a traitor cannot lie about it for long), and the loyal officials reason together from that, the raids, the
// eunuch's reports and any captured messenger. A real table does worse. The traitor works for the enemy
// `habit` of the time.
import * as E from './engine'

const any = (l) => l[Math.floor(Math.random() * l.length)]
const combos = (list, k) => (k === 0 ? [[]] : list.flatMap((x, i) => combos(list.slice(i + 1), k - 1).map((y) => [x, ...y])))

export function play(n, habit, tweak = {}) {
  const ids = Array.from({ length: n }, (_, i) => 'p' + i), ctx = { timer() {}, bot: () => true }, host = { ...ctx, isHost: true }
  const st = E.create(ids, {}, ctx)
  if (tweak.start) st.stats = Object.fromEntries(E.STATS.map((s, i) => [s, [].concat(tweak.start)[i] ?? [].concat(tweak.start)[0]]))
  Object.assign(st, tweak.state)
  const { officials } = st, sure = tweak.sure ?? 0.75, lock = tweak.lock ?? 0.45
  const holder = (r) => officials.find((p) => st.roles[p] === r)
  const eunuch = holder('eunuch')
  const honest = (p) => !st.traitors.includes(p)
  let hyps = combos(officials, E.traitorCount(n)).map((set) => ({ set, p: 1 }))
  const susp = (p) => { const z = hyps.reduce((a, h) => a + h.p, 0) || 1; return hyps.reduce((a, h) => a + (h.set.includes(p) ? h.p : 0), 0) / z }
  const ranked = (list) => list.map((p) => [p, susp(p) + Math.random() * 1e-6]).sort((a, b) => a[1] - b[1]).map((x) => x[0])
  const drop = (keep) => { hyps = hyps.filter(keep) }

  while (st.phase !== 'over') {
    // morning: whoever is on duty writes the decree, and the table votes on it
    while (st.phase === 'court') {
      const duty = E.dutyOf(st), d = E.autoDecree(st), count = E.watchFor(st.bulletin)
      const trusted = ranked(officials)
      d.watch = honest(duty) ? trusted.slice(0, count) : [duty, ...trusted.filter((p) => p !== duty)].slice(0, count)
      E.handle(st, duty, { a: 'decree', ...d }, ctx)
      const worst = ranked(officials).pop(), score = susp(worst)
      officials.forEach((p) => {
        if (st.phase !== 'vote') return
        const loyal = honest(p)
        E.handle(st, p, {
          a: 'vote',
          ok: !(loyal && score > 0.6 && st.draft.watch.includes(worst)),
          jail: loyal && st.day >= E.JAIL_DAY && score >= lock && worst !== st.lastJailed && worst !== p ? worst : null,
          convict: loyal && st.day >= E.accuseDay(n) && score >= sure && worst !== p ? worst : null,
        }, ctx)
      })
    }
    if (st.phase === 'over') break
    // the day's work
    officials.forEach((p) => st.jobs[p].slice().forEach((j) => E.handle(st, p, { a: 'work', k: j.k, sab: !honest(p) && Math.random() < habit }, ctx)))
    const given = st.truth[st.truth.length - 1].given
    E.handle(st, officials[0], { a: 'next' }, host) // the results have been read
    if (st.phase === 'over') break
    // night: traitors agree on a gate
    const raid = E.likelyGate(st), up = E.free(st)
    const spied = up.includes(eunuch) ? ranked(officials.filter((p) => p !== eunuch)).pop() : null
    const framer = st.traitors.find((p) => !honest(p))
    if (!st.framed && st.day >= 2 && Math.random() < 0.2) {
      const target = ranked(officials.filter((p) => honest(p) && st.jobs[p].length))[0]
      if (target) E.handle(st, framer, { a: 'frame', p: target }, ctx)
    }
    if (spied) E.handle(st, eunuch, { a: 'spy', p: spied }, ctx)
    up.forEach((p) => E.handle(st, p, { a: 'gate', gate: honest(p) ? E.likelyGate(st) : raid }, ctx))
    const news = st.news

    // what the court learns: what each person gave, and whether a raid followed
    const raided = news.kind !== 'quiet'
    const values = officials.flatMap((p) => given[p].map((g) => ({ p, v: g.v, b: E.bonus(st.roles[p], E.CARDS[g.card].stat) })))
    hyps.forEach((h) => {
      let clean = 1
      values.forEach(({ p, v, b }) => {
        const fair = v - b >= 0 && v - b <= 3 ? 0.25 : 0
        if (!h.set.includes(p)) { h.p *= fair; return }
        const nothing = v === b ? habit : 0, total = nothing + (1 - habit) * fair
        h.p *= total
        clean *= total ? 1 - nothing / total : 0
      })
      h.p *= raided ? 1 - clean : clean
    })
    const report = eunuch && honest(eunuch) ? st.reports.find((r) => r.day === st.day) : null
    if (raided && report) {
      const same = report.gate === news.gate
      hyps.forEach((h) => { if (!h.set.includes(eunuch)) h.p *= h.set.includes(report.p) ? (same ? 1 : 0.05) : same ? 1 / 3 : 2 / 3 })
    }
    if (st.history[st.history.length - 1].caught) drop((h) => h.set.some((p) => st.clue.includes(p)))
    if (!hyps.some((h) => h.p > 0)) hyps = combos(officials, E.traitorCount(n)).map((set) => ({ set, p: 1 }))
    E.handle(st, officials[0], { a: 'next' }, host) // the night report has been read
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
