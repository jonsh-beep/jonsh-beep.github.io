import { useEffect, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { INK, useModerator, Panel, Feed, PhoneHead, Note } from '../sixui'
import { secs } from '../ui'
import * as E from './engine'

export const id = 'cabo', icon = '💨', zh = '组队开溜', en = 'Team Escape', min = 4, max = 6
export const counts = E.COUNTS
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const POWER = { own: ['看自己一张牌', 'Peek at one of yours', 'cb-eye'], other: ['看对手一张牌', 'Spy on an opponent', 'cb-glass'], swap: ['盲换任意两张牌', 'Blind-swap any two', 'cb-ribbon'] }
const BANNER = [['cb-red'], ['cb-blue'], ['cb-blue', 'hue-rotate(-90deg)']]
const Flag = ({ k, size }) => <Sprite name={BANNER[k][0]} size={size} style={{ filter: BANNER[k][1] }} />

// value null = face down
export function CaboCard({ value = null, w = 60, mark }) {
  const h = w * 1.36, power = value === null ? null : E.powerOf(value)
  const ring = mark ? '0 0 0 4px #E8833A, 0 0 14px #E8833A' : '0 3px 5px rgba(0,0,0,.35)'
  if (value === null) return <span className="inline-block shrink-0" style={{ width: w, height: h, borderRadius: w * 0.1, boxShadow: ring }}><Sprite name="cb-back" w={w} h={h} /></span>
  return (
    <span className="relative inline-flex shrink-0 flex-col items-center justify-center font-black" style={{ width: w, height: h, borderRadius: w * 0.1, background: '#FAF3E3', border: `3px solid ${INK}`, color: INK, boxShadow: ring, textShadow: 'none', fontSize: w * 0.5 }}>
      {value}
      {power && <Sprite name={POWER[power][2]} size={w * 0.38} />}
    </span>
  )
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">局数 / Rounds（4 或 6 人 / 4 or 6 players）</div>
      <div className="flex gap-2">{[1, 3, 5].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${s.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">全队点数总和越低越好。 / Keep your team's total as low as possible.</R>
    <R k="开局 Start">每人 4 张暗牌（0-13），只能先看下面两张 5 秒。 / 4 face-down cards each; you see your bottom two for 5 seconds.</R>
    <R k="回合 Turn">从牌堆摸的牌：换掉自己或队友一张，或弃掉发动技能。从弃牌堆拿的牌必须换进去。 / A card from the deck: swap it into yours or a partner's slot, or discard it to use its power. A card from the discard pile must be swapped in.</R>
    <R k="技能 Powers">7-8 看自己一张；9-10 看对手一张；11-12 盲换两张。 / 7-8 peek own, 9-10 peek opponent, 11-12 blind swap.</R>
    <R k="开溜 Escape">回合开始时喊「开溜」，其他人各走一回合后翻牌；不是最低分的话罚 10 分。 / Call Escape at the start of your turn; others get one turn, then flip. Not the lowest? +10 penalty.</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [first, setFirst] = useState(null)
  const key = `${u.round}-${u.phase}-${u.turn}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setFirst(null) }
  // timed on this phone's own clock: `until` is the TV's time and is only used to tell peeks apart
  const [hidden, setHidden] = useState(null)
  const peek = m?.peek && m.peek.until !== hidden ? m.peek : null
  useEffect(() => { if (!peek) return; const id = setTimeout(() => setHidden(peek.until), 3500); return () => clearTimeout(id) }, [peek?.until]) // eslint-disable-line
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), myTeam = u.team[me.pid], mine = m.mine
  const mates = [me.pid, ...u.order.filter((p) => p !== me.pid && u.team[p] === myTeam)]
  const foes = u.order.filter((p) => u.team[p] !== myTeam)
  const showFoes = mine && u.phase === 'power' && u.power !== 'own'
  const canTap = (p) => {
    if (!mine) return false
    if (u.phase === 'drawn') return u.team[p] === myTeam && u.caller !== p
    if (u.phase !== 'power') return false
    if (u.power === 'own') return p === me.pid
    if (u.power === 'other') return u.team[p] !== myTeam
    return u.caller !== p
  }
  const tap = (pid, i) => {
    if (u.phase === 'drawn') return send({ a: 'swap', pid, i })
    if (u.power !== 'swap') return send({ a: 'power', pid, i })
    if (!first) return setFirst({ pid, i })
    if (first.pid === pid && first.i === i) return setFirst(null)
    send({ a: 'power', pid: first.pid, i: first.i, pid2: pid, i2: i })
  }
  const hand = (p, w) => {
    const value = (i) => u.cards?.[p]?.[i] ?? (p === me.pid && m.bottom && i > 1 ? m.bottom[i - 2] : peek && peek.pid === p && peek.i === i ? peek.v : null)
    return (
      <div key={p} className="flex flex-col items-center gap-1">
        <b className="text-xs"><Avatar a={by[p]?.avatar} size={20} /> {p === me.pid ? t('我', 'Me') : by[p]?.name}</b>
        <div className="grid grid-cols-2 gap-1.5">
          {[0, 1, 2, 3].map((i) => <button key={i} disabled={!canTap(p)} onClick={() => tap(p, i)} aria-label={`${by[p]?.name} ${i + 1}`}><CaboCard value={value(i)} w={w} mark={(first?.pid === p && first.i === i) || u.marks.some((x) => x.pid === p && x.i === i)} /></button>)}
        </div>
      </div>
    )
  }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={<span className="inline-flex items-center gap-1"><Flag k={myTeam} size={26} />{t(E.TEAMS[myTeam][0], E.TEAMS[myTeam][1])}</span>} right={t(`胜 ${u.wins[myTeam]} 局`, `${u.wins[myTeam]} won`)} deadline={u.deadline} />
      {u.caller && u.phase !== 'over' && <Note hot>💨 {t(`${by[u.caller]?.name} 喊了开溜！`, `${by[u.caller]?.name} called Escape!`)}</Note>}
      {u.phase === 'peek' && <Note hot>{t('记住下面两张！', 'Remember your bottom two!')}</Note>}
      {u.phase === 'turn' && <Note hot={mine}>{mine ? t('轮到你了', 'Your turn') : t(`${by[u.turn]?.name} 的回合`, `${by[u.turn]?.name}'s turn`)}</Note>}

      {mine && u.phase === 'turn' && <div className="grid grid-cols-2 gap-2">
        <button onClick={() => send({ a: 'draw', from: 'deck' })} className="btn bg-sky-500">{t('抽牌堆', 'Draw deck')}</button>
        <button disabled={u.top === null} onClick={() => send({ a: 'draw', from: 'discard' })} className="btn bg-amber-400">{t(`拿弃牌 ${u.top ?? ''}`, `Take ${u.top ?? ''}`)}</button>
        {!u.caller && <button onClick={() => send({ a: 'call' })} className="btn bg-rose-400 col-span-2 flex items-center justify-center gap-2"><Sprite name="cb-cloud" size={34} />{t('开溜！', 'Escape!')}</button>}
      </div>}
      {mine && u.phase === 'drawn' && <div className="rounded-2xl bg-white/10 p-2 flex items-center justify-center gap-3">
        <CaboCard value={m.drawn} w={64} />
        <div className="flex flex-col gap-1 text-sm font-black">
          <span>{t('点自己或队友的牌来换', "Tap yours or a partner's card to swap")}</span>
          {u.from === 'deck' && <button onClick={() => send({ a: 'discard' })} className="btn bg-white/20 !py-2 !text-sm">{t('弃掉', 'Discard')}{E.powerOf(m.drawn) && ` · ${t(...POWER[E.powerOf(m.drawn)].slice(0, 2))}`}</button>}
        </div>
      </div>}
      {mine && u.phase === 'power' && <div className="rounded-2xl bg-white/10 p-2 flex items-center gap-3">
        <Sprite name={POWER[u.power][2]} size={48} />
        <b className="flex-1">{t(...POWER[u.power].slice(0, 2))}</b>
        <button onClick={() => send({ a: 'skip' })} className="underline text-sm">{t('跳过', 'Skip')}</button>
      </div>}
      {peek && <div className="flex items-center justify-center gap-2 cute text-xl pop">👁 {by[peek.pid]?.name} #{peek.i + 1} = <CaboCard value={peek.v} w={48} /></div>}

      <div className="flex justify-center gap-6 pt-1">{mates.map((p) => hand(p, 58))}</div>
      {(showFoes || u.cards) && <div className="flex flex-wrap justify-center gap-3 pt-1">{foes.map((p) => hand(p, 40))}</div>}
      {u.phase === 'reveal' || u.phase === 'over' ? <div className="rounded-2xl bg-white/10 p-2 text-center font-black">
        {Array.from({ length: u.teams }, (_, k) => <div key={k}>{t(E.TEAMS[k][0], E.TEAMS[k][1])}: {u.result?.total[k]}{u.result?.penalised && u.team[u.caller] === k ? ` (+${E.PENALTY})` : ''} {u.result?.winners.includes(k) && '🏆'}</div>)}
      </div> : null}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), half = Math.ceil(u.order.length / 2)
  useModerator(u.events, name)
  const seat = (p) => {
    const turn = u.turn === p && ['turn', 'drawn', 'power'].includes(u.phase)
    return (
      <div key={p} className="tvpanel flex items-center justify-center gap-2 p-2" style={{ width: u.order.length > 4 ? 310 : 360, boxShadow: turn ? '0 0 0 6px #f6a81f' : undefined }}>
        <div className="flex flex-col items-center" style={{ width: 96 }}>
          <Avatar a={by[p]?.avatar} size={60} />
          <b className="truncate w-full text-center">{name(p)}</b>
          <Flag k={u.team[p]} size={40} />
          {u.caller === p && <b className="text-sm">💨 {t('开溜', 'Escape')}</b>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => <CaboCard key={i} value={u.cards?.[p]?.[i] ?? null} w={62} mark={u.marks.some((x) => x.pid === p && x.i === i)} />)}
        </div>
      </div>
    )
  }
  return (
    <>
      <div className="absolute flex justify-center gap-4" style={{ left: 5, width: 1005, top: 64 }}>{u.order.slice(0, half).map(seat)}</div>
      <div className="absolute flex justify-center items-center gap-6" style={{ left: 5, width: 1005, top: 303, height: 118 }}>
        <div className="flex flex-col items-center"><CaboCard w={70} /><b>{t(`牌堆 ${u.deckCount}`, `Deck ${u.deckCount}`)}</b></div>
        <div className="cute text-3xl text-center" style={{ width: 430 }}>
          {u.phase === 'peek' && t('偷看下面两张牌！', 'Peek at your bottom two!')}
          {['turn', 'drawn', 'power'].includes(u.phase) && <>{t(`轮到 ${name(u.turn)}`, `${name(u.turn)}'s turn`)} <span className="text-amber-300">⏱ {secs(u.deadline)}</span></>}
          {u.phase === 'drawn' && <div className="text-xl">{t('抽到一张牌…', 'drew a card…')}</div>}
          {u.phase === 'power' && <div className="text-xl flex items-center justify-center gap-1"><Sprite name={POWER[u.power][2]} size={36} />{t(...POWER[u.power].slice(0, 2))}</div>}
          {u.phase === 'reveal' && u.result.winners.map((k) => t(E.TEAMS[k][0], E.TEAMS[k][1])).join(' & ') + t(' 赢下本局！', ' wins the round!')}
          {u.phase === 'over' && t(`🏆 ${E.TEAMS[u.winner][0]}获胜！`, `🏆 ${E.TEAMS[u.winner][1]} team wins!`)}
          {u.caller && u.phase !== 'reveal' && u.phase !== 'over' && <div className="text-2xl flex items-center justify-center gap-2 pop"><Sprite name="cb-gong" size={40} />{t(`${name(u.caller)}：开溜！`, `${name(u.caller)}: Escape!`)}<Sprite name="cb-cloud" size={44} /></div>}
        </div>
        <div className="flex flex-col items-center">{u.top === null ? <span style={{ width: 70, height: 95 }} /> : <CaboCard value={u.top} w={70} />}<b>{t('弃牌堆', 'Discards')}</b></div>
      </div>
      <div className="absolute flex justify-center gap-4" style={{ left: 5, width: 1005, top: 440 }}>{u.order.slice(half).map(seat)}</div>
      <Panel id="cabo" icon="💨" title={t('组队开溜', 'Team Escape')}>
        <div className="text-sm font-bold">{t(`第 ${u.round}/${u.rounds} 局`, `Round ${u.round}/${u.rounds}`)}</div>
        {Array.from({ length: u.teams }, (_, k) => (
          <div key={k} className="flex items-center gap-1 font-black"><Flag k={k} size={30} /><span className="flex-1">{t(E.TEAMS[k][0], E.TEAMS[k][1])}</span><span>{u.wins[k]}{t('胜', 'W')} · {u.totals[k]}{t('分', 'p')}</span></div>
        ))}
        {u.result && (u.phase === 'reveal' || u.phase === 'over') && <div className="text-sm font-bold mt-1">{u.result.total.map((x, k) => `${t(E.TEAMS[k][0], E.TEAMS[k][1])} ${x}`).join(' · ')}{u.result.penalised && t(`（开溜失败 +${E.PENALTY}）`, ` (failed escape +${E.PENALTY})`)}</div>}
        <Feed events={u.events} name={name} t={t} />
      </Panel>
    </>
  )
}
