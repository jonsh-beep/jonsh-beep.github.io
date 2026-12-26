import { useEffect, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'take5', icon = '🐂', zh = '谁是牛头王', en = 'Take 5', min = 2, max = 10
export const defaults = { hands: 1 }
const PICK_MS = 35000
export const heads = (n) => (n === 55 ? 7 : n % 11 === 0 ? 5 : n % 10 === 0 ? 3 : n % 5 === 0 ? 2 : 1)

function deal(st) {
  const deck = shuffle(Array.from({ length: 104 }, (_, i) => i + 1))
  st.hands = Object.fromEntries(st.order.map((p) => [p, deck.splice(0, 10).sort((a, b) => a - b)]))
  st.rows = deck.splice(0, 4).map((c) => [c])
  st.turn = 1
}
export function create(ids, { hands = 1 }, ctx) {
  const st = { phase: 'pick', order: ids.slice(), hand: 1, totalHands: hands, pen: Object.fromEntries(ids.map((i) => [i, 0])), picked: {}, last: null, deadline: null }
  deal(st); arm(st, ctx); return st
}
function arm(st, ctx) { st.deadline = Date.now() + PICK_MS; ctx?.timer('t', PICK_MS) }
// place one card; returns event
function place(st, pid, card) {
  const lows = st.rows.map((r, i) => [r[r.length - 1], i]).filter(([top]) => top < card).sort((a, b) => b[0] - a[0])
  let took = [], ri, forced = false
  if (!lows.length) {
    forced = true
    ri = st.rows.map((r, i) => [r.reduce((s, c) => s + heads(c), 0), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1]
    took = st.rows[ri]; st.rows[ri] = [card]
  } else {
    ri = lows[0][1]
    if (st.rows[ri].length >= 5) { took = st.rows[ri]; st.rows[ri] = [card] } else st.rows[ri].push(card)
  }
  const pen = took.reduce((s, c) => s + heads(c), 0)
  st.pen[pid] += pen
  return { pid, card, row: ri, took, pen, forced }
}
function resolve(st, ctx) {
  st.order.forEach((p) => { if (st.picked[p] == null) st.picked[p] = st.hands[p][Math.floor(Math.random() * st.hands[p].length)] })
  const before = st.rows.map((r) => r.slice())
  const events = st.order.map((p) => ({ p, c: st.picked[p] })).sort((a, b) => a.c - b.c).map(({ p, c }) => place(st, p, c))
  st.order.forEach((p) => { st.hands[p] = st.hands[p].filter((c) => c !== st.picked[p]) })
  st.last = { events, before, after: st.rows.map((r) => r.slice()) }
  st.phase = 'reveal'
  const ms = events.length * 1300 + 2500; st.deadline = Date.now() + ms; ctx?.timer('t', ms)
}
function next(st, ctx) {
  st.picked = {}
  if (st.turn >= 10) {
    if (st.hand >= st.totalHands) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null); return }
    st.hand++; deal(st)
  } else st.turn++
  st.phase = 'pick'; st.last = null; arm(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'pick') resolve(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (m.a === 'pick' && st.phase === 'pick') {
    if (!st.order.includes(pid) || !st.hands[pid].includes(m.card)) return 'bad card'
    if (st.picked[pid] != null) return null // a locked card stays locked
    st.picked[pid] = m.card
    if (st.order.every((p) => st.picked[p] != null)) resolve(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'pick') resolve(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export const pub = (st) => ({ phase: st.phase, order: st.order, hand: st.hand, handsTotal: st.totalHands, turn: st.turn, rows: st.rows, pen: st.pen, locked: Object.keys(st.picked), deadline: st.deadline, last: st.phase === 'reveal' || st.phase === 'over' ? st.last : null })
export const priv = (st, pid) => (st.order.includes(pid) ? { hand: st.hands[pid], picked: st.picked[pid] ?? null } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">局数 / Hands (每局10回合)</div><div className="flex gap-2">{[1, 2, 3].map((n) => <button key={n} onClick={() => set({ hands: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.hands === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">牛头（罚分）越少越好！最后牛头最少的人获胜。 / Fewest bullheads (penalty points) wins.</R>
    <R k="出牌 Play">每人 10 张牌，同时秘密选一张。所有人锁定后，电视从小到大翻牌。 / Everyone secretly picks a card at once; the TV flips them smallest first.</R>
    <R k="放置 Place">每张牌放到「末尾数字比它小、且最接近」的那一行。如果那行已有 5 张，你放第 6 张时要<b>吃掉这 5 张</b>的牛头！ / A card goes on the row whose last card is the closest lower number. Place the 6th card and you eat the row!</R>
    <R k="太小 Too low">如果牌比所有行都小，你必须拿走牛头最少的一行。 / A card lower than every row takes the cheapest row.</R>
  </RulesBox>
}

const CardChip = ({ n, small = false, big = false, glow = false }) => (
  <div className={`rounded-lg bg-white text-[#35165f] font-black text-center border-2 ${glow ? 'border-amber-400 ring-4 ring-amber-300 pop' : 'border-[#35165f]/30'} ${small ? 'w-12 py-1 text-base' : big ? 'w-24 h-[6.5rem] flex flex-col justify-center text-5xl' : 'w-16 py-2 text-xl'}`}>
    {n}<div className={`${small ? 'text-[10px]' : big ? 'text-base mt-1' : 'text-xs'} leading-none`}>{'🐂'.repeat(Math.min(heads(n), 3))}{heads(n) > 3 ? heads(n) : ''}</div>
  </div>
)

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [k0, setK0] = useState(u?.turn + '-' + u?.hand)
  if (k0 !== u?.turn + '-' + u?.hand) { setK0(u?.turn + '-' + u?.hand); setSel(null) }
  if (!m) return <Spectator t={t} />
  const rows = u.last ? u.last.after : u.rows
  const myPen = u.pen[me.pid]
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex"><div className="cute text-xl">{t('回合', 'Turn')} {u.turn}/10</div><div className="mx-auto font-black">🐂 {myPen}</div><div className="font-black text-amber-300">{u.phase === 'pick' ? `⏱ ${secs(u.deadline)}s` : ''}</div></div>
      <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1">{rows.map((r, i) => <div key={i} className="flex gap-1 items-center"><span className="text-xs opacity-60 w-3">{i + 1}</span>{r.map((c) => <CardChip key={c} n={c} small />)}</div>)}</div>
      {u.phase === 'pick' && <>
        <div className="text-center text-sm opacity-80">{m.picked != null ? `✅ ${t('已锁定', 'Locked')} ${m.picked} · ${u.locked.length}/${u.order.length}` : t('选一张牌', 'Pick a card')}</div>
        <div className="flex flex-wrap gap-2 justify-center">{m.hand.map((c) => <button key={c} disabled={m.picked != null} onClick={() => setSel(c)} className={m.picked === c || sel === c ? 'ring-4 ring-amber-300 rounded-lg' : m.picked != null ? 'opacity-50' : ''}><CardChip n={c} /></button>)}</div>
        <button disabled={sel == null || m.picked != null} onClick={() => send({ a: 'pick', card: sel })} className="btn bg-emerald-500">{sel != null ? `${t('出', 'Play')} ${sel}` : t('先点一张牌', 'Tap a card')}</button>
      </>}
      {u.phase !== 'pick' && u.last && (() => { const mine = u.last.events.find((e) => e.pid === me.pid); return <div className="text-center cute text-2xl pop">{mine?.pen ? `😱 ${t('吃到', 'You took')} ${mine.pen} 🐂` : '😮‍💨 ' + t('安全！', 'Safe!')}</div> })()}
      {u.phase === 'over' && <div className="text-center cute text-2xl text-amber-300">{t('游戏结束！看电视', 'Game over – see the TV')}</div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const [k, setK] = useState(0)
  const key = u.phase + u.turn + u.hand
  useEffect(() => {
    setK(0)
    if (u.phase !== 'reveal' || !u.last) return
    const iv = setInterval(() => setK((x) => Math.min(x + 1, u.last.events.length)), 1300)
    return () => clearInterval(iv)
  }, [key]) // eslint-disable-line
  let rows = u.rows
  if (u.phase === 'reveal' && u.last) {
    rows = u.last.before.map((r) => r.slice())
    u.last.events.slice(0, k).forEach((e) => { rows[e.row] = e.took.length ? [e.card] : [...rows[e.row], e.card] })
  }
  const shown = u.phase === 'reveal' && u.last ? u.last.events.slice(0, k) : []
  const fresh = shown[shown.length - 1]
  const pend = u.phase === 'reveal' && u.last ? u.last.events.slice(k) : []
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70, color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>🐂 {t('回合', 'Turn')} {u.turn}/10{u.handsTotal > 1 && ` · ${t('第', 'Hand ')}${u.hand}/${u.handsTotal}${t('局', '')}`}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 40, top: 110, textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>{u.phase === 'pick' ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    <div className="absolute" style={{ left: 0, top: 0, width: 0, height: 0 }}>
      {rows.map((r, i) => <div key={i} style={{ position: 'absolute', left: 262, top: 124 + i * 122, width: 760, height: 114 }} className={`flex gap-2 items-center rounded-2xl px-3 ${fresh && fresh.row === i ? 'bg-amber-300/20' : 'bg-white/10'}`}><span className="cute text-2xl w-6 opacity-70">{i + 1}</span>{r.map((c, j) => <CardChip key={c} n={c} big glow={fresh && fresh.row === i && fresh.card === c} />)}{Array.from({ length: 5 - r.length }).map((_, j) => <div key={j} className="w-24 h-[6.5rem] rounded-lg border-2 border-dashed border-white/30" />)}{r.length >= 5 && <span className="text-xl">⚠️</span>}</div>)}
    </div>
    {u.phase === 'pick' && <div className="absolute flex gap-3 justify-center flex-wrap" style={{ left: 80, width: 840, top: 618 }}>{u.order.map((id) => <div key={id} className={`rounded-2xl px-3 py-1 text-center border-4 ${u.locked.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}><span className="text-2xl"><Avatar a={by[id]?.avatar} size="1.3em" /></span> {u.locked.includes(id) ? '🂠' : '🤔'}</div>)}</div>}
    {u.phase === 'reveal' && <div className="absolute flex gap-2 justify-center flex-wrap" style={{ left: 80, width: 840, top: 612 }}>
      {u.last.events.map((e, i) => <div key={i} className={`text-center ${i < k ? '' : 'opacity-30'}`}><CardChip n={e.card} small />{i < k && <div className="text-xs"><Avatar a={by[e.pid]?.avatar} size="1.3em" />{e.pen ? <b className="text-rose-300"> +{e.pen}</b> : ''}</div>}</div>)}
      {fresh?.pen > 0 && <div className="w-full text-center cute text-3xl text-rose-300 pop">😱 {name(fresh.pid)} {t('吃了', 'took')} {fresh.pen} 🐂{fresh.forced ? t('（牌太小）', ' (too low)') : ''}</div>}
    </div>}
    {u.phase === 'over' && <div className="absolute cute text-5xl text-amber-300 text-center pop" style={{ left: 80, width: 840, top: 622 }}>🎉 {t('游戏结束 · 牛头最少者胜', 'Game over – fewest 🐂 wins')}</div>}
    <div className="absolute flex gap-2 flex-wrap justify-end" style={{ left: 330, width: 910, top: 60 }}>
      {[...u.order].sort((a, b) => u.pen[a] - u.pen[b]).map((id, i) => <div key={id} className={`rounded-xl px-2 py-1 tvpanel flex items-center gap-1 text-sm ${u.phase === 'pick' && u.locked.includes(id) ? 'ring-4 ring-emerald-400' : ''}`}>{i === 0 && u.pen[id] === 0 ? '' : ''}{i === 0 ? '👑' : ''}<Avatar a={by[id]?.avatar} size="1.4em" /><b className="truncate" style={{ maxWidth: 70 }}>{by[id]?.name}</b><b className="text-rose-700">🐂{u.pen[id]}</b>{u.phase === 'pick' && <span>{u.locked.includes(id) ? '✅' : '🤔'}</span>}</div>)}
    </div>
  </>
}
