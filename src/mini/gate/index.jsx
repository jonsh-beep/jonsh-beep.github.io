import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { MoneyLines, MyMoney } from '../MoneyUI'
import { ART as asset, Sprite } from '../../components/art/Art'
import { GOODS, KINDS, LEGAL, kindOf, BAG, TWO_GATES, TWO_DECKS } from './engine'

export const id = 'gate', icon = '🛂', zh = '城门查税', en = 'City Gate Inspection', min = 3, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings() {
  return <div className="text-sm opacity-80">每人轮流当两次守卫，{TWO_GATES} 人起东西两门同时开 / Everyone guards twice; from {TWO_GATES} players two gates run at once</div>
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">每人当两次守卫后，金币＋货物价值＋垄断奖励最多者胜。 / After everyone has guarded twice, the most gold, goods and majority bonuses wins.</R>
      <R k="装货 Pack">商人暗中装 1–5 张进货袋，只申报一种合法货物和张数。张数是真的，货物可以撒谎。每轮可换一次手牌。 / Merchants secretly bag 1–5 cards and name one legal good. The count is true; the goods may not be. You may swap cards once a round.</R>
      <R k="贿赂 Bribe">可以出金币求放行，守卫决定前随时改价。 / Offer gold to be waved through; change it until the guard decides.</R>
      <R k="放行 Pass">守卫收下贿赂，整袋货物进你的摊位。 / The guard takes the bribe and all your cargo reaches your stall.</R>
      <R k="开袋 Open">不收贿赂。撒谎：不符的货没收，你按罚金赔守卫。诚实：守卫按整袋罚金赔你。 / No bribe changes hands. Liar: wrong cards are seized and you pay their fines. Honest: the guard pays you the whole bag's fines.</R>
      <R k="垄断 Majority">每种合法货物最多、次多的人有奖金，并列平分。 / Most and second most of each legal good earn a bonus; ties share.</R>
      <R k="两门 Two gates">{`${TWO_GATES} 人起每轮两位守卫，分守东门和西门，各查各的队，同时进行；轮数＝人数。${TWO_DECKS} 人起用两副牌。垄断奖仍是全场一起比。 / With ${TWO_GATES} or more, two guards man the East and West gates each round and rule on their own queues at the same time; there are as many rounds as players. From ${TWO_DECKS} players two decks are used. Majority bonuses are still across everyone.`}</R>
    </div>
  )
}

// ---- art ----
const INK = '#3a2321'
const sh = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: 'round', strokeLinecap: 'round' }
const ART = Object.fromEntries(KINDS.map((k) => [k, <image key={k} href={asset(`sprites/gt-${k}.webp`)} width="40" height="40" preserveAspectRatio="xMidYMid meet" />]))
export const Art = ({ k, size = 40 }) => <svg viewBox="0 0 40 40" width={size} height={size} style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }} aria-hidden="true">{ART[k]}</svg>

const gname = (k, t) => t(GOODS[k].zh, GOODS[k].en)

export function Card({ k, t, w = 96, sel }) {
  const g = GOODS[k]
  return (
    <span className="no-outline inline-flex flex-col items-center rounded-xl overflow-hidden leading-tight select-none" style={{ width: w, background: sel ? '#ffe39a' : '#fffaf0', color: '#24292e', border: `3px solid ${sel ? '#e07b00' : '#24292e'}`, boxShadow: sel ? '0 0 0 3px #f6c667' : '0 3px 0 rgba(36,41,46,.35)', textShadow: 'none', flexShrink: 0 }}>
      <span className="w-full text-center text-xs font-black text-white" style={{ background: g.legal ? '#2b8a5a' : '#c4303c' }}>{g.legal ? t('合法', 'Legal') : t('违禁', 'Banned')}</span>
      <Art k={k} size={w * 0.48} />
      <span className="font-black whitespace-nowrap" style={{ fontSize: Math.max(11, w * 0.14) }}>{gname(k, t)}</span>
      <span className="font-bold whitespace-nowrap pb-0.5" style={{ fontSize: Math.max(10, w * 0.12) }}>🪙{g.value} · {t('罚', 'fine ')}{g.penalty}</span>
    </span>
  )
}

function verdict(r, by, t) {
  if (!r.open) return <><b>{t('放行', 'Waved through')}</b>{r.paid > 0 && ` · ${t(`守卫收下 ${r.paid} 金`, `guard takes ${r.paid} gold`)}`}</>
  return r.truthful
    ? <><b>{t('诚实！', 'Honest!')}</b> {t(`守卫赔 ${r.paid} 金`, `guard pays ${r.paid} gold`)}</>
    : <><b>{t('抓包！', 'Caught!')}</b> {t(`罚 ${r.paid} 金`, `fined ${r.paid} gold`)}</>
}

function Stepper({ value, max, onChange, t }) {
  const Btn = ({ d }) => <button type="button" onClick={() => onChange(Math.max(0, Math.min(max, value + d)))} disabled={d > 0 ? value >= max : value <= 0} className="rounded-xl font-black text-lg bg-white/20 disabled:opacity-40" style={{ width: 52, height: 44 }}>{d > 0 ? `+${d}` : d}</button>
  return (
    <div className="flex items-center justify-between gap-1">
      <Btn d={-5} /><Btn d={-1} />
      <div className="text-center flex-1 leading-tight"><div className="cute text-3xl text-amber-300">💰{value}</div><div className="text-xs opacity-70">{t('贿赂', 'bribe')}</div></div>
      <Btn d={1} /><Btn d={5} />
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState([])
  const [good, setGood] = useState(null)
  const [bribe, setBribe] = useState(0)
  const [round, setRound] = useState(u.round)
  if (round !== u.round) { setRound(u.round); setSel([]); setGood(null); setBribe(0) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = u.gold[me.pid]
  const picked = sel.filter((c) => m.hand.includes(c))
  const toggle = (c) => setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))
  const offer = Math.min(bribe, mine)
  const myResult = u.results.find((r) => r.who === me.pid)
  const packing = u.phase === 'pack' && !m.isGuard && !m.bag
  const hand = m.hand.slice().sort((a, b) => KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b)))
  const stall = u.stalls[me.pid]
  const two = u.guards.length > 1
  const gateName = (g) => (g === u.guards[0] ? t('东门', 'East gate') : t('西门', 'West gate'))
  const queue = m.isGuard ? u.order.filter((p) => u.gates[p] === me.pid) : []
  const myGuard = m.isGuard ? me.pid : u.gates[me.pid]

  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black">
        <span className="text-xl">🪙 {mine}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <span className="text-sm">{t(`第 ${u.round}/${u.rounds} 轮`, `Round ${u.round}/${u.rounds}`)}</span>
      </div>
      {u.phase !== 'over' && <div className="cute text-xl text-center text-amber-300">{m.isGuard ? (two ? t(`🛡️ 你守${gateName(me.pid)}！`, `🛡️ You guard the ${gateName(me.pid)}!`) : t('🛡️ 你是守卫！', '🛡️ You are the guard!')) : <>{two ? t(`你走${gateName(myGuard)}，守卫：`, `Your ${gateName(myGuard)} guard: `) : t('本轮守卫：', 'Guard: ')}<Who p={by[myGuard]} /></>}</div>}

      {u.phase === 'pack' && m.isGuard && <div className="text-center opacity-80">{t('商人们正在装货…', 'Merchants are packing…')} {queue.filter((p) => u.locked.includes(p)).length}/{queue.length}</div>}
      {two && u.phase === 'inspect' && m.isGuard && queue.every((p) => u.decided.includes(p)) && <div className="text-center opacity-80">{t('你的城门查完了，等另一个门…', 'Your gate is done. Waiting for the other one…')}</div>}

      {m.bag && (u.phase === 'pack' || u.phase === 'inspect') && !myResult && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="text-center font-black">{t('你的货袋（已封口）', 'Your sealed bag')} · {t('申报', 'declared')} {m.bag.cards.length} × {gname(m.bag.good, t)}</div>
        <div className="flex flex-wrap justify-center gap-1">{m.bag.cards.map((c) => <Card key={c} k={kindOf(c)} t={t} w={60} />)}</div>
        <Stepper value={Math.min(m.bag.bribe, mine)} max={mine} t={t} onChange={(v) => send({ a: 'bribe', gold: v })} />
      </div>}
      {myResult && u.phase !== 'over' && <div className="rounded-2xl bg-amber-400/20 p-2 text-center pop">{verdict(myResult, by, t)}</div>}

      {u.phase === 'inspect' && m.isGuard && queue.filter((p) => !u.decided.includes(p)).map((p) => {
        const b = u.bags[p]
        return (
          <div key={p} className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
            <div className="flex justify-between font-black"><Who p={by[p]} /><span>💰 {b.bribe}</span></div>
            <div className="text-center cute text-2xl">{t('“我带了', '"I carry ')}{b.n} × <Art k={b.good} size={28} />{gname(b.good, t)}{t('”', '"')}</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => send({ a: 'decide', who: p, open: false })} className="btn bg-emerald-500 !py-3">{t('放行', 'Pass')}{b.bribe > 0 && ` +${b.bribe}`}</button>
              <button onClick={() => send({ a: 'decide', who: p, open: true })} className="btn bg-rose-500 !py-3">{t('开袋！', 'Open!')}</button>
            </div>
          </div>
        )
      })}

      {u.results.length > 0 && u.phase !== 'over' && <div className="rounded-2xl bg-white/10 p-2 text-sm">
        {u.results.map((r) => <div key={r.who} className="flex flex-wrap items-center gap-1"><Who p={by[r.who]} />：{verdict(r, by, t)}{r.cards?.map((c) => <Art key={c} k={kindOf(c)} size={22} />)}</div>)}
      </div>}

      {u.phase === 'over' && u.final && <div className="rounded-2xl bg-amber-400/20 p-2 pop">
        <div className="cute text-2xl text-center">🏆 {t('最终结算', 'Final tally')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => { const r = u.final.rows[p]; return <div key={p} className="flex justify-between gap-2"><span className="truncate"><Who p={by[p]} /></span><span className="whitespace-nowrap text-sm">{t('金', 'gold')}{r.gold} +{t('货', 'goods')}{r.goods} +{t('奖', 'bonus')}{r.bonus} = <b className="text-lg">{r.total}</b></span></div> })}
      </div>}

      {(packing || (!m.bag && u.phase !== 'over')) && <>
        <div className="font-black text-sm">{t('手牌', 'Your hand')}{packing && ` · ${t(`已选 ${picked.length}（装袋 1–${BAG}）`, `${picked.length} picked (bag 1–${BAG})`)}`}</div>
        <div className="grid grid-cols-3 gap-2 justify-items-center">
          {hand.map((c) => <button key={c} type="button" onClick={() => packing && toggle(c)} className="flex"><Card k={kindOf(c)} t={t} sel={packing && picked.includes(c)} /></button>)}
        </div>
      </>}

      {packing && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="font-black text-sm">{t('申报哪种货物？', 'Declare which good?')}</div>
        <div className="grid grid-cols-4 gap-1">{LEGAL.map((k) => <button key={k} type="button" onClick={() => setGood(k)} className="rounded-xl py-1 font-black text-sm flex flex-col items-center" style={{ background: good === k ? '#f6c667' : '#fffaf0', color: '#24292e', border: `3px solid ${good === k ? '#e07b00' : '#24292e'}` }}><Art k={k} size={30} />{gname(k, t)}</button>)}</div>
        <Stepper value={offer} max={mine} t={t} onChange={setBribe} />
        <button disabled={!good || picked.length < 1 || picked.length > BAG} onClick={() => send({ a: 'pack', cards: picked, good, bribe: offer })} className="btn bg-emerald-500 !py-3">
          {picked.length > BAG ? t(`最多装 ${BAG} 张`, `At most ${BAG} cards`) : !picked.length ? t('先选牌', 'Pick cards') : !good ? t('选择申报货物', 'Pick a good to declare') : t(`封袋：申报 ${picked.length} × ${GOODS[good].zh}`, `Seal: ${picked.length} × ${GOODS[good].en}`)}
        </button>
        {!m.swapped && <button disabled={!picked.length} onClick={() => { send({ a: 'swap', cards: picked }); setSel([]) }} className="btn bg-white/20 !py-2 !text-base">{t('换掉选中的牌（每轮一次）', 'Swap picked cards (once)')}</button>}
      </div>}

      <div className="rounded-2xl bg-white/10 p-2 mt-auto text-sm">
        <div className="font-black">{t('我的摊位', 'My stall')}</div>
        <div className="flex flex-wrap gap-2">
          {LEGAL.map((k) => <span key={k} className="whitespace-nowrap"><Art k={k} size={22} />{stall.legal[k]} <span className="opacity-60 text-xs">{t('奖', 'bonus ')}{GOODS[k].bonus.join('/')}</span></span>)}
          {m.stash.map((k, i) => <span key={i} title={GOODS[k].en}><Art k={k} size={22} /></span>)}
        </div>
      </div>
      <MyMoney book={m.book} t={t} />
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'round') say(e.other ? `${who}守东门，${name(e.other)}守西门` : `${who}守城门`, e.other ? `${who} guards the east gate, ${name(e.other)} the west` : `${who} guards the gate`, { priority: 1 })
      else if (e.k === 'seal') say(`${who}封袋`, `${who} sealed a bag`)
      else if (e.k === 'inspect') say('开始查验', 'Inspection time', { priority: 1 })
      else if (e.k === 'wave') say(`${who}，放行`, `${who} may pass`)
      else if (e.k === 'honest') say(`${who}是诚实商人！守卫赔钱`, `${who} was honest! The guard pays`, { priority: 1 })
      else if (e.k === 'caught') say(`抓到了！${who}走私`, `Caught! ${who} was smuggling`, { priority: 1 })
      else if (e.k === 'win') say(`${who}是最富的商人！`, `${who} is the richest merchant!`, { priority: 2 })
    }
  }, [u.events, name])
}

const Sack = ({ sealed }) => (
  <span className="relative inline-block" style={{ width: 76, height: 76 }}>
    <Sprite name="gt-bag" size={76} style={{ opacity: sealed ? 1 : 0.45 }} />
    {sealed && <span className="absolute no-outline flex items-center justify-center font-black" style={{ left: 22, top: 34, width: 32, height: 32, borderRadius: '50%', background: '#c4303c', color: '#fff6e4', border: `3px solid ${INK}`, fontSize: 17, textShadow: 'none' }}>封</span>}
  </span>
)

// ---- TV, two gates (6-10 players): one row per gate, the opened cargo shows inside the merchant's own card ----
function Merchant({ p, u, by, t, w }) {
  const b = u.bags[p], r = u.results.find((x) => x.who === p), sealed = u.locked.includes(p)
  const stamp = r && <span className="cute text-2xl pop whitespace-nowrap no-outline" style={{ color: r.open ? '#c4303c' : '#2b8a5a', border: `3px solid ${r.open ? '#c4303c' : '#2b8a5a'}`, borderRadius: 10, padding: '0 8px', background: '#fffaf0', transform: 'rotate(-10deg)' }}>{r.open ? t('开袋', 'OPENED') : t('放行', 'PASSED')}</span>
  return (
    <div className="tvpanel flex flex-col items-center gap-1 px-1 py-2 text-center overflow-hidden shrink-0" style={{ width: w, height: 292 }}>
      <div className="flex items-center gap-1 max-w-full"><Avatar a={by[p]?.avatar} size={36} /><b className="text-lg truncate">{by[p]?.name}</b></div>
      <div className="flex flex-col items-center justify-center gap-1 shrink-0" style={{ height: 92 }}>
        {r?.open ? <>
          <div className="flex justify-center" style={{ gap: 1 }}>{r.cards.map((c) => <span key={c} className="flex flex-col items-center leading-none" style={{ width: 30 }}><Art k={kindOf(c)} size={30} /><span className="text-sm" style={{ height: 16 }}>{kindOf(c) !== r.good && '❌'}</span></span>)}</div>
          {stamp}
        </> : <div className="relative">
          <Sack sealed={sealed} />
          {r && <span className="absolute" style={{ left: '50%', top: 20, transform: 'translateX(-50%)' }}>{stamp}</span>}
        </div>}
      </div>
      {b ? <>
        <div className="cute text-xl whitespace-nowrap">{b.n} × <Art k={b.good} size={26} />{gname(b.good, t)}</div>
        {r ? <div className="text-base leading-tight">{verdict(r, by, t)}</div>
          : <div className="font-black text-2xl" style={{ color: '#a8620f' }}>{b.bribe > 0 ? `💰 ${b.bribe}` : <span className="text-base opacity-60">{t('无贿赂', 'no bribe')}</span>}</div>}
      </> : <div className="cute text-xl mt-2">{sealed ? t('已封袋 ✓', 'Sealed ✓') : t('装货中…', 'Packing…')}</div>}
    </div>
  )
}

function TwoGatesTV({ u, by, t, name }) {
  const over = u.phase === 'over'
  const ranked = [...u.order].sort((a, b) => u.scores[b] - u.scores[a])
  const merchants = u.order.filter((p) => !u.guards.includes(p))
  const cols = '24px minmax(0,1fr) 26px 26px 26px 26px 26px 40px'
  return (
    <>
      {!over && u.guards.map((g, i) => {
        const queue = u.order.filter((p) => u.gates[p] === g), left = queue.filter((p) => !u.decided.includes(p)).length
        const w = Math.min(220, Math.floor((754 - 8 * (queue.length - 1)) / queue.length))
        return (
          <div key={g} className="absolute flex gap-2" style={{ left: 16, top: 66 + i * 300, width: 900 }}>
            <div className="tvpanel flex flex-col items-center justify-center gap-0.5 px-1 text-center shrink-0" style={{ width: 138, height: 292 }}>
              <div className="cute text-2xl whitespace-nowrap">{i === 0 ? t('东门', 'East gate') : t('西门', 'West gate')}</div>
              <Sprite name="gt-guard" size={118} />
              <Avatar a={by[g]?.avatar} size={52} />
              <div className="cute text-lg truncate max-w-full">🛡️ {name(g)}</div>
              <div className="font-black text-base whitespace-nowrap">{u.phase === 'inspect' ? (left ? `${t(`剩 ${left} 袋`, `${left} left`)} ⏱${secs(u.due[g])}` : t('查完了 ✓', 'Done ✓')) : t(`${queue.length} 位商人`, `${queue.length} merchants`)}</div>
            </div>
            {queue.map((p) => <Merchant key={p} p={p} u={u} by={by} t={t} w={w} />)}
          </div>
        )
      })}

      {over && u.final && <div className="tvpanel absolute pop px-5 py-3 flex flex-col gap-1" style={{ left: 24, top: 66, width: 884, zIndex: 10 }}>
        <div className="cute text-3xl text-center">🏆 {name(ranked[0])} {t('是最富的商人！', 'is the richest merchant!')}</div>
        {ranked.map((p, i) => {
          const r = u.final.rows[p]
          return (
            <div key={p} className="flex items-center gap-2" style={{ height: 46 }}>
              <b className="w-6 text-center text-lg">{i + 1}</b><Avatar a={by[p]?.avatar} size={36} /><b className="truncate text-xl" style={{ width: 130 }}>{by[p]?.name}</b>
              <span className="text-base whitespace-nowrap" style={{ width: 290 }}>🪙{r.gold} + {t('货物', 'goods')} {r.goods} + {t('垄断', 'bonus')} {r.bonus}</span>
              <span className="flex-1 flex items-center gap-2 overflow-hidden">{KINDS.filter((k) => !GOODS[k].legal).map((k) => { const n = u.contraband?.[p].filter((x) => x === k).length; return n ? <span key={k} className="inline-flex items-center whitespace-nowrap text-base"><Art k={k} size={24} />×{n}</span> : null })}</span>
              <b className="cute text-3xl">{r.total}</b>
            </div>
          )
        })}
      </div>}

      <div className="absolute flex items-center justify-center cute text-2xl whitespace-nowrap" style={{ left: 16, top: 668, width: 900, height: 44 }}>
        {u.phase === 'pack' ? `${t(`商人装货中 ${u.locked.length}/${merchants.length}`, `Merchants packing ${u.locked.length}/${merchants.length}`)} ⏱ ${secs(u.deadline)}`
          : u.phase === 'inspect' ? t('两位守卫：放行，还是开袋？', 'Guards: pass or open?')
            : u.phase === 'result' ? `${t('本轮结束，准备换班', 'Round done, changing the guards')} ⏱ ${secs(u.deadline)}` : t('收摊啦！', 'Market closed!')}
      </div>

      <TVPanel>
        <div className="cute text-2xl">🛂 {t('城门查税', 'City Gate')}</div>
        <div className="text-base mb-1">{t(`第 ${u.round}/${u.rounds} 轮 · 牌堆 ${u.deck}`, `Round ${u.round}/${u.rounds} · deck ${u.deck}`)}</div>
        <div className="grid items-center text-sm font-black text-center" style={{ gridTemplateColumns: cols, columnGap: 3 }}>
          <span /><span className="text-left opacity-60">{t('商人', 'Trader')}</span>
          {LEGAL.map((k) => <span key={k} className="flex justify-center"><Art k={k} size={24} /></span>)}
          <span className="whitespace-nowrap" style={{ color: '#c4303c' }}>{t('暗', 'hid')}</span><span>🪙</span>
        </div>
        {ranked.map((p) => (
          <div key={p} className="grid items-center text-base text-center rounded-lg" style={{ gridTemplateColumns: cols, columnGap: 3, height: 28, background: !over && u.guards.includes(p) ? '#ffe39a' : 'transparent' }}>
            <Avatar a={by[p]?.avatar} size={24} /><b className="truncate text-left">{by[p]?.name}</b>
            {LEGAL.map((k) => <b key={k}>{u.stalls[p].legal[k]}</b>)}
            <b style={{ color: '#c4303c' }}>{u.stalls[p].hidden}</b><b>{u.gold[p]}</b>
          </div>
        ))}
        <div className="text-sm mt-1 flex flex-wrap gap-x-2">{LEGAL.map((k) => <span key={k}><Art k={k} size={20} />{t('奖', 'bonus ')}{GOODS[k].bonus.join('/')}</span>)}</div>
        <MoneyLines book={[...(u.book || [])].reverse()} by={by} t={t} lines={5} />
      </TVPanel>
    </>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), over = u.phase === 'over'
  useCalls(u, name)
  if (u.guards.length > 1) return <TwoGatesTV u={u} by={by} t={t} name={name} />
  const list = u.order.filter((p) => p !== u.guard)
  const gap = 10, w = (900 - gap * (list.length - 1)) / list.length
  // keep the latest opened bag on screen; later waves already show as stamps
  const last = [...u.results].reverse().find((r) => r.open) || u.results.at(-1)
  return (
    <>
      {!over && <div className="absolute" style={{ left: 236, top: 150 }}><Sprite name="gt-guard" size={180} /></div>}
      {!over && <div className="absolute flex flex-col items-center" style={{ left: 396, top: 216, width: 140 }}>
        <Avatar a={by[u.guard]?.avatar} size={82} />
        <div className="cute text-xl whitespace-nowrap">🛡️ {name(u.guard)}</div>
      </div>}

      {!over && last && <div key={`${u.round}-${last.who}`} className="tvpanel absolute pop px-4 py-2 flex flex-col items-center gap-1" style={{ left: last.open ? 500 : 560, top: 66, width: last.open ? 416 : 356, zIndex: 10 }}>
        <div className="text-xl font-black">{name(last.who)}：{verdict(last, by, t)}</div>
        {last.open ? <div className="flex justify-center gap-1">{last.cards.map((c) => <span key={c} className="relative inline-flex"><Card k={kindOf(c)} t={t} w={72} />{kindOf(c) !== last.good && <span className="absolute left-0 right-0 text-center text-3xl" style={{ bottom: -6 }}>❌</span>}</span>)}</div>
          : <div className="text-base">{t(`申报 ${last.n} × ${GOODS[last.good].zh}（没打开）`, `Declared ${last.n} × ${GOODS[last.good].en} (unopened)`)}</div>}
      </div>}

      {!over && list.map((p, i) => {
        const b = u.bags[p], r = u.results.find((x) => x.who === p), sealed = u.locked.includes(p)
        return (
          <div key={p} className="tvpanel absolute flex flex-col items-center gap-0.5 px-2 py-2 text-center" style={{ left: 16 + i * (w + gap), top: 362, width: w, height: 296 }}>
            <div className="flex items-center gap-1 max-w-full"><Avatar a={by[p]?.avatar} size={40} /><b className="text-xl truncate">{by[p]?.name}</b></div>
            <div className="relative">
              <Sack sealed={sealed} />
              {r && <span className="absolute cute text-3xl pop whitespace-nowrap no-outline" style={{ left: '50%', top: 18, transform: 'translateX(-50%) rotate(-14deg)', color: r.open ? '#c4303c' : '#2b8a5a', border: `4px solid ${r.open ? '#c4303c' : '#2b8a5a'}`, borderRadius: 10, padding: '0 8px', background: '#fffaf0' }}>{r.open ? t('开袋', 'OPENED') : t('放行', 'PASSED')}</span>}
            </div>
            {b ? <>
              <div className="cute text-2xl whitespace-nowrap">{b.n} × <Art k={b.good} size={30} />{gname(b.good, t)}</div>
              <div className="font-black text-2xl" style={{ color: '#a8620f' }}>{b.bribe > 0 ? `💰 ${b.bribe}` : <span className="text-base opacity-60">{t('无贿赂', 'no bribe')}</span>}</div>
              {r && <div className="text-base leading-tight">{verdict(r, by, t)}</div>}
            </> : <div className="cute text-2xl mt-2">{sealed ? t('已封袋 ✓', 'Sealed ✓') : t('装货中…', 'Packing…')}</div>}
          </div>
        )
      })}

      {over && u.final && <div className="tvpanel absolute pop px-5 py-3 flex flex-col gap-2" style={{ left: 40, top: 110, width: 852, zIndex: 10 }}>
        <div className="cute text-3xl text-center">🏆 {name([...u.order].sort((a, b) => u.scores[b] - u.scores[a])[0])} {t('是最富的商人！', 'is the richest merchant!')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => {
          const r = u.final.rows[p]
          return (
            <div key={p} className="flex items-center gap-3">
              <Avatar a={by[p]?.avatar} size={44} /><b className="truncate text-xl" style={{ width: 130 }}>{by[p]?.name}</b>
              <span className="flex-1 text-base">🪙{r.gold} + {t('货物', 'goods')} {r.goods} + {t('垄断', 'bonus')} {r.bonus}
                <span className="block leading-none">{u.contraband?.[p].map((k, i) => <Art key={i} k={k} size={22} />)}</span></span>
              <b className="cute text-3xl">{r.total}</b>
            </div>
          )
        })}
      </div>}

      <div className="absolute flex items-center justify-center cute text-2xl" style={{ left: 16, top: 668, width: 900, height: 44 }}>
        {u.phase === 'pack' ? t(`商人装货中 ${u.locked.length}/${list.length}`, `Merchants packing ${u.locked.length}/${list.length}`)
          : u.phase === 'inspect' ? t(`${name(u.guard)}：放行，还是开袋？`, `${name(u.guard)}: pass or open?`)
            : u.phase === 'result' ? t('本轮结束，准备换班', 'Round done, changing the guard') : t('收摊啦！', 'Market closed!')}
        {!over && ` ⏱ ${secs(u.deadline)}`}
      </div>

      <TVPanel>
        <div className="cute text-2xl">🛂 {t('城门查税', 'City Gate')}</div>
        <div className="text-base mb-2">{t(`第 ${u.round}/${u.rounds} 轮 · 牌堆 ${u.deck}`, `Round ${u.round}/${u.rounds} · deck ${u.deck}`)}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => (
          <div key={p} className="mb-2">
            <div className="flex items-center gap-2 text-xl"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate">{by[p]?.name}{p === u.guard && !over && ' 🛡️'}</b><b>🪙{u.gold[p]}</b></div>
            <div className="flex items-center gap-2 text-base">
              {LEGAL.map((k) => <span key={k} className="inline-flex items-center"><Art k={k} size={24} /><b>{u.stalls[p].legal[k]}</b></span>)}
              <span className="ml-auto whitespace-nowrap" style={{ color: '#c4303c' }}>{t('暗货', 'hidden')} <b>{u.stalls[p].hidden}</b></span>
            </div>
          </div>
        ))}
        <div className="text-sm mt-1 flex flex-wrap gap-x-2">{LEGAL.map((k) => <span key={k}><Art k={k} size={20} />{t('奖', 'bonus ')}{GOODS[k].bonus.join('/')}</span>)}</div>
        <MoneyLines book={[...(u.book || [])].reverse()} by={by} t={t} lines={6} />
      </TVPanel>
    </>
  )
}
