import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { Wonder } from '../architects/art'
import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { INK, useModerator, Panel, Ranking, Feed, PhoneHead, Note } from '../sixui'
import { secs } from '../ui'
import * as E from './engine'
import { tx } from '../../data/english/prompts'

export const id = 'wonders', icon = '🏛️', zh = '七灵古都', en = 'Seven Spirit Cities', min = 3, max = 7
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const RES_ART = { wood: 'wd-timber', stone: 'wd-stone', jade: 'wd-jade', silk: 'wd-silk' }
const SCI = { compass: '🧭', scroll: '📜', gear: '⚙️' }
const KIND = { res: '#d9b48a', war: '#f2a497', civic: '#a9cdf0', sci: '#b9e2a8', trade: '#ffe08a' }
const Res = ({ r, n, size = 26 }) => <span className="inline-flex items-center font-black"><Sprite name={RES_ART[r]} size={size} />{n > 1 || n === 0 ? n : ''}</span>
const Coin = ({ n, size = 24 }) => <span className="inline-flex items-center font-black"><Sprite name="wd-coins" size={size} />{n}</span>

function Cost({ cost, size = 20 }) {
  const list = E.RES.filter((r) => cost[r])
  if (!list.length && !cost.coin) return <span className="text-xs">—</span>
  return <span className="inline-flex items-center gap-0.5">{cost.coin ? <Coin n={cost.coin} size={size} /> : null}{list.map((r) => <Res key={r} r={r} n={cost[r]} size={size} />)}</span>
}
function Gain({ c, size = 24 }) {
  return (
    <span className="inline-flex items-center gap-1 font-black">
      {c.prod && Object.entries(c.prod).map(([r, n]) => <Res key={r} r={r} n={n} size={size} />)}
      {c.shields ? <><Sprite name="wd-swords" size={size} />{c.shields}</> : null}
      {c.vp ? <><Sprite name="wd-wreath" size={size} />{c.vp}</> : null}
      {c.sci ? <><Sprite name="wd-astrolabe" size={size} />{SCI[c.sci]}</> : null}
      {c.coins ? <><Sprite name="wd-coins" size={size} />+{c.coins}</> : null}
    </span>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="时代 Ages">3 个时代，每代 6 轮；所有人同时从手牌选 1 张，剩下的传给邻座。 / 3 ages of 6 turns: everyone picks one card at once and passes the rest on.</R>
    <R k="出牌 Pick">建造、升级奇观（3 层）或卖掉换 3 铜钱。 / Build it, raise your wonder (3 stages), or sell it for 3 coins.</R>
    <R k="资源 Resources">缺的资源可向左右邻居买，每个 2 铜钱。绿=免费可建，橙=要购买，灰=建不起。 / Buy missing resources from neighbours, 2 coins each. Green = free, amber = buy, grey = cannot.</R>
    <R k="军事 War">每个时代末和两邻比剑：胜 +1/3/5，负 -1。 / Each age end, compare swords with both neighbours: win +1/3/5, lose -1.</R>
    <R k="得分 Score">文明 + 奇观 + 铜钱÷3 + 军事 + 科技（同类平方，三种一套 +7）。 / Civic + wonder + coins/3 + military + science (squares, +7 per set of three).</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const key = `${u.age}-${u.turn}-${u.phase}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setSel(null) }
  if (!m) return <Spectator t={t} />
  const c = u.city[me.pid], chosen = m.choice
  const pickd = sel !== null ? m.hand[sel] : null
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={t(`${c.name} · 时代 ${u.age}`, `${tx(t, c.name)} · Age ${u.age}`)} right={<Coin n={c.coins} />} deadline={u.deadline} />
      <div className="rounded-2xl bg-white/10 p-2 flex flex-wrap items-center justify-center gap-2 text-sm">
        <Wonder k={LANDMARK[E.CITIES.indexOf(c.name)]} stage={c.stage} stages={3} size={72} color="#E8833A" />
        {E.RES.map((r) => <Res key={r} r={r} n={c.prod[r]} size={24} />)}
        <span className="inline-flex items-center font-black"><Sprite name="wd-swords" size={24} />{c.shields}</span>
        <span className="font-black">{t('奇观', 'Wonder')} {c.stage}/3</span>
        <span className="inline-flex items-center font-black"><Sprite name="wd-wreath" size={24} />{c.score.total}</span>
      </div>
      {u.phase === 'draft' && <>
        <Note hot={!chosen}>{chosen ? t('已出牌（可改），等其他人…', 'Chosen (you can change). Waiting…') : t(`第 ${u.turn}/6 轮：选一张`, `Turn ${u.turn}/6: pick a card`)}</Note>
        <div className="flex flex-col gap-1.5">
          {m.hand.map((h, i) => {
            const card = E.CARD[h.k]
            const state = h.owned ? ['已建', 'Built', '#c9cfd6'] : h.build === null ? ['不够', "Can't", '#c9cfd6'] : h.build === 0 ? ['免费', 'Free', '#a8dc9c'] : [`买 ${h.build}`, `Pay ${h.build}`, '#ffd27f']
            return (
              <button key={i} onClick={() => setSel(i)} className="no-outline rounded-xl px-2 py-1 flex items-center gap-2 text-left font-black" style={{ background: KIND[card.kind], color: INK, border: `3px solid ${sel === i ? '#E8833A' : chosen?.i === i ? '#2b8a5a' : INK}` }}>
                <span className="flex-1 min-w-0"><span className="block truncate">{chosen?.i === i && '✓ '}{t(card.zh, card.en)}</span><span className="flex items-center gap-2 text-sm"><Cost cost={card.cost} />→<Gain c={card} size={20} /></span></span>
                <span className="rounded-full px-2 text-xs shrink-0" style={{ background: state[2], border: `2px solid ${INK}` }}>{t(state[0], state[1])}</span>
              </button>
            )
          })}
        </div>
        {pickd && <div className="sticky bottom-0 grid grid-cols-3 gap-2 pt-1">
          <button disabled={pickd.build === null} onClick={() => { send({ a: 'pick', i: sel, how: 'build' }); setSel(null) }} className="btn bg-emerald-500 !px-1 disabled:opacity-40">{t('建造', 'Build')}</button>
          <button disabled={m.wonder === null} onClick={() => { send({ a: 'pick', i: sel, how: 'wonder' }); setSel(null) }} className="btn bg-amber-400 !px-1 !text-sm disabled:opacity-40">{t('奇观', 'Wonder')} {c.stage < 3 && <Cost cost={E.WONDER[c.stage].cost} size={16} />}</button>
          <button onClick={() => { send({ a: 'pick', i: sel, how: 'sell' }); setSel(null) }} className="btn bg-white/20 !px-1">{t('卖 +3', 'Sell +3')}</button>
        </div>}
      </>}
      {u.phase === 'military' && <Note hot>{t(`邻里交战：左 ${u.battles[me.pid][0]} 右 ${u.battles[me.pid][1]}`, `War: left ${u.battles[me.pid][0]}, right ${u.battles[me.pid][1]}`)}</Note>}
      {u.phase === 'over' && <div className="rounded-2xl bg-white/10 p-3 text-center font-black">
        <div className="cute text-3xl">{c.score.total} {t('分', 'points')}</div>
        {t(`文明 ${c.score.civic} · 奇观 ${c.score.wonder} · 铜钱 ${c.score.coins} · 军事 ${c.score.military} · 科技 ${c.score.science}`, `Civic ${c.score.civic} · Wonder ${c.score.wonder} · Coins ${c.score.coins} · War ${c.score.military} · Science ${c.score.science}`)}
      </div>}
    </div>
  )
}

// one painted landmark per city, in the order of E.CITIES
const LANDMARK = ['whale', 'archive', 'bridge', 'bell', 'stair', 'lotus', 'tortoise']

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useModerator(u.events, name)
  const big = u.order.length <= 4 // room for a tall painting when there is only one row
  return (
    <>
      <div className="absolute flex flex-wrap justify-center content-center gap-3" style={{ left: 5, width: 1010, top: 62, height: 648 }}>
        {u.order.map((p) => {
          const c = u.city[p], done = u.done.includes(p)
          return (
            <div key={p} className="tvpanel flex flex-col items-center gap-1 px-2 py-2" style={{ width: 240, height: big ? 480 : 312, boxShadow: done ? '0 0 0 5px #3d9970' : undefined }}>
              <div className="flex items-center gap-2 w-full">
                <Avatar a={by[p]?.avatar} size={52} />
                <span className="flex-1 min-w-0"><b className="block truncate text-lg leading-5">{name(p)}</b><span className="text-sm font-bold">{tx(t, c.name)}{done && ' ✓'}</span></span>
                <span className="flex flex-col items-center font-black leading-4"><Sprite name="wd-wreath" size={30} />{c.score.total}</span>
              </div>
              <div className={`flex items-center gap-1 w-full ${big ? 'flex-col' : ''}`}>
                <Wonder k={LANDMARK[E.CITIES.indexOf(c.name)]} stage={c.stage} stages={3} size={big ? 210 : 104} color="#E8833A" />
                <div className={`flex flex-col items-center gap-1 ${big ? '' : 'flex-1'}`}>
                  <div className={`grid gap-1 ${big ? 'grid-cols-4' : 'grid-cols-2'}`}>{E.RES.map((r) => <Res key={r} r={r} n={c.prod[r]} size={30} />)}</div>
                  <div className="flex justify-center items-center gap-1 text-base">
                    <span className="inline-flex items-center font-black"><Sprite name="wd-swords" size={26} />{c.shields}</span>
                    <Coin n={c.coins} size={26} />
                    <span className="font-black">🎖{c.mil}</span>
                  </div>
                  <div className="flex items-center gap-1 text-base font-black"><Sprite name="wd-astrolabe" size={22} />{Object.entries(c.sci).filter(([, n]) => n > 0).map(([k, n]) => <span key={k}>{SCI[k]}{n}</span>)}</div>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-1 overflow-hidden" style={{ maxHeight: 62 }}>
                {c.built.slice(-6).map((k, i) => <span key={i} className="no-outline rounded-md px-1 text-xs font-black" style={{ background: KIND[E.CARD[k].kind], color: INK, textShadow: 'none' }}>{t(E.CARD[k].zh, E.CARD[k].en)}</span>)}
              </div>
            </div>
          )
        })}
      </div>
      <Panel id="wonders" icon="🏛️" title={t('七灵古都', 'Spirit Cities')}>
        <div className="cute text-2xl">{t(`时代 ${u.age}`, `Age ${u.age}`)}</div>
        <div className="text-sm font-bold">
          {u.phase === 'draft' && <>{t(`第 ${u.turn}/6 轮 · 传给${u.age === 2 ? '上' : '下'}一位`, `Turn ${u.turn}/6 · pass to the ${u.age === 2 ? 'previous' : 'next'} player`)} <span className="text-amber-300">⏱ {secs(u.deadline)}</span><br />{t(`已选 ${u.done.length}/${u.order.length}`, `${u.done.length}/${u.order.length} chosen`)}</>}
          {u.phase === 'military' && t('⚔️ 邻里交战结算', '⚔️ Neighbours clash')}
          {u.phase === 'over' && t('🏆 最终得分', '🏆 Final score')}
        </div>
        {u.phase === 'military' ? u.order.map((p) => <div key={p} className="flex items-center gap-1 font-black text-sm"><Avatar a={by[p]?.avatar} size={24} /><span className="flex-1 truncate">{name(p)}</span>{u.battles[p].map((n) => (n > 0 ? `+${n}` : n)).join(' / ')}</div>) : <Ranking order={u.order} scores={u.scores} by={by} />}
        {u.order.length <= 5 && <Feed events={u.events} name={name} t={t} n={3} />}
      </Panel>
    </>
  )
}
