import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'
import { note, forTV, forMe } from '../money'
import { MoneyTable, MyMoney } from '../MoneyUI'

export const id = 'stock', icon = '📈', zh = '内幕股神', en = 'Insider Stock Market', min = 3, max = 10
export const defaults = { rounds: 5, secs: 60 }
export const STOCKS = [
  { id: 'tea', icon: '🧋', zh: '奶茶控股', en: 'Milk Tea Holdings', color: '#f59e0b' }, { id: 'ai', icon: '🤖', zh: 'AI摸鱼', en: 'AI Slacking', color: '#38bdf8' },
  { id: 'bbq', icon: '🍢', zh: '元宇宙烧烤', en: 'Meta BBQ', color: '#fb7185' }, { id: 'chip', icon: '💾', zh: '打工人芯片', en: 'Worker Chips', color: '#a78bfa' }, { id: 'home', icon: '🏠', zh: '躺平地产', en: 'Lie-Flat Realty', color: '#34d399' },
]
const RES_MS = 9000, START_CASH = 1000, LIMIT = 10
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const sgn = () => (Math.random() < 0.5 ? -1 : 1)

export function create(ids, { rounds = 5, secs: s = 60 }, ctx) {
  const prices = Object.fromEntries(STOCKS.map((x) => [x.id, 80 + Math.floor(Math.random() * 41)]))
  const st = { order: ids.slice(), rounds, secs: s, round: 0, prices, history: Object.fromEntries(STOCKS.map((x) => [x.id, [prices[x.id]]])), cash: Object.fromEntries(ids.map((p) => [p, START_CASH])), hold: Object.fromEntries(ids.map((p) => [p, Object.fromEntries(STOCKS.map((x) => [x.id, 0]))])), phase: 'trade', winner: null, res: null, deadline: null }
  startRound(st, ctx); return st
}
function startRound(st, ctx) {
  const big = shuffle(STOCKS.map((x) => x.id)).slice(0, 2)
  st.truth = Object.fromEntries(STOCKS.map((x) => [x.id, big.includes(x.id) ? sgn() * pick([25, 30, 40]) : sgn() * pick([4, 8])]))
  const nf = Math.min(2, Math.max(1, Math.floor(st.order.length / 3))), fakers = shuffle(st.order).slice(0, nf)
  st.fakers = fakers; st.tips = {}
  st.order.forEach((p) => {
    const sid = Math.random() < 0.75 ? pick(big) : pick(STOCKS).id, real = st.truth[sid]
    st.tips[p] = { s: sid, pct: fakers.includes(p) ? -Math.sign(real) * Math.max(8, Math.abs(real)) : real, fake: fakers.includes(p) }
  })
  st.phase = 'trade'; st.res = null; st.deadline = Date.now() + st.secs * 1000; ctx?.timer('t', st.secs * 1000)
}
const net = (st, p) => st.cash[p] + STOCKS.reduce((a, x) => a + st.hold[p][x.id] * st.prices[x.id], 0)
function close(st, ctx) {
  STOCKS.forEach((x) => {
    const was = st.prices[x.id], pct = st.truth[x.id]
    st.prices[x.id] = Math.max(10, Math.round(was * (1 + pct / 100))); st.history[x.id].push(st.prices[x.id])
    st.order.forEach((p) => { const n = st.hold[p][x.id]; if (n) note(st, st.round + 1, p, n * (st.prices[x.id] - was), [`${x.zh} ${pc(pct)}（${n < 0 ? '空' : '持'} ${Math.abs(n)} 股）`, `${x.en} ${pc(pct)} (${n < 0 ? 'short' : 'own'} ${Math.abs(n)})`], { mine: true }) })
  })
  const now = Object.fromEntries(st.order.map((p) => [p, Math.round(net(st, p))]))
  // the TV gets each player's result for the day, never which shares made it
  st.order.forEach((p) => note(st, st.round + 1, p, now[p] - (st.board?.[p] ?? START_CASH), ['当天盈亏', 'Day result'], { day: true }))
  st.board = now
  st.res = { pct: { ...st.truth }, fakers: st.fakers.slice(), net: now }
  st.phase = 'result'; st.deadline = Date.now() + RES_MS; ctx?.timer('t', RES_MS)
}
function next(st, ctx) {
  st.round++
  if (st.round >= st.rounds) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null); const top = Math.max(...st.order.map((p) => net(st, p))); st.winner = st.order.filter((p) => net(st, p) === top); return }
  startRound(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'trade') close(st, ctx); else if (st.phase === 'result') next(st, ctx); return null }
  if (m.a !== 'trade' || st.phase !== 'trade' || !st.order.includes(pid)) return null
  const s = m.s, d = Number(m.d); if (!(s in st.prices) || ![1, -1, 5, -5].includes(d)) return 'bad trade'
  const pos = st.hold[pid][s] + d; if (pos > 30 || pos < -LIMIT) return 'position limit'
  const cost = st.prices[s] * d; if (d > 0 && cost > st.cash[pid]) return 'not enough cash'
  st.cash[pid] -= cost; st.hold[pid][s] = pos
  const x = STOCKS.find((k) => k.id === s)
  note(st, st.round + 1, pid, -cost, [`${d > 0 ? '买入' : '卖出'} ${x.zh} ${Math.abs(d)} 股`, `${d > 0 ? 'Bought' : 'Sold'} ${Math.abs(d)} ${x.en}`], { mine: true, flow: true })
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'trade') close(st, ctx); else if (st.phase === 'result') next(st, ctx) }
export const pub = (st) => ({
  phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, prices: st.prices, history: st.history, deadline: st.deadline, winner: st.winner,
  board: st.board || Object.fromEntries(st.order.map((p) => [p, START_CASH])), book: forTV(st).filter((e) => e.day),
  res: st.phase === 'trade' ? null : st.res, net: st.phase === 'trade' ? null : Object.fromEntries(st.order.map((p) => [p, Math.round(net(st, p))])),
})
export const priv = (st, pid) => (st.order.includes(pid) ? { cash: st.cash[pid], hold: st.hold[pid], tip: st.tips ? { s: st.tips[pid].s, pct: st.tips[pid].pct } : null, net: Math.round(net(st, pid)), book: forMe(st, pid).filter((e) => !e.day) } : null)

export function Settings({ settings, set }) {
  return <div className="flex flex-col gap-1"><div className="font-bold">交易日 / Days</div><div className="flex gap-2">{[3, 5, 7].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    <div className="font-bold mt-1">开市时间 / Market secs</div><div className="flex gap-2">{[45, 60, 90].map((n) => <button key={n} onClick={() => set({ secs: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.secs === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}s</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="内幕消息 Tips">每天开市前，每人手机上收到一条只有自己知道的内幕：「某股票下一轮将涨/跌多少 %」。但 1–2 个人拿到的是假消息！ / Each day everyone gets a PRIVATE tip about one stock. But 1–2 players secretly got fake news!</R>
    <R k="交易 Trade">开市钟声响起前，买入、卖出或做空（最多空 10 股）。你可以当面跟朋友交换情报——也可以骗他们。 / Buy, sell or short before the bell. Trade info out loud – or lie.</R>
    <R k="收盘 Close">钟声响后真实涨跌揭晓，所有人资产重新估值，假消息的人也会被揭穿。 / At the bell the real moves are revealed and everyone's net worth updates.</R>
    <R k="胜负 Win">最后一天结束，总资产（现金 + 股票）最多的人获胜！ / Highest net worth after the last day wins.</R>
  </RulesBox>
}
const Spark = ({ h, color, w = 160, ht = 60 }) => { const lo = Math.min(...h), hi = Math.max(...h), r = hi - lo || 1; const pts = h.map((x, i) => `${(i / Math.max(1, h.length - 1)) * w},${ht - ((x - lo) / r) * (ht - 8) - 4}`).join(' '); return <svg width={w} height={ht}><polyline points={pts} fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />{h.length > 0 && <circle cx={w} cy={+pts.split(' ').pop().split(',')[1]} r="5" fill={color} />}</svg> }
const pc = (x) => `${x > 0 ? '+' : ''}${x}%`

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [peek, setPeek] = useState(false)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  if (u.phase === 'over') return <div className="flex-1 flex flex-col items-center justify-center text-center p-6 cute text-3xl">🏆 {u.winner.map((p) => by[p]?.name).join('、')}<div className="text-lg mt-2">💼 {m.net}</div></div>
  const tip = m.tip && STOCKS.find((x) => x.id === m.tip.s)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex items-center"><span className="cute text-lg">📈 {u.round + 1}/{u.rounds}</span><span className="ml-2 font-black">💵 {m.cash}</span><span className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div>
      <button onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)} onContextMenu={(e) => e.preventDefault()} className="rounded-2xl bg-indigo-500/40 border-2 border-indigo-300 p-3 text-center touch-none">
        {peek && tip ? <div className="cute text-lg">🔒 {t(tip.zh, tip.en)} {t('下一轮', 'next:')} <b className={m.tip.pct > 0 ? 'text-emerald-300' : 'text-rose-300'}>{pc(m.tip.pct)}</b></div> : <div className="cute">🔒 {t('按住查看你的内幕消息', 'Hold to read your insider tip')}</div>}</button>
      {u.phase === 'result' && u.res && <div className="rounded-2xl bg-white/10 p-2 text-sm text-center">{u.res.fakers.includes(me.pid) ? t('你拿到的是假消息哈哈', 'Yours was FAKE news 😈') : t('你的消息是真的', 'Your tip was real')} · 💼 {m.net}</div>}
      {STOCKS.map((x) => <div key={x.id} className="rounded-2xl bg-white/10 p-2 flex items-center gap-2">
        <Sprite name={'sx-' + x.id} size={48} /><div className="flex-1 min-w-0"><div className="font-black truncate">{t(x.zh, x.en)}</div><div className="text-sm">{u.prices[x.id]} · {t('持仓', 'Own')} <b className={m.hold[x.id] < 0 ? 'text-rose-300' : ''}>{m.hold[x.id]}</b></div></div>
        {u.phase === 'trade' && <div className="grid grid-cols-4 gap-1 text-sm font-black">{[-5, -1, 1, 5].map((d) => <button key={d} onClick={() => send({ a: 'trade', s: x.id, d })} className={`rounded-lg px-2 py-2 ${d > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}>{d > 0 ? '+' : ''}{d}</button>)}</div>}</div>)}
      <div className="text-xs opacity-70 text-center">{t('负数 = 做空（价格下跌时赚钱）', 'Negative = short (profit when price falls)')}</div>
      <MyMoney book={m.book} t={t} label={(r) => t(`第${r}天`, `Day ${r}`)} />
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), res = u.res
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66 }}>📈 {t('第', 'Day ')}{u.round + 1}/{u.rounds}{t('天', '')} · {u.phase === 'trade' ? <><span className="text-amber-300">🔔 {secs(u.deadline)}s</span> {t('交易中！快打听内幕！', 'Trade! Swap tips!')}</> : u.phase === 'result' ? t('收盘！', 'Market closed!') : t('终局', 'Final')}</div>
    <div className="absolute grid gap-3" style={{ left: 40, top: 120, width: 860, gridTemplateColumns: '1fr 1fr' }}>
      {STOCKS.map((x) => { const p = res ? res.pct[x.id] : null; return <div key={x.id} className="rounded-3xl bg-slate-900/60 border-4 p-3 flex items-center gap-3" style={{ borderColor: x.color + (p === null ? '55' : 'cc') }}>
        <Sprite name={'sx-' + x.id} size={104} /><div className="flex-1 min-w-0"><div className="cute text-2xl truncate">{t(x.zh, x.en)}</div><div className="cute text-4xl" style={{ color: x.color }}>{u.prices[x.id]}</div>{p !== null && <div className={`cute text-2xl ${p > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{p > 0 ? '▲' : '▼'} {pc(p)}</div>}</div><Spark h={u.history[x.id]} color={x.color} /></div> })}
      <div className="rounded-3xl bg-white/10 p-3 text-center flex items-center justify-center cute text-2xl">{u.phase === 'trade' ? t('🔒 每个人都有一条内幕…但有人拿到的是假消息！', '🔒 Everyone has a tip… some are FAKE!') : res ? <>😈 {t('假消息', 'Fake news')}: {res.fakers.map((p) => <span key={p} className="ml-2"><Avatar a={by[p]?.avatar} size="1.3em" />{name(p)}</span>)}</> : ''}</div>
    </div>
    <TVPanel><div className="cute text-2xl mb-2">💼 {t('资产排名', 'Money ranking')}</div>
      <MoneyTable order={u.order} total={u.board} book={u.book} by={by} t={t} why={false} label={(r) => t(`第${r}天`, `D${r}`)} />
      <div className="opacity-60 text-sm mt-1">{t('收盘时更新', 'Updated at each bell')}</div>{u.phase === 'over' && <div className="cute text-3xl mt-3 text-amber-300">🏆 {u.winner.map((p) => name(p)).join('、')}</div>}</TVPanel>
  </>
}
