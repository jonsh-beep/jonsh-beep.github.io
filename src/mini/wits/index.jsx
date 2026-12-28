import { MORE_NUMBERS } from '../../data/moreQuestions'
import { fresh } from '../fresh'
import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R, Who } from '../ui'
import { UNIT_EN } from '../../data/english/prompts'

export const id = 'wits', icon = '🎰', zh = '估价大王', en = 'Wits & Wagers', min = 3, max = 12
export const defaults = { rounds: 8 }
const GUESS_MS = 40000, BET_MS = 35000, REVEAL_MS = 10000
// [中文, English, 单位/unit, 答案/answer]
export const QS = [
  ['珠穆朗玛峰有多高？', 'How tall is Mount Everest?', '米 m', 8849], ['一副完整扑克牌（含大小王）有多少张？', 'Cards in a deck with 2 jokers?', '张', 54], ['成年人体有多少块骨头？', 'Bones in an adult human body?', '块', 206],
  ['光在真空中每秒走多少公里？', 'Speed of light in km per second?', '公里/秒 km/s', 299792], ['地球赤道周长是多少？', 'Circumference of Earth at the equator?', '公里 km', 40075], ['一年有多少个小时（365天）？', 'Hours in a 365-day year?', '小时', 8760],
  ['钢琴有多少个琴键？', 'Keys on a standard piano?', '个', 88], ['国际象棋棋盘有多少个格子？', 'Squares on a chess board?', '格', 64], ['联合国有多少个会员国？', 'UN member states?', '个', 193],
  ['月球到地球平均距离是多少？', 'Average Earth–Moon distance?', '公里 km', 384400], ['迪拜哈利法塔有多高？', 'Height of the Burj Khalifa?', '米 m', 828], ['上海中心大厦有多高？', 'Height of Shanghai Tower?', '米 m', 632],
  ['吉萨大金字塔的原始高度约多少？', 'Original height of the Great Pyramid?', '米 m', 147], ['自由女神像（不含基座）有多高？', 'Statue of Liberty height without pedestal?', '米 m', 46], ['成年人体内约有多少升血液？', 'Litres of blood in an adult?', '升 L', 5],
  ['中国长城（含各朝代）总长约多少公里？', 'Total length of the Great Wall (all dynasties)?', '公里 km', 21196], ['一光年约等于多少万亿公里？', 'One light-year in trillion km?', '万亿公里', 9.46], ['标准足球场（国际比赛）长度约多少米？', 'Typical pitch length for international matches?', '米 m', 105],
  ['地球上有多少个大洲（按七大洲算）？', 'Continents on Earth?', '个', 7], ['一副麻将（标准）有多少张牌？', 'Tiles in a standard mahjong set?', '张', 144], ['成年人一般有多少颗恒牙（不含智齿）？', 'Adult permanent teeth without wisdom teeth?', '颗', 28],
  ['太阳到地球平均距离约多少百万公里？', 'Earth–Sun distance in million km?', '百万公里', 150], ['一个标准乒乓球直径是多少毫米？', 'Diameter of a ping-pong ball in mm?', '毫米 mm', 40], ['世界人口约有多少亿（2022年底突破）？', 'World population in hundred millions (passed late 2022)?', '亿 (×100 million)', 80],
  ['一年中有多少个周？（约，整数）', 'Weeks in a year (rounded)?', '周', 52], ['标准魔方六个面一共有多少个色块？', 'Stickers on a standard Rubik’s cube (all faces)?', '个', 54], ['人类DNA有多少对染色体？', 'Chromosome pairs in humans?', '对', 23], ...MORE_NUMBERS,
]
const rnd2 = (x) => Math.round(x * 100) / 100

export function create(ids, { rounds = 8 }, ctx) {
  const st = { order: ids.slice(), scores: Object.fromEntries(ids.map((p) => [p, 0])), rounds, round: 0, qs: fresh('wits', QS.map((_, i) => i), rounds, (i) => QS[i][0]), phase: 'guess', guesses: {}, bets: {}, board: [], res: null, deadline: null, winner: null }
  startRound(st, ctx); return st
}
function startRound(st, ctx) { st.q = QS[st.qs[st.round]]; st.guesses = {}; st.bets = {}; st.board = []; st.res = null; st.phase = 'guess'; st.deadline = Date.now() + GUESS_MS; ctx?.timer('t', GUESS_MS) }
function toBet(st, ctx) {
  const by = {}; Object.entries(st.guesses).forEach(([p, g]) => { (by[g] ||= []).push(p) })
  const vals = Object.keys(by).map(Number).sort((a, b) => a - b), m = vals.length, mid = (m + 1) / 2
  st.board = [{ idx: 0, low: true, pids: [], payout: 6 }, ...vals.map((v, i) => ({ idx: i + 1, value: v, pids: by[v], payout: Math.min(5, 2 + Math.floor(Math.abs(i + 1 - mid))) }))]
  st.phase = 'bet'; st.deadline = Date.now() + BET_MS; ctx?.timer('t', BET_MS)
}
function reveal(st, ctx) {
  const ans = st.q[3], ok = st.board.filter((s) => !s.low && s.value <= ans), win = ok.length ? ok[ok.length - 1] : st.board[0]
  const gain = Object.fromEntries(st.order.map((p) => [p, 0]))
  Object.entries(st.bets).forEach(([p, slots]) => slots.forEach((s) => { gain[p] += s === win.idx ? win.payout : -1 }))
  win.pids.forEach((p) => { gain[p] += 3 })
  st.order.forEach((p) => { st.scores[p] += gain[p] })
  st.res = { answer: ans, win: win.idx, gain }; st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS; ctx?.timer('t', REVEAL_MS)
}
function next(st, ctx) {
  if (st.round + 1 >= st.rounds || st.round + 1 >= st.qs.length) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null); const top = Math.max(...st.order.map((p) => st.scores[p])); st.winner = st.order.filter((p) => st.scores[p] === top); return }
  st.round++
  startRound(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'guess') toBet(st, ctx); else if (st.phase === 'bet') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (m.a === 'guess' && st.phase === 'guess') {
    const n = Number(m.n); if (!Number.isFinite(n) || Math.abs(n) > 1e12) return 'bad number'
    if (st.guesses[pid] !== undefined) return null
    st.guesses[pid] = rnd2(n); if (st.order.every((p) => st.guesses[p] !== undefined)) toBet(st, ctx)
  } else if (m.a === 'bet' && st.phase === 'bet') {
    if (st.bets[pid]) return null
    const slots = (Array.isArray(m.slots) ? m.slots : []).map(Number).slice(0, 2)
    if (slots.some((s) => !st.board.some((b) => b.idx === s))) return 'bad slot'
    st.bets[pid] = slots; if (st.order.every((p) => st.bets[p])) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'guess') toBet(st, ctx); else if (st.phase === 'bet') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export const pub = (st) => ({
  phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, deadline: st.deadline, winner: st.winner,
  q: st.phase === 'over' ? null : { zh: st.q[0], en: st.q[1], unit: st.q[2] }, answered: Object.keys(st.guesses), betted: Object.keys(st.bets), board: st.board,
  bets: st.phase === 'reveal' || st.phase === 'over' ? st.bets : null, res: st.res,
})
export const priv = (st, pid) => (st.order.includes(pid) ? { guess: st.guesses[pid] ?? null, bet: st.bets[pid] || null } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">题数 / Questions</div><div className="flex gap-2">{[6, 8, 12, 16].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="估数 Guess">每题是一个没人确定答案的数字题。先各自写下你的最佳估计。 / Each question has a number nobody really knows. First type your best guess.</R>
    <R k="下注 Bet">电视把所有答案从小到大排成赌桌。选你认为「最接近但不超过」正确答案的人下注（最多押 2 个筹码，可以押自己）。 / Guesses are sorted like a betting mat. Bet (up to 2 chips) on the guess you think is closest WITHOUT going over – even a friend's.</R>
    <R k="赔率 Odds">越靠两边赔率越高（2–5 倍）；如果所有答案都高于正确答案，则「全部太高」赢，赔 6 倍。押错每个筹码 -1。 / Edge slots pay more (2–5×). If every guess is too high, the "all too high" slot wins at 6×. Wrong chip = −1.</R>
    <R k="奖励 Bonus">答案被选中的人额外 +3 分，所以不是学霸也能赢！ / The owner of the winning guess gets +3 as well.</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [txt, setTxt] = useState(''), [sel, setSel] = useState([])
  // a number typed or a chip picked for the last question does not carry over
  const asked = u.phase === 'over' ? 'over' : u.round
  const [qAt, setQAt] = useState(asked)
  if (qAt !== asked) { setQAt(asked); setTxt(''); setSel([]) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const head = <div className="flex items-center"><span className="cute text-xl">🎰 {u.round + 1}/{u.rounds}</span><span className="ml-3">⭐ {u.scores[me.pid]}</span><span className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div>
  if (u.phase === 'over') return <div className="flex-1 flex items-center justify-center cute text-3xl text-center p-6">🏆 {u.winner.map((p) => by[p]?.name).join('、')}</div>
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">{head}
      <div className="rounded-2xl bg-white/10 p-3 text-center cute text-xl">{t(u.q.zh, u.q.en)}<div className="text-sm opacity-70 mt-1">{t(u.q.unit, UNIT_EN[u.q.unit] ?? u.q.unit)}</div></div>
      {u.phase === 'guess' && (m.guess !== null ? <div className="text-center cute text-2xl mt-4">✅ {m.guess}<div className="text-sm opacity-70">{t('等待其他人…', 'Waiting…')}</div></div> : <><input value={txt} onChange={(e) => setTxt(e.target.value)} inputMode="decimal" placeholder={t('输入你的估计', 'Your guess')} className="rounded-2xl px-4 py-3 text-xl text-slate-900 text-center" /><button disabled={txt === '' || !Number.isFinite(Number(txt))} onClick={() => send({ a: 'guess', n: Number(txt) })} className="btn rounded-2xl py-3 bg-emerald-500 font-black disabled:opacity-40">{t('提交', 'Submit')}</button></>)}
      {u.phase === 'bet' && (m.bet ? <div className="text-center cute text-xl mt-4">🎰 {t('已下注', 'Bets placed')} ({m.bet.length})</div> : <>
        <div className="text-sm opacity-80 text-center">{t('点选你相信的答案（最多 2 次，可重复点同一个加倍）', 'Tap the guess you trust (up to 2 chips, same slot twice = double)')}</div>
        {u.board.map((s) => <button key={s.idx} onClick={() => setSel((a) => (a.length < 2 ? [...a, s.idx] : [s.idx]))} className={`rounded-2xl px-3 py-2 text-left flex items-center gap-2 ${sel.includes(s.idx) ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}><span className="font-black text-lg w-24">{s.low ? t('全部太高', 'All too high') : s.value}</span><span className="flex-1 text-sm truncate">{s.pids.map((p) => <span key={p} className="mr-1"><Who p={by[p]} /></span>)}</span><span className="font-black">{s.payout}:1{sel.filter((x) => x === s.idx).length ? ' ×' + sel.filter((x) => x === s.idx).length : ''}</span></button>)}
        <button onClick={() => { send({ a: 'bet', slots: sel }); setSel([]) }} className="btn rounded-2xl py-3 bg-emerald-500 font-black">{sel.length ? t('确认下注', 'Place bets') : t('不下注', 'Skip betting')}</button></>)}
      {u.phase === 'reveal' && u.res && <div className="text-center mt-2"><div className="text-sm opacity-70">{t('正确答案', 'Answer')}</div><div className="cute text-4xl text-amber-300">{u.res.answer}</div><div className="cute text-2xl mt-2">{u.res.gain[me.pid] >= 0 ? '+' : ''}{u.res.gain[me.pid]}</div></div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), res = u.res
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66 }}>🎰 {u.round + 1}/{u.rounds} · <span className="text-amber-300 text-2xl">⏱ {secs(u.deadline)}s</span> · {u.phase === 'guess' ? t('写下你的估计', 'Guess!') : u.phase === 'bet' ? t('押注时间', 'Place your bets') : u.phase === 'reveal' ? t('揭晓', 'Reveal') : ''}</div>
    {u.q && <div className="absolute rounded-[2rem] bg-white/15 text-center px-6 py-5 border-2 border-white/20" style={{ left: 40, top: 120, width: 860 }}><div className="cute text-4xl leading-snug">{t(u.q.zh, u.q.en)}</div><div className="opacity-70 mt-1">{t(u.q.unit, UNIT_EN[u.q.unit] ?? u.q.unit)}</div>{res && <div className="cute text-6xl text-amber-300 mt-2">{res.answer}</div>}</div>}
    {u.phase === 'guess' && <div className="absolute flex gap-3 flex-wrap justify-center" style={{ left: 40, top: 330, width: 860 }}>{u.order.map((p) => <div key={p} className={`rounded-2xl px-4 py-3 text-center border-4 ${u.answered.includes(p) ? 'border-emerald-300 bg-emerald-400/20' : 'border-white/15 bg-white/10'}`}><div className="text-4xl"><Avatar a={by[p]?.avatar} size="1.3em" /></div><div className="font-black">{name(p)}</div><div>{u.answered.includes(p) ? '✅' : '✍️'}</div></div>)}</div>}
    {(u.phase === 'bet' || u.phase === 'reveal') && <div className="absolute flex gap-2 items-end" style={{ left: 40, top: 300, width: 860 }}>
      {u.board.map((s) => { const win = res && s.idx === res.win; const bettors = u.bets ? Object.entries(u.bets).flatMap(([p, sl]) => sl.filter((x) => x === s.idx).map(() => p)) : []; return (
        <div key={s.idx} className={`flex-1 rounded-2xl text-center p-2 border-4 min-w-0 ${win ? 'border-amber-300 bg-amber-300/25 bob' : 'border-white/15 bg-white/10'}`} style={{ minHeight: 230 }}>
          <div className="cute text-3xl text-amber-300">{s.payout}:1</div><div className="font-black text-xl break-all">{s.low ? t('全部太高', 'All too high') : s.value}</div>
          <div className="text-2xl">{s.pids.map((p) => <Avatar key={p} a={by[p]?.avatar} size="1.3em" />)}</div><div className="text-xs opacity-80 truncate">{s.pids.map((p) => name(p)).join(' ')}</div>
          <div className="text-xl mt-1">{bettors.map((p) => <Avatar key={p} a={by[p]?.avatar} size="1.3em" />)}</div>
        </div>) })}</div>}
    <TVPanel><div className="cute text-2xl mb-2">⭐ {t('积分', 'Scores')}</div>{[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="text-lg"><Avatar a={by[p]?.avatar} size="1.3em" />{name(p)}{u.betted.includes(p) && u.phase === 'bet' ? ' 🎰' : ''}{res && res.gain[p] ? <span className={res.gain[p] > 0 ? 'text-emerald-300' : 'text-rose-300'}> {res.gain[p] > 0 ? '+' : ''}{res.gain[p]}</span> : null}<b className="float-right">{u.scores[p]}</b></div>)}{u.phase === 'over' && <div className="cute text-3xl mt-3 text-amber-300">🏆 {u.winner.map((p) => name(p)).join('、')}</div>}</TVPanel>
  </>
}
