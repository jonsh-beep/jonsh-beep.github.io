import { shuffle } from '../../poker/engine'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Scores, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'quicktap', icon = '⚡', zh = '抢答反应', en = 'Quick Tap', min = 2, max = 12
export const defaults = { rounds: 10 }
const ROUND_MS = 14000, REVEAL_MS = 5000
const EMO = [['🍎', '🍅'], ['😀', '😃'], ['🐶', '🐕'], ['🌕', '🌝'], ['⭐', '🌟'], ['🍊', '🍑'], ['🔵', '🟦'], ['❤️', '🧡'], ['🐱', '🐯'], ['🍋', '🧀']]
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

function makeChallenge() {
  const kind = pick(['odd', 'max', 'math', 'count'])
  if (kind === 'odd') {
    const [a, b] = pick(EMO), n = 20, ans = ri(0, n - 1)
    return { kind, prompt: '找出不一样的那个！', en: 'Find the odd one out!', items: Array.from({ length: n }, (_, i) => (i === ans ? b : a)), answer: ans, cols: 5 }
  }
  if (kind === 'max') {
    const nums = shuffle(Array.from({ length: 40 }, (_, i) => 10 + i * 2 + ri(0, 1))).slice(0, 9)
    return { kind, prompt: '点出最大的数字！', en: 'Tap the biggest number!', items: nums.map(String), answer: nums.indexOf(Math.max(...nums)), cols: 3 }
  }
  if (kind === 'math') {
    const a = ri(6, 19), b = ri(3, 12), op = pick(['+', '-', '×']), v = op === '+' ? a + b : op === '-' ? a - b : (a % 9 + 2) * b
    const x = op === '×' ? (a % 9 + 2) : a
    const opts = new Set([v]); while (opts.size < 4) opts.add(v + pick([-10, -2, -1, 1, 2, 10, 3, -3]))
    const items = shuffle([...opts]).map(String)
    return { kind, prompt: `${x} ${op} ${b} = ?`, en: `${x} ${op} ${b} = ?`, items, answer: items.indexOf(String(v)), cols: 2 }
  }
  const target = pick(['⭐', '🍎', '🐱', '🎈']), n = ri(4, 9)
  const pool = ['⭐', '🍎', '🐱', '🎈'].filter((x) => x !== target), seq = shuffle([...Array(n).fill(target), ...Array.from({ length: ri(8, 12) }, () => pick(pool))])
  const opts = new Set([n]); while (opts.size < 4) opts.add(Math.max(1, n + pick([-2, -1, 1, 2, 3])))
  const items = shuffle([...opts]).map(String)
  return { kind, prompt: `数一数有几个 ${target}？`, en: `How many ${target}?`, items, answer: items.indexOf(String(n)), cols: 2, show: seq.join(' ') }
}

export function create(ids, { rounds = 10 }, ctx) {
  const st = { phase: 'play', round: 0, rounds, order: ids.slice(), scores: Object.fromEntries(ids.map((i) => [i, 0])), ch: null, answers: {}, last: null, deadline: null, t0: 0 }
  start(st, ctx); return st
}
function start(st, ctx) { st.phase = 'play'; st.ch = makeChallenge(); st.answers = {}; st.last = null; st.t0 = Date.now() + 1500; st.deadline = Date.now() + ROUND_MS; ctx?.timer('t', ROUND_MS) }
function reveal(st, ctx) {
  const right = Object.entries(st.answers).filter(([, a]) => a.i === st.ch.answer).sort((a, b) => a[1].ms - b[1].ms)
  const gain = Object.fromEntries(st.order.map((i) => [i, 0]))
  right.forEach(([pid], k) => { const g = k === 0 ? 3 : k === 1 ? 2 : 1; gain[pid] = g; st.scores[pid] += g })
  st.last = { answer: st.ch.answer, order: right.map(([pid, a]) => ({ pid, ms: a.ms })), wrong: Object.entries(st.answers).filter(([, a]) => a.i !== st.ch.answer).map(([p]) => p), gain }
  st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS; ctx?.timer('t', REVEAL_MS)
}
function next(st, ctx) { if (st.round + 1 >= st.rounds) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null) } else { st.round++; start(st, ctx) } }
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'play') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (m.a === 'tap' && st.phase === 'play') {
    if (!st.order.includes(pid) || st.answers[pid]) return null
    const i = Number(m.i); if (!(i >= 0 && i < st.ch.items.length)) return 'bad'
    st.answers[pid] = { i, ms: Math.max(0, Date.now() - st.t0) }
    if (st.order.every((p) => st.answers[p])) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'play') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export const pub = (st) => ({ phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, deadline: st.deadline, answered: Object.keys(st.answers), ch: st.phase === 'over' ? null : { kind: st.ch.kind, prompt: st.ch.prompt, en: st.ch.en, items: st.ch.items, cols: st.ch.cols, show: st.ch.show }, last: st.last, startAt: st.t0 })
export const priv = (st, pid) => (st.order.includes(pid) ? { picked: st.answers[pid]?.i ?? null } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">回合 / Rounds</div><div className="flex gap-2">{[5, 10, 15].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="玩法 How">每回合电视和手机同时出现一道小挑战：找不同、最大数字、心算、数数。 / Each round a mini challenge appears: odd one out, biggest number, quick math, counting.</R>
    <R k="抢答 Race">越快答对越高分：第 1 名 +3、第 2 名 +2、其他答对 +1。每人只能点一次，点错不得分！ / Fastest correct +3, second +2, others +1. One tap only – wrong = 0!</R>
  </RulesBox>
}
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const c = u.ch, mine = u.last?.gain[me.pid]
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex"><div className="cute text-xl">{u.round + 1}/{u.rounds}</div><div className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</div></div>
      {c && <div className="cute text-2xl text-center">{t(c.prompt, c.en)}</div>}
      {c?.show && <div className="text-3xl text-center tracking-widest break-all">{c.show}</div>}
      {c && <div className={`grid gap-2 ${c.cols === 5 ? 'grid-cols-5' : c.cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {c.items.map((x, i) => {
          const good = u.last && i === u.last.answer, mineP = m.picked === i
          return <button key={i} disabled={u.phase !== 'play' || m.picked != null} onClick={() => send({ a: 'tap', i })} className={`rounded-2xl py-3 text-3xl font-black border-4 ${good ? 'bg-emerald-400/40 border-emerald-300' : mineP ? 'bg-amber-400 text-[#35165f] border-white' : 'bg-white/15 border-transparent'}`}>{x}</button>
        })}
      </div>}
      {u.phase === 'play' && m.picked != null && <div className="text-center text-emerald-300 font-black">{t('已提交！等待其他人…', 'Locked! Waiting…')}</div>}
      {u.phase === 'reveal' && <div className="text-center cute text-3xl pop text-amber-300">{mine ? `+${mine}` : t('没得分', 'No points')}</div>}
      <Scores order={u.order} scores={u.scores} players={pub.players} />
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), c = u.ch
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>⚡ {u.round + 1}/{u.rounds}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.phase === 'play' ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    {c && <div className="absolute cute text-5xl text-center" style={{ left: 40, width: 860, top: 120 }}>{t(c.prompt, c.en)}</div>}
    {c?.show && <div className="absolute text-5xl text-center tracking-widest" style={{ left: 40, width: 860, top: 210 }}>{c.show}</div>}
    {c && <div className={`absolute grid gap-3 ${c.cols === 5 ? 'grid-cols-5' : c.cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} style={{ left: 140, width: 660, top: c.show ? 310 : 220 }}>
      {c.items.map((x, i) => <div key={i} className={`rounded-2xl text-center py-2 cute ${c.cols === 5 ? 'text-5xl' : 'text-5xl'} border-4 ${u.last && i === u.last.answer ? 'bg-emerald-400/50 border-emerald-300 pop' : 'bg-white/15 border-white/20'}`}>{x}</div>)}
    </div>}
    {u.phase === 'play' && <div className="absolute text-center cute text-3xl opacity-80" style={{ left: 40, width: 860, top: 660 }}>🙋 {u.answered.length}/{u.order.length}</div>}
    {u.phase === 'reveal' && u.last && <div className="absolute text-center cute text-2xl" style={{ left: 40, width: 860, top: 640 }}>{u.last.order.map((o, k) => <span key={o.pid} className="mx-2">{['🥇', '🥈', '🥉'][k] || '✔'}<Avatar a={by[o.pid]?.avatar} size="1.3em" />{name(o.pid)} {(o.ms / 1000).toFixed(1)}s</span>)}</div>}
    {u.phase === 'over' && <div className="absolute cute text-5xl text-amber-300 text-center pop" style={{ left: 40, width: 860, top: 300 }}>🎉 {t('游戏结束', 'Game over')}</div>}
    <TVPanel><Scores tv order={u.order} scores={u.scores} players={v.players} gain={u.last?.gain} /></TVPanel>
  </>
}
