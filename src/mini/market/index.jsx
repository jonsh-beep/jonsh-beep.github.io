import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import { Sprite } from '../../components/art/Art'
import * as E from './engine'
import { MARKS, ALL_SHOPS as SHOPS, NIGHT_MARKS, MODES, EVENTS, BEACONS, WATCH_LIMIT, isNight, shopKeys, markKeys, markInfo, costOf, total } from './engine'

export const id = 'market', icon = '🏮', zh = '妖灵夜市', en = 'Spirit Night Market', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">玩法 / Mode</div>
      <div className="flex gap-2"><Btn on={s.mode === 'standard'} onClick={() => set({ mode: 'standard' })}>标准<br />Standard<br /><span className="text-xs">~20 分钟</span></Btn><Btn on={s.mode === 'long'} onClick={() => set({ mode: 'long' })}>长夜版<br />Long Night<br /><span className="text-xs">~45 分钟</span></Btn><Btn on={s.mode === 'super'} onClick={() => set({ mode: 'super' })}>超级长夜版<br />Super<br /><span className="text-xs">60+ 分钟</span></Btn></div>
      <div className="font-bold mt-1">起始铜钱 / Starting coins</div>
      <div className="flex gap-2"><Btn on={s.coins === 3} onClick={() => set({ coins: 3 })}>3 · 标准 Normal</Btn><Btn on={s.coins === 8} onClick={() => set({ coins: 8 })}>8 · 快速 Quick</Btn></div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">标准：最先建成 4 座地标（石桥、灵门、茶楼、钟楼）的人获胜。 / Standard: be first to build all 4 landmarks.</R>
      <R k="回合 Turn">掷骰子，店铺按点数收钱，然后最多买 1 家店或 1 座地标。建了石桥可掷 2 颗。 / Roll, shops pay on their numbers, then buy one shop or landmark. The Bridge lets you roll two dice.</R>
      <R k="蓝铺 Blue">任何人掷到都向银行收钱。 / Pays you from the bank on anyone's roll.</R>
      <R k="绿铺 Green">只有自己掷到才收钱。 / Pays only on your own roll.</R>
      <R k="红铺 Red">别人掷到时，掷骰的人付钱给你（先结算）。 / Whoever rolls the number pays you, before anything else.</R>
      <R k="紫铺 Purple">自己掷到时，每位对手付你钱，每人限一座。 / On your roll every rival pays you; one per player.</R>
      <R k="保底 Broke">结算后身无分文，送 1 枚铜钱。 / End a roll with no coins and you get 1.</R>
      <R k="长夜版 Long Night">地标更贵，多 4 家店和码头、钱庄、天灯台。先建任意 5 座，再点亮天灯台获胜（超级版要点 3 盏）。 / Dearer landmarks, four more shops. Build any 5 of 6, then light the Sky Lantern (3 lights in Super).</R>
      <R k="石桥 Bridge">长夜版里掷 2 颗时，你的店对两颗骰子和总数都生效，每家店每次只收一次。 / Long nights: rolling two, your shops answer to each die and the total, once per roll.</R>
      <R k="夜象 Nights">每一轮有一个夜象，下一个会提前显示。 / Each round has a night event, and the next one is shown ahead.</R>
    </div>
  )
}

// ---- art ----
const INK = '#3a2321'
// painted picture of each card (mk-*)
const PIC = { candy: 'wheat', bun: 'bakery', tea: 'cafe', lotus: 'forest', sugar: 'cheese', jade: 'mine', hotpot: 'restaurant', bazaar: 'market', relay: 'relay', puppet: 'puppet', station: 'bridge', arch: 'gate', stage: 'teahouse', tower: 'tower' }
const EMOJI = { flower: '🌸', boat: '🛶', pawn: '🏪', taxman: '📜', harbor: '⚓', bank: '🏦', lantern: '🏮' }
export const Art = ({ k, size = 40 }) => (PIC[k]
  ? <Sprite name={`mk-${PIC[k]}`} w={Math.round(size * 1.6)} h={size} style={{ display: 'inline-block', flexShrink: 0, borderRadius: size / 8 }} />
  : <span aria-hidden className="inline-flex items-center justify-center" style={{ width: Math.round(size * 1.6), height: size, flexShrink: 0, borderRadius: size / 8, background: '#fff3d6', fontSize: Math.round(size * 0.66), lineHeight: 1 }}>{EMOJI[k]}</span>)

const PIPS = { 1: [[20, 20]], 2: [[11, 11], [29, 29]], 3: [[11, 11], [20, 20], [29, 29]], 4: [[11, 11], [29, 11], [11, 29], [29, 29]], 5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]], 6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]] }
const Die = ({ n, size = 56 }) => <svg viewBox="0 0 40 40" width={size} height={size}><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="#fffdf5" stroke={INK} strokeWidth="2.6" />{PIPS[n].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={n === 1 ? 5.5 : 3.6} fill={n === 1 || n === 4 ? '#c8473a' : INK} />)}</svg>

const TINT = { all: '#cfe6f8', own: '#d7f0cd', take: '#fbd3cb', grab: '#e4d9f8' }
const names = (keys, t) => keys.map((k) => t(SHOPS[k].zh, SHOPS[k].en.split(' ')[0])).join('/')
export function effect(k, t) {
  const s = SHOPS[k]
  if (k === 'boat') return t('任何人掷出：得 2（有码头得 4）', 'Any roll: +2 (4 with Harbour)')
  if (k === 'pawn') return t('自己掷出：每座地标得 1', 'Your roll: 1 per landmark')
  if (k === 'taxman') return t('自己掷出：向更富的人收差额一半（最多 5）', 'Your roll: half the gap from richer rivals (max 5)')
  if (s.per) return t(`自己掷出：每张${s.per.length > 1 ? '田林矿' : names(s.per, t)}得 ${s.pay}`, `Your roll: ${s.pay} per ${s.per.length > 1 ? 'farm card' : SHOPS[s.per[0]].en}`)
  if (s.type === 'all') return t(`任何人掷出：得 ${s.pay}`, `Any roll: +${s.pay}`)
  if (s.type === 'own') return t(`自己掷出：得 ${s.pay}`, `Your roll: +${s.pay}`)
  if (s.type === 'take') return t(`别人掷出：付你 ${s.pay}`, `Roller pays you ${s.pay}`)
  return t(`自己掷出：每人付你 ${s.pay}`, `Your roll: ${s.pay} from each`)
}
const nums = (k) => (SHOPS[k].on.length > 1 ? `${SHOPS[k].on[0]}–${SHOPS[k].on.at(-1)}` : `${SHOPS[k].on[0]}`)

function ShopCard({ k, t, onClick, sel, dim, count, left, cost }) {
  const s = SHOPS[k]
  return (
    <button type="button" onClick={onClick} className="rounded-2xl p-1.5 flex flex-col items-center text-center leading-tight w-full" style={{ background: TINT[s.type], color: '#24292e', border: `3px solid ${sel ? '#e07b00' : '#24292e'}`, boxShadow: sel ? '0 0 0 3px #f6c667' : '0 3px 0 rgba(36,41,46,.35)', opacity: dim ? 0.55 : 1 }}>
      <div className="flex justify-between w-full font-black text-sm"><span className="rounded-md px-1" style={{ background: '#fffdf5' }}>🎲{nums(k)}</span><span>🪙{cost ?? s.cost}</span></div>
      <Art k={k} size={36} />
      <div className="font-black text-sm">{t(s.zh, s.en)}</div>
      <div className="text-xs font-bold">{effect(k, t)}</div>
      {(count > 0 || left !== undefined) && <div className="text-xs font-black opacity-70">{count > 0 && t(`已有 ${count}`, `own ${count}`)}{left !== undefined && ` ${t(`余 ${left}`, `${left} left`)}`}</div>}
    </button>
  )
}

// why coins moved, in a few words
function reason(f, t) {
  if (f.k === 'buy') { const c = SHOPS[f.key] || NIGHT_MARKS[f.key] || MARKS[f.key]; return `${t('买', 'bought ')}${t(c.zh, c.en)}` }
  if (f.k === 'alms') return t('保底', 'alms')
  if (f.k === 'interest') return t('钱庄利息', 'bank interest')
  if (f.k === 'watch') return t('夜巡罚款', 'watch fine')
  if (f.k === 'shield') return t('钱庄挡下', 'bank blocked')
  return `${t(SHOPS[f.k].zh, SHOPS[f.k].en)}${f.via ? t('·石桥', ' ·Bridge') : ''}${f.ev ? EVENTS[f.ev].icon : ''}`
}
// what a row did to one player: +n, -n, or nothing
const change = (f, p) => (f.to === p ? f.n : f.from === p ? -f.n : null)
const Amount = ({ n }) => <b style={{ color: n > 0 ? '#1f7a4d' : n < 0 ? '#c0392b' : 'inherit' }}>{n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '🛡️'}</b>
const turns = (u) => [...(u.ledger || [])].reverse().filter((e) => e.rows.length)

// the TV's history: newest turn first, every change with its reason
function History({ u, by, t }) {
  const chip = 'inline-flex items-center gap-0.5 whitespace-nowrap rounded-md px-1'
  return (
    <div className="flex flex-col gap-1 overflow-hidden" style={{ textShadow: 'none' }}>
      {turns(u).map((e, i) => (
        <div key={`${e.lap}-${e.by}-${i}`} className="text-sm leading-5" style={{ borderTop: '1px solid rgba(36,41,46,.18)' }}>
          <span className="font-black opacity-70 mr-1">{t(`第${e.lap}轮`, `R${e.lap}`)} {by[e.by]?.name}{e.sum != null && ` 🎲${e.sum}`}</span>
          {e.rows.flatMap((f, j) => [f.to, f.from].filter(Boolean).filter((p) => f.k !== 'shield' || p === f.from).map((p) => (
            <span key={j + p} className={chip} style={{ background: change(f, p) > 0 ? '#e3f4e8' : change(f, p) < 0 ? '#fbe5e2' : '#eee' }}><Avatar a={by[p]?.avatar} size={16} /><Amount n={change(f, p)} /> {reason(f, t)}</span>
          )))}
        </div>
      ))}
      {!turns(u).length && <div className="text-base opacity-60">—</div>}
    </div>
  )
}

// the phone's history: only what changed my own coins
function MyHistory({ u, me, by, t }) {
  const rows = turns(u).flatMap((e, i) => e.rows.filter((f) => change(f, me) !== null).map((f, j) => ({ e, f, key: `${i}-${j}` })))
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={{ background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
      <div className="font-black">📒 {t('我的收支（最近 3 轮）', 'My coins, last 3 rounds')}</div>
      <div className="overflow-auto" style={{ maxHeight: 128 }}>
        {rows.map(({ e, f, key }) => {
          const other = f.to === me ? f.from : f.to
          return <div key={key} className="flex gap-2 justify-between leading-6"><span className="truncate"><span className="opacity-60">{t(`第${e.lap}轮`, `R${e.lap}`)} {by[e.by]?.name}{e.sum != null && ` 🎲${e.sum}`} · </span>{reason(f, t)}{other && <span className="opacity-60">（{f.to === me ? t('来自', 'from ') : t('给', 'to ')}{by[other]?.name}）</span>}</span><Amount n={change(f, me)} /></div>
        })}
        {!rows.length && <div className="opacity-60">{t('还没有收支', 'No coins moved yet')}</div>}
      </div>
    </div>
  )
}

// tonight's event and the one announced for the next round
function Nights({ u, t, big }) {
  const now = EVENTS[u.night], next = EVENTS[u.nextNight]
  const limit = u.night === 'watch' || u.nextNight === 'watch' ? `（${t(`限额 ${WATCH_LIMIT[u.mode]}`, `limit ${WATCH_LIMIT[u.mode]}`)}）` : ''
  return (
    <div className="rounded-2xl px-3 py-1 leading-tight text-left" style={{ background: '#24365a', color: '#fff', border: '3px solid #f4c95d', textShadow: 'none' }}>
      <div className={`font-black ${big ? 'text-xl' : 'text-base'}`}>{now.icon} {t(`第 ${u.round} 夜 · ${now.zh}`, `Night ${u.round} · ${now.en}`)}</div>
      <div className={`font-bold ${big ? 'text-sm' : 'text-xs'}`}>{t(now.zhd, now.end)}{u.night === 'watch' && limit}</div>
      <div className={`opacity-70 ${big ? 'text-sm' : 'text-xs'}`}>{t('下一夜', 'Next')}: {next.icon} {t(next.zh, next.en)}{u.nextNight === 'watch' && limit}</div>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [turnKey, setTurnKey] = useState(u.turnNo)
  if (turnKey !== u.turnNo) { setTurnKey(u.turnNo); setSel(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = m.mine
  const buying = mine && u.phase === 'buy'
  const info = (k) => SHOPS[k] || markInfo(u, k)
  const ok = (k) => m.buyable.includes(k)
  const night = isNight(u), marks = markKeys(u), shops = shopKeys(u)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="sticky -top-3 z-10 -mx-3 -mt-3 px-3 pt-2 pb-2 flex flex-col gap-2 shrink-0 text-white" style={{ background: '#1d4d52', boxShadow: '0 4px 8px rgba(0,0,0,.3)' }}>
        <div className="flex justify-between items-center font-black">
          <span className="rounded-full px-4 py-0.5 text-2xl" style={{ background: '#ffe39a', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>🪙 {u.coins[me.pid]}</span>
          <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
          <span>{t('地标', 'Landmarks')} {u.marks[me.pid].length}/{marks.length}</span>
        </div>
        {buying && <div className="flex gap-2">
          <button disabled={!sel || !ok(sel)} onClick={() => { send({ a: 'buy', k: sel }); setSel(null) }} className="btn bg-emerald-500 flex-1 !py-3">{sel && ok(sel) ? `${t('买下', 'Buy')} ${t(info(sel).zh, info(sel).en)} · 🪙${costOf(u, sel)}` : t('点一张再购买', 'Tap a card to buy')}</button>
          <button onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-3">{t('不买', 'Skip')}</button>
        </div>}
      </div>
      {u.phase !== 'over' && (mine ? <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你了！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {night && u.phase !== 'over' && <Nights u={u} t={t} />}
      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 p-3 text-center cute text-2xl pop">🏆 <Who p={by[u.winner]} /> {t('赢了！', 'wins!')}</div>}

      {u.dice && <div key={u.rollNo} className="flex justify-center items-center gap-3 die-toss">{u.dice.map((d, i) => <Die key={i} n={d} size={48} />)}<b className="text-2xl">= {total(u)}{u.boost && ' ⚓'}</b></div>}
      {night && u.fired?.length > 1 && <div className="text-center text-sm font-black">🌉 {t('你的店看这些数字', 'Numbers that count for the roller')}: {u.fired.join(' · ')}</div>}
      <MyHistory u={u} me={me.pid} by={by} t={t} />

      {mine && u.phase === 'roll' && <div className="grid grid-cols-2 gap-2">
        <button onClick={() => send({ a: 'roll', n: 1 })} className={`btn bg-rose-500 !py-5 ${m.canTwo ? '' : 'col-span-2'}`}>🎲 {t('掷 1 颗', 'Roll 1 die')}</button>
        {m.canTwo && <button onClick={() => send({ a: 'roll', n: 2 })} className="btn bg-amber-400 !py-5">🎲🎲 {t('掷 2 颗', 'Roll 2 dice')}</button>}
      </div>}
      {mine && u.phase === 'reroll' && <div className="grid grid-cols-2 gap-2">
        <button onClick={() => send({ a: 'keep' })} className="btn bg-emerald-500 col-span-2 !py-3">{t('就要这个点数', 'Keep this roll')}</button>
        <button onClick={() => send({ a: 'reroll', n: 1 })} className="btn bg-white/20 !py-3">{t('重掷 1 颗', 'Re-roll 1')}</button>
        {m.canTwo && <button onClick={() => send({ a: 'reroll', n: 2 })} className="btn bg-white/20 !py-3">{t('重掷 2 颗', 'Re-roll 2')}</button>}
      </div>}
      {mine && u.phase === 'boost' && <div className="grid grid-cols-2 gap-2">
        <button onClick={() => send({ a: 'boost' })} className="btn bg-amber-400 !py-4">⚓ {t(`加 2 → ${total(u) + 2}`, `Add 2 → ${total(u) + 2}`)}</button>
        <button onClick={() => send({ a: 'keep' })} className="btn bg-emerald-500 !py-4">{t(`就要 ${total(u)}`, `Keep ${total(u)}`)}</button>
      </div>}
      <div className="font-black text-sm">{t('我的地标', 'My landmarks')}</div>
      <div className="grid grid-cols-2 gap-2">
        {marks.map((k) => {
          const built = u.marks[me.pid].includes(k), c = markInfo(u, k)
          const lights = k === 'lantern' && u.mode === 'super' && !built ? ` ${'🏮'.repeat(u.beacons[me.pid])}${'▫️'.repeat(BEACONS - u.beacons[me.pid])}` : ''
          return (
            <button key={k} type="button" onClick={() => setSel(k)} disabled={built} className="rounded-2xl p-2 flex flex-col items-center text-center leading-tight" style={{ background: built ? '#ffe39a' : '#efe7d4', color: '#24292e', border: `3px solid ${sel === k ? '#e07b00' : '#24292e'}`, boxShadow: sel === k ? '0 0 0 3px #f6c667' : 'none', opacity: !built && buying && !ok(k) ? 0.55 : 1 }}>
              <Art k={k} size={36} />
              <div className="font-black text-sm">{t(c.zh, c.en)} {built ? '✅' : `🪙${c.cost}`}{lights}</div>
              <div className="text-xs">{t(c.zhd, c.end)}</div>
            </button>
          )
        })}
      </div>

      <div className="font-black text-sm">{t('我的店铺', 'My shops')}</div>
      <div className="flex flex-wrap gap-1">
        {shops.filter((k) => u.shops[me.pid][k]).map((k) => <span key={k} className="rounded-xl px-2 py-0.5 text-sm font-black flex items-center gap-1" style={{ background: TINT[SHOPS[k].type], color: '#24292e', border: '2px solid #24292e' }}><Art k={k} size={20} />{t(SHOPS[k].zh, SHOPS[k].en)} ×{u.shops[me.pid][k]} · {nums(k)}</span>)}
      </div>

      <div className="font-black text-sm">{t('夜市店铺', 'Shops for sale')}</div>
      <div className="grid grid-cols-2 gap-2">
        {shops.map((k) => <ShopCard key={k} k={k} t={t} cost={costOf(u, k)} sel={sel === k} dim={u.supply[k] <= 0 || (buying && !ok(k))} count={u.shops[me.pid][k] || 0} left={u.supply[k]} onClick={() => setSel(k)} />)}
      </div>

      <div className="rounded-2xl bg-white/10 p-2 text-sm">
        {u.order.map((p) => <div key={p} className="flex justify-between gap-2"><span className="truncate"><Who p={by[p]} /></span><b className="whitespace-nowrap">🪙{u.coins[p]} · 🏯{u.marks[p].length}/{marks.length}</b></div>)}
      </div>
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
      const mark = e.k === 'mark' && (NIGHT_MARKS[e.key] || MARKS[e.key])
      if (e.k === 'roll') { const s = e.dice.reduce((a, b) => a + b, 0); say(`${s}点`, `${s}`) }
      else if (mark) say(`${who}建成了${mark.zh}！`, `${who} built the ${mark.en}!`, { priority: 1 })
      else if (e.k === 'beacon') say(`${who}点亮了第${e.n}盏天灯！`, `${who} lit lantern ${e.n}!`, { priority: 2 })
      else if (e.k === 'night') say(`新的一夜，${EVENTS[e.night].zh}。${EVENTS[e.night].zhd}`, `A new night: ${EVENTS[e.night].en}. ${EVENTS[e.night].end}`, { priority: 2 })
      else if (e.k === 'buy') say(`${who}买下${SHOPS[e.key].zh}`, `${who} buys a ${SHOPS[e.key].en}`)
      else if (e.k === 'again') say(`对子！${who}再来一回合`, `Doubles! ${who} goes again`, { priority: 1 })
      else if (e.k === 'win') say(`${who}赢下了夜市！`, `${who} wins the night market!`, { priority: 2 })
    }
  }, [u.events, name])
}

const ROW_W = 902, BANK = [690, 462]
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  const gap = 8, bw = (ROW_W - gap * (n - 1)) / n
  const home = (p) => (p ? [16 + u.order.indexOf(p) * (bw + gap) + bw / 2, 590] : BANK)
  const sum = u.dice ? total(u) : 0
  const night = isNight(u), marks = markKeys(u), shops = shopKeys(u)
  // long nights: a shop lights up when its number is read out in turn
  const beat = (k) => (night ? Math.max(0, (u.fired || []).findIndex((v) => SHOPS[k].on.includes(v))) * 0.6 : 0)
  const paid = (k) => u.flows.some((f) => f.k === k)
  const icon = Math.min(22, Math.floor((bw - 20) / marks.length / 1.6))
  return (
    <>
      <style>{'@keyframes mkglow{from{box-shadow:0 3px 0 rgba(36,41,46,.35);transform:none}40%{box-shadow:0 0 22px 10px #f6c667;transform:scale(1.07)}to{box-shadow:0 0 16px 6px #f6c667;transform:none}}@keyframes mkpop{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}'}</style>
      <style>{'@keyframes mkcoin{0%{transform:translate(0,0) scale(.6);opacity:1}55%{transform:translate(calc(var(--dx)*.55),calc(var(--dy)*.55 - 60px)) scale(1.35);opacity:1}92%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.9);opacity:0}}'}</style>
      <div className="absolute grid" style={{ left: 16, top: 66, width: ROW_W, gridTemplateColumns: `repeat(${night ? 7 : 5}, 1fr)`, gap: night ? 6 : 7 }}>
        {shops.map((k) => (
          <div key={k + (paid(k) ? u.rollNo : '')} className="no-outline rounded-2xl flex flex-col items-center text-center leading-tight p-1" style={{ height: night ? 150 : 160, background: TINT[SHOPS[k].type], color: '#24292e', border: `3px solid ${paid(k) ? '#e07b00' : '#24292e'}`, boxShadow: '0 3px 0 rgba(36,41,46,.35)', animation: paid(k) ? `mkglow .7s ${beat(k)}s ease-out both` : 'none', opacity: u.supply[k] > 0 ? 1 : 0.45, textShadow: 'none' }}>
            <div className="flex justify-between w-full font-black text-base"><span className="rounded-md px-1" style={{ background: '#fffdf5' }}>{nums(k)}</span><span>🪙{costOf(u, k)}</span></div>
            <Art k={k} size={night ? 46 : 70} />
            <div className="font-black text-base whitespace-nowrap">{t(SHOPS[k].zh, SHOPS[k].en)}</div>
            <div className="font-bold flex-1 overflow-hidden" style={{ fontSize: night ? 11 : 12 }}>{effect(k, t)}</div>
            <div className="text-xs font-black opacity-70">{t(`余 ${u.supply[k]}`, `${u.supply[k]} left`)}</div>
          </div>
        ))}
      </div>

      {night ? <>
        <div className="absolute grid" style={{ left: 16, top: 378, width: ROW_W, gridTemplateColumns: `repeat(${marks.length}, 1fr)`, gap: 6 }}>
          {marks.map((k) => { const c = markInfo(u, k); return (
            <div key={k} className="no-outline rounded-2xl flex flex-col items-center justify-center leading-tight" style={{ height: 62, background: k === 'lantern' ? '#ffd166' : '#ffefc4', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>
              <Art k={k} size={30} />
              <div className="font-black text-sm whitespace-nowrap">{t(c.zh, c.en.split(' ').at(-1))} 🪙{c.cost}{k === 'lantern' && u.mode === 'super' && `×${BEACONS}`}</div>
            </div>) })}
        </div>
        <div className="absolute flex items-center justify-between gap-3" style={{ left: 16, top: 446, width: ROW_W, height: 88 }}>
          <div style={{ width: 340 }}><Nights u={u} t={t} big /></div>
          {u.phase === 'over' ? <div className="tvpanel flex-1 px-6 py-2 pop cute text-4xl text-center">🏆 {name(u.winner)}</div> : <div className="flex-1 self-stretch rounded-2xl flex flex-col items-center justify-center text-center leading-tight" style={{ background: '#24365a', color: '#fff', border: '3px solid #f4c95d' }}>
            <div className="cute text-xl">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)} {u.phase === 'boost' ? t('· 要加 2 吗？', '· Add 2?') : u.phase === 'reroll' ? t('· 要重掷吗？', '· Re-roll?') : u.phase === 'buy' ? t('· 买点什么？', '· Shopping…') : ''}</div>
            {u.dice ? <div key={u.rollNo} className="die-toss flex items-center gap-2">{u.dice.map((d, i) => <Die key={i} n={d} size={48} />)}<span className="cute text-4xl text-amber-300">{sum}{u.boost && '⚓'}</span>
              {u.fired?.length > 1 && u.fired.map((n, i) => <span key={n} className="rounded-full w-9 h-9 flex items-center justify-center font-black text-lg" style={{ background: '#ffd166', color: '#24292e', border: '3px solid #24292e', textShadow: 'none', animation: `mkpop .3s ${i * 0.6}s ease-out both` }}>{n}</span>)}</div>
              : <div className="cute text-3xl">🎲 {t('掷骰子！', 'Roll!')}</div>}
          </div>}
        </div>
      </> : <>
      <div className="absolute grid grid-cols-2 gap-2" style={{ left: 16, top: 392, width: 430 }}>
        {marks.map((k) => (
          <div key={k} className="no-outline rounded-2xl flex items-center gap-2 px-2 leading-tight" style={{ height: 66, background: '#ffefc4', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>
            <Art k={k} size={40} />
            <div><div className="font-black text-base">{t(MARKS[k].zh, MARKS[k].en)} 🪙{MARKS[k].cost}</div><div className="text-xs font-bold">{t(MARKS[k].zhd, MARKS[k].end)}</div></div>
          </div>
        ))}
      </div>

      <div className="absolute flex flex-col items-center justify-center text-center gap-1" style={{ left: 462, top: 386, width: 456, height: 144 }}>
        {u.phase === 'over' ? <div className="tvpanel px-6 py-3 pop cute text-4xl">🏆 {name(u.winner)}</div> : <>
          <div className="cute text-2xl">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
          {u.dice ? <div key={u.rollNo} className="die-toss flex items-center gap-3">{u.dice.map((d, i) => <Die key={i} n={d} size={72} />)}<span className="cute text-5xl text-amber-300">{sum}</span></div>
            : <div className="cute text-4xl">🎲 {t('掷骰子！', 'Roll!')}</div>}
          <div className="cute text-xl">{u.phase === 'reroll' ? t('要重掷吗？', 'Re-roll?') : u.phase === 'buy' ? t('买点什么？', 'Shopping…') : ''}</div>
        </>}
      </div>
      </>}

      {u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-2 py-1 flex flex-col gap-1 overflow-hidden" style={{ left: 16 + i * (bw + gap), top: 540, width: bw, height: 172, outline: u.turn === p && u.phase !== 'over' ? '6px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate text-lg">{by[p]?.name}</b><span className="cute text-2xl">🪙{u.coins[p]}</span></div>
          <div className="flex justify-between">{marks.map((k) => <span key={k} style={u.marks[p].includes(k) ? undefined : { filter: 'grayscale(1)', opacity: 0.25 }}><Art k={k} size={night ? icon : 30} /></span>)}</div>
          <div className="flex flex-wrap content-start gap-x-1">
            {shops.filter((k) => u.shops[p][k]).map((k) => <span key={k} className="inline-flex items-center text-sm font-black rounded-lg pr-1" style={{ background: TINT[SHOPS[k].type] }}><Art k={k} size={22} />{u.shops[p][k]}</span>)}
          </div>
        </div>
      ))}

      {u.flows.flatMap((f, i) => Array.from({ length: Math.min(f.n, 4) }, (_, j) => {
        const [x, y] = home(f.from), [x2, y2] = home(f.to)
        return <span key={`${u.rollNo}-${i}-${j}`} className="absolute no-outline pointer-events-none" style={{ left: x - 14, top: y - 14, width: 28, height: 28, zIndex: 20, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff3b0, #f2b53a 60%, #b97a12)', border: `3px solid ${INK}`, '--dx': `${x2 - x}px`, '--dy': `${y2 - y}px`, animation: `mkcoin 1.2s ${0.8 + i * 0.25 + j * 0.1}s ease-in-out both`, opacity: 0 }} />
      }))}

      <TVPanel tall>
        <div className="cute text-2xl">🏮 {t('妖灵夜市', 'Spirit Night Market')}</div>
        <div className="text-base mb-2">{night ? t(`${MODES[u.mode].zh}：先点亮天灯台者胜`, `${MODES[u.mode].en}: light the Sky Lantern to win`) : t('先建成 4 座地标者胜', 'First to 4 landmarks wins')}</div>
        {[...u.order].sort((a, b) => u.marks[b].length - u.marks[a].length || u.coins[b] - u.coins[a]).map((p) => <div key={p} className="flex items-center gap-2 text-xl mb-1"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate">{by[p]?.name}</b><b className="whitespace-nowrap">🏯{u.marks[p].length} 🪙{u.coins[p]}</b></div>)}
        <div className="mt-2 mb-1 font-black text-base">{t('收支记录（最近 3 轮）', 'Coins, last 3 rounds')}</div>
        <History u={u} by={by} t={t} />
      </TVPanel>
    </>
  )
}
