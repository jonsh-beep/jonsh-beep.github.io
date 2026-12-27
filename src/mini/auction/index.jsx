import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, Scores, TVPanel, Spectator, RulesBox, R } from '../ui'
import { note, forTV, forMe } from '../money'
import { MoneyTable, MyMoney } from '../MoneyUI'
import { tx } from '../../data/english/prompts'

export const id = 'auction', icon = '🔨', zh = '拍卖会', en = 'Auction', min = 3, max = 10
export const defaults = { rounds: 8, cash: 1000 }
const BID_MS = 35000, REVEAL_MS = 9000
export const ITEMS = [['🦆', '会唱歌的橡皮鸭'], ['🧦', '穿过一次的名人袜子'], ['🗿', '神秘石像'], ['🍌', '艺术家贴在墙上的香蕉'], ['👑', '塑料皇冠（可能是金的）'], ['🖼️', '看不懂的抽象画'], ['🥚', '恐龙蛋（真的吗？）'], ['📜', '祖传藏宝图'], ['🎸', '摇滚明星摔过的吉他'], ['🧸', '会眨眼的玩具熊'], ['💍', '路边捡到的戒指'], ['🏺', '花瓶（有点裂）'], ['🕶️', '黑色墨镜 · 间谍同款'], ['🎩', '魔术师的帽子'], ['🔮', '水晶球（能看见明天）'], ['🪙', '一枚古老硬币'], ['🚲', '会发光的自行车'], ['🎻', '小提琴（缺一根弦）'], ['🧪', '神奇药水'], ['🦖', '恐龙玩偶']]
export const ART = [['🧿', '翡翠龙纹玉佩', 'jade'], ['📜', '祖传藏宝卷轴', 'scroll'], ['🏮', '会发光的灯笼', 'lantern'], ['🫖', '青瓷冰裂纹茶壶', 'teapot'], ['🗡️', '蓝光古剑', 'sword'], ['🔮', '宝箱里的明珠', 'pearl'], ['🪭', '山水折扇', 'fan'], ['🏺', '青铜香炉', 'incense']]
const itemImg = (it) => it && it[2] ? `${import.meta.env?.BASE_URL || './'}assets/cards/item-${it[2]}.webp` : null
const Icon = ({ it, size = 150 }) => itemImg(it) ? <img src={itemImg(it)} alt="" draggable={false} style={{ height: size, maxWidth: 'none', margin: '0 auto', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.45))' }} /> : <span style={{ fontSize: size }}>{it?.[0]}</span>
const OUT = { color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px rgba(36,41,46,.9)' }
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

export function create(ids, { rounds = 8, cash = 1000 }, ctx) {
  const total = Math.min(rounds, ITEMS.length + ART.length)
  const st = { phase: 'bid', round: 0, rounds: total, order: ids.slice(), items: [...shuffle(ART), ...shuffle(ITEMS)].slice(0, total), cash: Object.fromEntries(ids.map((i) => [i, cash])), bids: {}, won: Object.fromEntries(ids.map((i) => [i, []])), cur: null, last: null, deadline: null }
  startRound(st, ctx); return st
}
function startRound(st, ctx) {
  const value = rnd(10, 90) * 10, lo = Math.max(0, value - rnd(1, 4) * 50 - 50), hi = value + rnd(1, 4) * 50 + 50
  st.cur = { value, lo, hi }; st.bids = {}; st.last = null; st.phase = 'bid'; st.deadline = Date.now() + BID_MS; ctx?.timer('t', BID_MS)
}
function reveal(st, ctx) {
  const list = Object.entries(st.bids).filter(([, b]) => b > 0).sort((a, b) => b[1] - a[1])
  let winner = null
  if (list.length && (list.length === 1 || list[0][1] > list[1][1])) winner = list[0][0]
  const tie = list.length > 1 && list[0][1] === list[1][1]
  if (winner) { const price = st.bids[winner]; st.cash[winner] += st.cur.value - price; note(st, st.round + 1, winner, st.cur.value - price, [`拍得：值 ${st.cur.value}，出价 ${price}`, `Won: worth ${st.cur.value}, paid ${price}`]); st.won[winner].push({ item: st.items[st.round], value: st.cur.value, price }) }
  st.last = { winner, tie, value: st.cur.value, price: winner ? st.bids[winner] : null, bids: { ...st.bids } }
  st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS; ctx?.timer('t', REVEAL_MS)
}
function next(st, ctx) { if (st.round + 1 >= st.rounds) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null) } else { st.round++; startRound(st, ctx) } }
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'bid') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (m.a === 'bid' && st.phase === 'bid') {
    if (!st.order.includes(pid) || st.bids[pid] !== undefined) return null
    const v = Math.max(0, Math.min(st.cash[pid], Math.round((Number(m.value) || 0) / 10) * 10))
    st.bids[pid] = v
    if (st.order.every((i) => st.bids[i] !== undefined)) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'bid') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export function pub(st) {
  const show = st.phase === 'reveal' || st.phase === 'over'
  return {
    book: forTV(st), phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.cash, deadline: st.deadline, bidded: Object.keys(st.bids),
    item: st.phase === 'over' ? null : st.items[st.round], hint: st.phase === 'over' ? null : { lo: st.cur.lo, hi: st.cur.hi }, last: show ? st.last : null,
    won: st.phase === 'over' ? st.won : null,
  }
}
export const priv = (st, pid) => (st.order.includes(pid) ? { cash: st.cash[pid], bid: st.bids[pid] ?? null, book: forMe(st, pid) } : null)

export function Settings({ settings, set }) {
  return <div className="flex flex-col gap-1"><div className="font-bold">回合 / Items</div><div className="flex gap-2">{[5, 8, 12].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    <div className="font-bold mt-1">起始现金 / Start cash</div><div className="flex gap-2">{[500, 1000, 2000].map((n) => <button key={n} onClick={() => set({ cash: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.cash === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">拍到值钱的东西，让现金最多！ / Finish with the most cash.</R>
    <R k="暗标 Sealed bid">每回合电视展示一件古怪物品和<b>估价范围</b>（真实价值藏在范围里）。所有人秘密出价，<b>出价最高者</b>以自己的出价买下（平手则流拍）。 / Each round a weird item appears with a value RANGE. Everyone bids secretly; highest bid wins and pays their bid (ties = no sale).</R>
    <R k="揭晓 Reveal">揭晓真实价值：赚了 = 真实价值 − 出价；亏了就自认倒霉。 / The true value is revealed: profit = value − price.</R>
    <R k="提示 Tip">别一直不出价，也别被估价冲昏头脑！ / Not bidding is safe – but boring!</R>
  </RulesBox>
}
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [val, setVal] = useState(0)
  if (!m) return <Spectator t={t} />
  const last = u.last
  const cash = m.cash
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex"><div className="cute text-xl">{u.round + 1}/{u.rounds}</div><div className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</div></div>
      {u.item && <div className="rounded-3xl bg-white/10 p-3 text-center"><div style={{ height: 76 }} className="flex items-center justify-center"><Icon it={u.item} size={72} /></div><div className="cute text-2xl">{tx(t, u.item[1])}</div><div className="mt-1">{t('估价', 'Estimate')} <b className="text-amber-300">{u.hint.lo}–{u.hint.hi}</b></div></div>}
      <div className="text-center font-black text-xl">💰 {cash}</div>
      {u.phase === 'bid' && (m.bid != null ? <div className="rounded-2xl bg-emerald-400/20 p-4 text-center cute text-xl">✅ {t('你出价', 'Your bid')} {m.bid}<div className="text-sm opacity-70">{u.bidded.length}/{u.order.length}</div></div>
        : <>
          <div className="text-center cute text-4xl text-amber-300">{val}</div>
          <input type="range" min="0" max={cash} step="10" value={Math.min(val, cash)} onChange={(e) => setVal(+e.target.value)} className="w-full h-12 accent-amber-400" />
          <div className="flex gap-2">{[0, 0.25, 0.5, 1].map((f) => <button key={f} onClick={() => setVal(Math.round((cash * f) / 10) * 10)} className="flex-1 rounded-xl bg-white/15 py-2 font-black text-sm">{f === 0 ? t('不出', 'Pass') : f === 1 ? 'All-in' : f * 100 + '%'}</button>)}</div>
          <button onClick={() => send({ a: 'bid', value: Math.min(val, cash) })} className="btn bg-emerald-500">{t('锁定出价 🔨', 'Lock bid 🔨')}</button>
        </>)}
      {last && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-300 p-3 text-center pop">
        <div>{t('真实价值', 'True value')} <b className="cute text-3xl text-amber-300">{last.value}</b></div>
        {last.winner ? <div>{last.winner === me.pid ? `🎉 ${t('你拍到了！盈亏', 'You won! P/L')} ${last.value - last.price >= 0 ? '+' : ''}${last.value - last.price}` : `${pub.players.find((p) => p.id === last.winner)?.name} ${t('拍得，出价', 'won at')} ${last.price}`}</div> : <div>{last.tie ? t('平手，流拍', 'Tie – no sale') : t('无人出价', 'No bids')}</div>}
      </div>}
      <Scores order={u.order} scores={u.scores} players={pub.players} />
      <MyMoney book={m.book} t={t} />
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), last = u.last
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>🔨 {u.round + 1}/{u.rounds}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.phase === 'bid' ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    {u.item && <div className="absolute text-center" style={{ left: 340, width: 580, top: 108 }}><div className="bob" style={{ height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon it={u.item} size={itemImg(u.item) ? 165 : 150} /></div><div className="cute text-5xl mt-1" style={OUT}>{tx(t, u.item[1])}</div><div className="cute text-3xl mt-1" style={OUT}>{t('估价', 'Estimate')} <span className="text-amber-300">{u.hint.lo} – {u.hint.hi}</span></div></div>}
    {u.phase === 'bid' && <div className="absolute flex gap-3 justify-center flex-wrap" style={{ left: 340, width: 580, top: 560 }}>{u.order.map((id) => <div key={id} className={`rounded-2xl px-3 py-2 text-center border-4 ${u.bidded.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}><span className="text-3xl"><Avatar a={by[id]?.avatar} size="1.3em" /></span> {u.bidded.includes(id) ? '🔨' : '🤔'}</div>)}</div>}
    {last && <div className="absolute pop text-center" style={{ left: 340, width: 580, top: 470 }}>
      <div className="cute text-5xl">{t('真实价值', 'True value')} <span className="text-amber-300">{last.value}</span></div>
      <div className="cute text-3xl mt-1">{last.winner ? <>🎉 <Avatar a={by[last.winner]?.avatar} size="1.3em" />{name(last.winner)} {t('以', 'paid')} {last.price} {t('拍得', '')} · <span className={last.value - last.price >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{last.value - last.price >= 0 ? '+' : ''}{last.value - last.price}</span></> : last.tie ? t('平手，流拍！', 'Tie – no sale!') : t('无人出价', 'No bids')}</div>
      <div className="text-lg opacity-80 mt-1">{Object.entries(last.bids).sort((a, b) => b[1] - a[1]).map(([p, b]) => <span key={p} className="mr-3 inline-flex items-center"><Avatar a={by[p]?.avatar} size="1.3em" />{b}</span>)}</div>
    </div>}
    {u.phase === 'over' && <div className="absolute cute text-5xl text-amber-300 text-center pop" style={{ left: 340, width: 580, top: 80 }}>🎉 {t('拍卖结束', 'Auction over')}</div>}
    <TVPanel><div className="cute text-2xl mb-2">💰 {t('资产排名', 'Money ranking')}</div><MoneyTable order={u.order} total={u.scores} book={u.book} by={by} t={t} /></TVPanel>
  </>
}
