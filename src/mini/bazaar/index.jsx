import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel, PhoneTabs, ActionDock } from '../ui'
import { say } from '../../utils/voiceModerator'
import { useT } from '../../i18n'
import * as E from './engine'
import { STALLS, LANDMARKS, TIERS, BIG, BIG_T, copiesFor, isBig, total, priceOf, blocked, rowKeys, has, unitPay, isDouble } from './engine'

export const id = 'bazaar', icon = '🎐', zh = '流动夜市', en = 'Travelling Night Market', min = 2, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// ---- art: emoji until the painted pictures arrive ----
const ART = {
  coin: '🪙',
  skewer: '🍡', tofu: '🧆', squid: '🦑', jelly: '🍧', sugarart: '🍭', ringtoss: '🎯',
  masks: '🎭', shadowplay: '🎎', umbrella: '☂️', herbs: '🍲', silver: '💍', story: '📜',
  ferry: '⛵', bellhall: '🔔', lotuspond: '🪷', teahouse: '🫖', stage: '🎪', shrine: '🛕', kite: '🪁',
}
const PAINTED = true
export const Art = ({ k, size = 40 }) => (PAINTED
  ? <img src={`${import.meta.env?.BASE_URL || './'}assets/${id}/${k}.webp`} alt="" draggable={false} style={{ width: size, height: size, maxWidth: 'none', flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' }} />
  : <span aria-hidden="true" style={{ fontSize: size * 0.85, width: size, height: size, lineHeight: `${size}px`, flexShrink: 0, display: 'inline-block', textAlign: 'center', verticalAlign: 'middle', textShadow: 'none' }}>{ART[k]}</span>)

const INK = '#3a2321'
const PIPS = { 1: [[20, 20]], 2: [[11, 11], [29, 29]], 3: [[11, 11], [20, 20], [29, 29]], 4: [[11, 11], [29, 11], [11, 29], [29, 29]], 5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]], 6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]] }
const Die = ({ n, size = 56 }) => <svg viewBox="0 0 40 40" width={size} height={size}><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="#fffdf5" stroke={INK} strokeWidth="2.6" />{PIPS[n].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={n === 1 ? 5.5 : 3.6} fill={n === 1 || n === 4 ? '#c8473a' : INK} />)}</svg>

const TINT = { all: '#cfe6f8', own: '#d7f0cd', take: '#fbd3cb', grab: '#e4d9f8' }
const KIND = {
  all: ['蓝摊 · 谁掷到都收', 'Blue · pays on anyone\'s roll'],
  own: ['绿摊 · 自己掷到才收', 'Green · your own roll only'],
  take: ['红摊 · 掷的人付你钱', 'Red · the roller pays you'],
  grab: ['紫摊 · 自己掷到向大家收', 'Purple · your roll, all rivals pay'],
}
const paper = { background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }

export const nums = (k, t) => {
  const on = STALLS[k].on
  return on.length > 2 ? `${on[0]}–${on[on.length - 1]}` : on.join(t('、', ', '))
}
export function effect(k, t, pay = STALLS[k].pay) {
  const n = nums(k, t), type = STALLS[k].type
  if (type === 'all') return t(`任何人掷出 ${n}：你收 ${pay}`, `Anyone rolls ${n}: you get ${pay}`)
  if (type === 'own') return t(`你掷出 ${n}：你收 ${pay}`, `You roll ${n}: you get ${pay}`)
  if (type === 'take') return t(`别人掷出 ${n}：他付你 ${pay}`, `A rival rolls ${n}: they pay you ${pay}`)
  return t(`你掷出 ${n}：每位对手付你 ${pay}`, `You roll ${n}: each rival pays you ${pay}`)
}
const thing = (k) => STALLS[k] || LANDMARKS[k]

// why coins moved, in a few words
function reason(f, t) {
  if (f.k === 'buy') return `${LANDMARKS[f.key] ? t('建成地标 ', 'built ') : t('买下 ', 'bought ')}${t(thing(f.key).zh, thing(f.key).en)}`
  if (f.k === 'pity') return t('空手补贴（掷骰没进账）', 'consolation (your roll earned nothing)')
  if (f.k === 'lotus') return t('荷花池（这回合没买）', 'Lotus Pond (bought nothing)')
  if (f.k === 'kite') return t('风筝台（回合开始）', 'Kite Terrace (start of turn)')
  return `${t(STALLS[f.k].zh, STALLS[f.k].en)}${f.count > 1 ? ` ×${f.count}` : ''}${f.shrine ? t('（土地庙少付 1）', ' (shrine: 1 less)') : ''}`
}
const change = (f, p) => (f.to === p ? f.n : f.from === p ? -f.n : null)
const Amount = ({ n }) => <b className="whitespace-nowrap" style={{ color: n > 0 ? '#1f7a4d' : n < 0 ? '#c0392b' : '#6b6f75' }}>{n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '🛡️0'}</b>
const turns = (u) => [...u.ledger].reverse().filter((e) => e.rows.length)
const roundName = (r, t) => (r ? t(`第${r}轮`, `R${r}`) : t('开市', 'Opening'))

// ---- rules ----
const priceLine = (k) => TIERS[LANDMARKS[k].tier].join(' / ')

function Details() {
  const { t } = useT()
  const head = (zh, en) => <div className="cute text-xl mt-2" style={{ color: '#fdeec4' }}>{t(zh, en)}</div>
  return (
    <div className="flex flex-col gap-2 text-sm">
      {head('十二种摊位（每种 12 张牌）', 'The twelve stalls (12 cards of each)')}
      <div className="font-bold">{t(`${BIG}–10 人时牌更多：6 人每种 ${copiesFor(6)} 张，7 人 ${copiesFor(7)}，8 人 ${copiesFor(8)}，9 人 ${copiesFor(9)}，10 人 ${copiesFor(10)}。`, `With ${BIG}–10 players there are more: ${copiesFor(6)} of each at 6 players, ${copiesFor(7)} at 7, ${copiesFor(8)} at 8, ${copiesFor(9)} at 9, ${copiesFor(10)} at 10.`)}</div>
      {['low', 'high'].map((set) => (
        <div key={set} className="flex flex-col gap-1">
          <div className="font-black text-base">{set === 'low' ? t('小点数摊位（1–6）', 'Small-number stalls (1–6)') : t('大点数摊位（7–12，要掷 2 颗才碰得到）', 'Big-number stalls (7–12, need two dice)')}</div>
          {E.STALL_KEYS.filter((k) => STALLS[k].set === set).map((k) => (
            <div key={k} className="flex gap-2 items-center rounded-xl p-1.5" style={{ ...paper, background: TINT[STALLS[k].type] }}>
              <Art k={k} size={32} />
              <div className="flex-1 leading-tight">
                <div className="font-black">{t(STALLS[k].zh, STALLS[k].en)} <span className="font-bold">🎲{nums(k, t)} · {t(`价 ${STALLS[k].cost}`, `costs ${STALLS[k].cost}`)}</span></div>
                <div className="font-bold opacity-80">{t(...KIND[STALLS[k].type])}</div>
                <div>{effect(k, t)}{STALLS[k].type === 'grab' && t('。每人限一座', '. One per player')}</div>
              </div>
            </div>
          ))}
        </div>
      ))}

      {head('七座地标（每局随机出 5 座，价格按你的第 1 / 2 / 3 座）', 'The seven landmarks (5 per game; price for your 1st / 2nd / 3rd)')}
      {E.LANDMARK_KEYS.map((k) => (
        <div key={k} className="flex gap-2 items-center rounded-xl p-1.5" style={{ ...paper, background: '#ffefc4' }}>
          <Art k={k} size={32} />
          <div className="flex-1 leading-tight">
            <div className="font-black">{t(LANDMARKS[k].zh, LANDMARKS[k].en)} <span className="font-bold">{t(`价 ${priceLine(k)}`, `costs ${priceLine(k)}`)}</span></div>
            <div>{t(LANDMARKS[k].zhd, LANDMARKS[k].end)}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-2' : 'text-base gap-3'}`}>
      <R k="目标 Goal">{`有人建成 ${E.WIN} 座地标后，这一轮让所有人走完，再比地标和身家（铜钱加摊位原价）。地标全场共用，每局从 7 座里随机出 5 座，每人每座最多建一次。 / Once someone has ${E.WIN} landmarks the round is played out; then most landmarks, then wealth (coins plus stall prices). Each game shows 5 of 7 landmarks, shared by all; each player may build each one once.`}</R>
      <R k="开市 Opening">{`每人 ${E.START_COINS} 铜钱。掷骰子之前轮流买摊位 ${E.SETUP_ROUNDS} 圈，每次买一座或跳过。第一圈的顺序抽签决定，第二圈倒过来，第三圈重抽；正式第一轮按第一圈的顺序走，之后每一轮重新抽。 / Everyone starts with ${E.START_COINS} coins. Before any dice, take turns buying for ${E.SETUP_ROUNDS} quick rounds: one stall or pass each time. The order of the first round of buying is drawn, the second runs backwards, the third is drawn again; the first real round follows the first draw, and every round after it is drawn afresh.`}</R>
      <R k="回合 Turn">选掷 1 颗或 2 颗骰子，看总点数，摊位收钱，然后从摊位排买一座摊，或建一座地标，或不买。 / Choose 1 or 2 dice, stalls with that total pay out, then buy one stall from the row, or build one landmark, or pass.</R>
      <R k="对子 Doubles">两颗点数相同：这回合做完再走一回合（最多多走一次）。 / Both dice alike: take one more turn after this one (never more than one extra).</R>
      <R k="收钱顺序 Order">先红摊（掷的人付给别人，从他的上一家开始往回付），再蓝摊和绿摊（银行发钱），最后紫摊（对手付给掷的人）。钱不够就付光，不会欠债。 / Red first (the roller pays, starting with the player before them), then blue and green (from the bank), then purple (rivals pay the roller). You pay what you have; nobody goes below zero.</R>
      <R k="空手 Broke">{`自己回合掷完一枚铜钱都没进账，领 ${E.PITY} 铜钱。 / If your own roll brings you no coins at all, take ${E.PITY}.`}</R>
      <R k="摊位排 Row">小点数和大点数各摆 5 种不同的摊；翻到同一种就叠在一起。买走后从牌堆补到 5 种。紫摊每人限一座，当所有人都有了同一种紫摊，它会从排上撤走。 / The row shows 5 different small-number and 5 different big-number stalls; repeats stack. Bought piles refill from the deck. Purple stalls are one per player and leave the market once everyone owns one.</R>
      <R k="同款叠加 Copies">同一种摊买几座，每次就收几倍。 / Owning several of the same stall pays that many times.</R>
      <R k="回合上限 Cap">{`打满 ${E.ROUND_CAP} 轮还没人建成，就比：地标数 → 铜钱加摊位原价总和 → 铜钱 → 座位靠后者。 / After ${E.ROUND_CAP} rounds with no winner: most landmarks, then coins plus stall list prices, then coins, then the later seat.`}</R>
      <R k="超时 Timeout">开市超时会替你挑一座摊；掷骰超时自动掷；买东西超时算不买，钱留着。 / Out of time: an opening stall is picked for you, the dice are rolled for you, and a purchase is skipped (you keep your coins).</R>
      <R k="大桌 Big table">{`${BIG}–10 人：每种摊的牌按人数加量，时间更短（开市 ${BIG_T.setup / 1000} 秒、掷骰 ${BIG_T.roll / 1000} 秒、重掷 ${BIG_T.reroll / 1000} 秒、购买 ${BIG_T.buy / 1000} 秒）。其他规则不变。 / ${BIG}–10 players: more cards of each stall and shorter clocks (opening ${BIG_T.setup / 1000}s, roll ${BIG_T.roll / 1000}s, reroll ${BIG_T.reroll / 1000}s, buy ${BIG_T.buy / 1000}s). Nothing else changes.`}</R>
      {big ? <R k="完整清单 Full list">12 种摊位和 7 座地标的点数、价格、效果，在手机上点 📖 规则看。 / All 12 stalls and 7 landmarks, with numbers, prices and effects, are under 📖 Rules on the phone.</R> : <Details />}
    </div>
  )
}

// ---- phone ----
function MyHistory({ u, me, by, t }) {
  const rows = turns(u).flatMap((e, i) => e.rows.filter((f) => change(f, me) !== null).map((f, j) => ({ e, f, key: `${i}-${j}` })))
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={paper}>
      <div className="font-black">📒 {t('我的收支（最近 3 轮）', 'My coins, last 3 rounds')}</div>
      <div>
        {rows.map(({ e, f, key }) => {
          const other = f.to === me ? f.from : f.to
          return (
            <div key={key} className="flex gap-2 justify-between items-start leading-5 py-0.5" style={{ borderTop: '1px solid rgba(36,41,46,.12)' }}>
              <span><span className="opacity-60">{roundName(e.round, t)} {e.by === me ? t('我', 'me') : by[e.by]?.name}{e.sum != null && ` 🎲${e.sum}`} · </span>{reason(f, t)}{other && <span className="opacity-60">{f.to === me ? t(`（${by[other]?.name} 付的）`, ` (from ${by[other]?.name})`) : t(`（付给 ${by[other]?.name}）`, ` (to ${by[other]?.name})`)}</span>}</span>
              <Amount n={change(f, me)} />
            </div>
          )
        })}
        {!rows.length && <div className="opacity-60">{t('还没有收支', 'No coins moved yet')}</div>}
      </div>
    </div>
  )
}

// why the tapped card cannot be bought, in words
function whyNot(u, me, k, t) {
  const r = blocked(u, me, k)
  if (r === 'money') return t(`钱不够，还差 ${priceOf(u, me, k) - u.coins[me]}`, `Need ${priceOf(u, me, k) - u.coins[me]} more coins`)
  if (r === 'one') return t('紫摊每人限一座，你已经有了', 'Purple stalls are one per player')
  if (r === 'owned') return t('你已经建过这座地标', 'You already built this')
  if (r === 'setup') return t('开市阶段只能买摊位', 'Only stalls during the opening')
  if (r === 'gone') return t('这张已经不在排上了', 'No longer in the row')
  return null
}

// the newest thing that happened to my own coins, one line; a tap opens the whole log
function Latest({ u, me, t, onClick }) {
  const e = turns(u).find((x) => x.rows.some((f) => change(f, me) !== null))
  if (!e) return null
  return (
    <button type="button" onClick={onClick} className="rounded-xl px-2 py-1 text-xs font-bold text-left leading-snug shrink-0" style={paper}>
      📒 {e.rows.filter((f) => change(f, me) !== null).map((f, i) => <span key={i} className="mr-2 whitespace-nowrap"><Amount n={change(f, me)} /> {reason(f, t)}</span>)}
    </button>
  )
}

function StallCard({ u, me, k, t, sel, buying, onClick }) {
  const s = STALLS[k], no = buying ? whyNot(u, me, k, t) : null, mine = u.stalls[me][k] || 0
  return (
    <button type="button" onClick={onClick} className="rounded-xl p-1 flex flex-col items-center text-center leading-tight w-full" style={{ background: TINT[s.type], color: '#24292e', textShadow: 'none', border: `3px solid ${sel ? '#e07b00' : '#24292e'}`, boxShadow: sel ? '0 0 0 3px #f6c667' : '0 2px 0 rgba(36,41,46,.35)', opacity: no ? 0.6 : 1 }}>
      <div className="flex justify-between w-full font-black text-xs"><span className="rounded px-1" style={{ background: '#fffdf5' }}>🎲{nums(k, t)}</span><span>🪙{s.cost}</span></div>
      <Art k={k} size={24} />
      <div className="font-black text-sm">{t(s.zh, s.en)}</div>
      <div className="text-[11px] font-bold">{effect(k, t, unitPay(u, me, k))}</div>
      <div className="text-[11px] font-black opacity-70 mt-auto">{t(`排上${u.row[s.set][k]}`, `${u.row[s.set][k]} on sale`)}{mine > 0 && t(` · 有${mine}`, ` · own ${mine}`)}</div>
    </button>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [turnKey, setTurnKey] = useState(u.turnNo)
  const [tab, setTab] = useState('shop')
  const [seen, setSeen] = useState('')
  if (turnKey !== u.turnNo) { setTurnKey(u.turnNo); setSel(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = m.mine, pid = me.pid
  const setup = u.phase === 'setup', buying = mine && (u.phase === 'buy' || setup)
  // when it is time to buy, show something that can be bought (only stalls during the opening)
  const step = `${u.turnNo}:${u.phase}`
  if (seen !== step) { setSeen(step); if (buying && (setup || (tab !== 'shop' && tab !== 'marks'))) setTab('shop') }
  const ok = sel && m.buyable.includes(sel)
  const coins = u.coins[pid], marks = u.marks[pid]
  const myStalls = E.STALL_KEYS.filter((k) => u.stalls[pid][k])
  const lotus = u.phase === 'buy' && has(u, pid, 'lotuspond')
  const wide = 'btn !px-2 !py-2 flex-1 flex flex-col items-center leading-tight'
  const buyLabel = () => {
    if (!sel) return setup ? t('先点一张摊位卡', 'Tap a stall first') : t('点一张摊位或地标', 'Tap a stall or landmark')
    const name = t(thing(sel).zh, thing(sel).en)
    if (!ok) return `${name}：${whyNot(u, pid, sel, t) || t('现在买不了', 'cannot buy now')}`
    return `${LANDMARKS[sel] ? t('建成', 'Build') : t('买下', 'Buy')} ${name} · 🪙${priceOf(u, pid, sel)}`
  }
  const dice = u.dice && <div key={u.rollNo} className="flex justify-center items-center gap-2 die-toss"><span className="text-sm font-black">{u.rolledBy === pid ? t('我掷出', 'I rolled') : t(`${by[u.rolledBy]?.name} 掷出`, `${by[u.rolledBy]?.name} rolled`)}</span>{u.dice.map((d, i) => <Die key={i} n={d} size={36} />)}<b className="text-2xl">= {total(u)}</b></div>

  // what this player can do right now pops up at the bottom
  const actions = buying ? <ActionDock key="buy">
    <div className="cute text-base text-center leading-tight">{setup ? t(`开市第 ${u.setupRound}/${E.SETUP_ROUNDS} 圈：轮到你进货！`, `Opening ${u.setupRound}/${E.SETUP_ROUNDS}: your buy!`) : t('收完钱了，要买点什么？', 'Paid out. Buy something?')}</div>
    {sel && <div className="text-xs font-bold text-center leading-tight">{STALLS[sel] ? effect(sel, t, unitPay(u, pid, sel)) : t(LANDMARKS[sel].zhd, LANDMARKS[sel].end)}</div>}
    <div className="flex gap-2">
      <button disabled={!ok} onClick={() => { send({ a: 'buy', k: sel }); setSel(null) }} className="btn bg-emerald-500 flex-1 !py-3 !text-base">{buyLabel()}</button>
      <button onClick={() => send({ a: 'pass' })} className="btn bg-white !py-3 !text-base">{lotus ? t(`不买，领 ${E.LOTUS_COINS}`, `Skip, take ${E.LOTUS_COINS}`) : t('不买', 'Skip')}</button>
    </div>
  </ActionDock>
    : mine && u.phase === 'roll' ? <ActionDock key="roll">
      <div className="cute text-lg text-center leading-tight">{u.extra ? t('对子！再掷几颗？', 'Doubles! How many dice?') : t('轮到你了！掷几颗骰子？', 'Your turn! How many dice?')}</div>
      <div className="flex gap-2">
        <button onClick={() => send({ a: 'roll', n: 1 })} className={`${wide} bg-rose-500`}><span>🎲 {t('掷 1 颗', 'Roll 1')}</span><span className="text-xs">{t('点数 1–6', 'Numbers 1–6')}</span></button>
        <button onClick={() => send({ a: 'roll', n: 2 })} className={`${wide} bg-amber-400`}><span>🎲🎲 {t('掷 2 颗', 'Roll 2')}</span><span className="text-xs">{u.extra ? t('2–12（不再加回合）', '2–12, no more extra turns') : t('2–12，对子再走', '2–12, doubles go again')}</span></button>
      </div>
    </ActionDock>
      : mine && u.phase === 'reroll' ? <ActionDock key="reroll">
        {dice}
        <button onClick={() => send({ a: 'keep' })} className="btn bg-emerald-500 !py-3 !text-base">{t(`就要 ${total(u)} 点，开始收钱`, `Keep ${total(u)} and pay out`)}</button>
        <div className="flex gap-2">
          <button onClick={() => send({ a: 'reroll', n: 1 })} className={`${wide} bg-white !text-base`}>{t('钟楼：重掷 1 颗', 'Bell Tower: reroll 1')}</button>
          <button onClick={() => send({ a: 'reroll', n: 2 })} className={`${wide} bg-white !text-base`}>{t('钟楼：重掷 2 颗', 'Bell Tower: reroll 2')}</button>
        </div>
      </ActionDock>
        : null

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 px-3 py-1.5 flex justify-between items-center gap-1 font-black text-white" style={{ background: '#1d4d52', boxShadow: '0 4px 8px rgba(0,0,0,.3)' }}>
        <span className="rounded-full px-3 text-xl flex items-center gap-1 whitespace-nowrap" style={{ background: '#ffe39a', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}><Art k="coin" size={20} /> {coins}</span>
        <span className="text-sm whitespace-nowrap">{t(`地标 ${marks.length}/${E.WIN}`, `Landmarks ${marks.length}/${E.WIN}`)}</span>
        <span className="text-sm whitespace-nowrap">{setup ? t('开市', 'Opening') : u.last ? <b className="text-amber-300">{t('最后一轮！', 'Last round!')}</b> : t(`第 ${u.round} 轮`, `Round ${u.round}`)}</span>
        <span className="text-amber-300 whitespace-nowrap">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col gap-2">
        {u.phase === 'over' ? <div className="rounded-2xl bg-amber-400/20 p-3 text-center cute text-2xl pop shrink-0">🏆 <Who p={by[u.winner]} /> {t('赢了！', 'wins!')}</div>
          : !mine && <div className="text-center text-sm font-black opacity-90">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…{u.next === pid && <span className="text-amber-300"> {t('下一个是你', 'You are next')}</span>}</div>}
        {!(mine && u.phase === 'reroll') && dice}

        {tab !== 'log' && <Latest u={u} me={pid} t={t} onClick={() => setTab('log')} />}

        <PhoneTabs value={tab} onChange={setTab} tabs={[['shop', t('🏪 摊位', '🏪 Stalls')], ['marks', t('🏯 地标', '🏯 Goals')], ['mine', t('🎒 家当', '🎒 Mine')], ['log', t('📒 记录', '📒 Log')]]} />

        {tab === 'shop' && ['low', 'high'].map((set) => (
          <div key={set} className="flex flex-col gap-1">
            <div className="font-black text-sm">{set === 'low' ? t('小点数（掷 1 颗就碰得到）', 'Small numbers (one die)') : t('大点数（7–12，要掷 2 颗）', 'Big numbers (7–12, two dice)')}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {rowKeys(u, set).map((k) => <StallCard key={k} u={u} me={pid} k={k} t={t} sel={sel === k} buying={buying} onClick={() => setSel(k)} />)}
            </div>
          </div>
        ))}

        {tab === 'marks' && <>
          <div className="font-black text-sm">{t('本局地标（建满 3 座获胜）', 'Landmarks this game (build 3 to win)')}</div>
          {u.landmarks.map((k) => {
            const built = marks.includes(k), l = LANDMARKS[k], owners = u.order.filter((p) => u.marks[p].includes(k))
            const no = buying && !built ? whyNot(u, pid, k, t) : null
            return (
              <button key={k} type="button" onClick={() => setSel(k)} className="rounded-2xl p-1.5 flex gap-2 items-center text-left leading-tight shrink-0" style={{ background: built ? '#ffe39a' : '#efe7d4', color: '#24292e', textShadow: 'none', border: `3px solid ${sel === k ? '#e07b00' : '#24292e'}`, boxShadow: sel === k ? '0 0 0 3px #f6c667' : 'none', opacity: no ? 0.65 : 1 }}>
                <Art k={k} size={34} />
                <div className="flex-1">
                  <div className="font-black text-sm">{t(l.zh, l.en)} {built ? t('✅ 已建成', '✅ built') : `🪙${priceOf(u, pid, k)}`}</div>
                  <div className="text-xs">{t(l.zhd, l.end)}</div>
                  {no && <div className="text-xs font-black" style={{ color: '#c0392b' }}>{no}</div>}
                </div>
                <div className={isBig(u) ? 'flex flex-wrap justify-end shrink-0' : 'flex'} style={isBig(u) ? { maxWidth: 72 } : undefined}>{owners.map((p) => <Avatar key={p} a={by[p]?.avatar} size={isBig(u) ? 18 : 22} />)}</div>
              </button>
            )
          })}
        </>}

        {tab === 'mine' && <>
          <div className="font-black text-sm">{t('我的摊位', 'My stalls')}</div>
          <div className="rounded-2xl p-2 text-sm flex flex-col gap-1 shrink-0" style={paper}>
            {myStalls.map((k) => (
              <div key={k} className="flex gap-2 items-center rounded-xl px-1 leading-tight" style={{ background: TINT[STALLS[k].type] }}>
                <Art k={k} size={26} />
                <div className="flex-1 py-0.5"><b>{t(STALLS[k].zh, STALLS[k].en)} ×{u.stalls[pid][k]}</b><div className="text-xs">{effect(k, t, unitPay(u, pid, k) * u.stalls[pid][k])}</div></div>
              </div>
            ))}
            {!myStalls.length && <div className="opacity-60">{t('还没有摊位', 'No stalls yet')}</div>}
          </div>

          <div className="font-black text-sm">{t('大家的家当', 'Everyone\'s market')}</div>
          <div className="rounded-2xl p-2 text-sm flex flex-col gap-1 shrink-0" style={paper}>
            {u.order.map((p) => (
              <div key={p} className="leading-snug" style={{ borderTop: '1px solid rgba(36,41,46,.15)' }}>
                <div className="flex justify-between gap-2"><b className="truncate"><Who p={by[p]} /></b><b className="whitespace-nowrap">🪙{u.coins[p]} · {t(`地标 ${u.marks[p].length}/${E.WIN}`, `${u.marks[p].length}/${E.WIN} landmarks`)}</b></div>
                <div className="text-xs opacity-80">{[...u.marks[p].map((k) => `🏯${t(LANDMARKS[k].zh, LANDMARKS[k].en)}`), ...E.STALL_KEYS.filter((k) => u.stalls[p][k]).map((k) => `${t(STALLS[k].zh, STALLS[k].en)}×${u.stalls[p][k]}`)].join(t('、', ', ')) || '—'}</div>
              </div>
            ))}
          </div>
        </>}

        {tab === 'log' && <MyHistory u={u} me={pid} by={by} t={t} />}
      </div>
      {actions}
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events[u.events.length - 1]?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'roll') { const s = e.dice.reduce((a, b) => a + b, 0); say(`${s}点`, `${s}`) }
      else if (e.k === 'mark') say(`${who}建成了${LANDMARKS[e.key].zh}！`, `${who} built the ${LANDMARKS[e.key].en}!`, { priority: 1 })
      else if (e.k === 'buy') say(`${who}买下${STALLS[e.key].zh}`, `${who} buys the ${STALLS[e.key].en}`)
      else if (e.k === 'again') say(`对子！${who}再来一回合`, `Doubles! ${who} goes again`, { priority: 1 })
      else if (e.k === 'final') say(`${who}建满了地标，这是最后一轮！`, `${who} has every landmark: last round!`, { priority: 2 })
      else if (e.k === 'open') say('开市啦！开始掷骰子', 'The market is open! Roll the dice', { priority: 2 })
      else if (e.k === 'win') say(`${who}赢下了流动夜市！`, `${who} wins the travelling night market!`, { priority: 2 })
    }
  }, [u.events, name])
}

// the last purchase or landmark, in words
function lastDeal(u, name, t) {
  const e = [...u.events].reverse().find((x) => x.k === 'buy' || x.k === 'mark' || x.k === 'pass')
  if (!e) return ''
  if (e.k === 'pass') return t(`${name(e.pid)} 没买`, `${name(e.pid)} bought nothing`)
  return `${name(e.pid)} ${e.k === 'mark' ? t('建成', 'built') : t('买下', 'bought')} ${t(thing(e.key).zh, thing(e.key).en)}`
}

// who got what from the roll on the table, and why: one line a player
function Gains({ u, by, t }) {
  const big = isBig(u)
  const rows = u.order.map((p) => {
    const mine = u.flows.filter((f) => change(f, p) !== null)
    return { p, mine, net: mine.reduce((a, f) => a + change(f, p), 0) }
  }).filter((x) => x.mine.length)
  return (
    <div className={`grid ${big ? 'grid-cols-3 gap-x-1' : 'grid-cols-2 gap-x-2'} gap-y-0.5 overflow-hidden`}>
      {rows.map(({ p, mine, net }) => (
        <div key={p} className={`flex items-center gap-1 rounded-lg px-1 min-w-0 ${big ? 'text-xs' : 'text-sm leading-5'}`} style={{ background: net > 0 ? '#e3f4e8' : net < 0 ? '#fbe5e2' : '#eee', ...(big && { lineHeight: '18px' }) }}>
          <Avatar a={by[p]?.avatar} size={big ? 18 : 20} /><Amount n={net} />
          <span className="truncate font-bold">{mine.map((f) => `${f.k === 'pity' ? t('空手补贴', 'consolation') : t(STALLS[f.k]?.zh || '', STALLS[f.k]?.en || '')} ${change(f, p) > 0 ? '+' : '−'}${f.n}`).join(t('，', ', '))}</span>
        </div>
      ))}
    </div>
  )
}

function History({ u, by, t }) {
  return (
    <div className="flex flex-col gap-1 overflow-hidden" style={{ textShadow: 'none' }}>
      {turns(u).map((e, i) => (
        <div key={`${e.round}-${e.by}-${i}`} className="text-sm leading-5" style={{ borderTop: '1px solid rgba(36,41,46,.18)' }}>
          <span className="font-black opacity-70 mr-1">{roundName(e.round, t)} {by[e.by]?.name}{e.sum != null && ` 🎲${e.sum}`}</span>
          {e.rows.flatMap((f, j) => [f.to, f.from].filter(Boolean).map((p) => (
            <span key={j + p} className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-md px-1 mr-0.5" style={{ background: change(f, p) > 0 ? '#e3f4e8' : change(f, p) < 0 ? '#fbe5e2' : '#eee' }}><Avatar a={by[p]?.avatar} size={16} /><Amount n={change(f, p)} /> {f.k === 'buy' ? t(thing(f.key).zh, thing(f.key).en) : f.k === 'pity' ? t('补贴', 'consolation') : f.k === 'lotus' ? t('荷花池', 'Lotus Pond') : f.k === 'kite' ? t('风筝台', 'Kite Terrace') : t(STALLS[f.k].zh, STALLS[f.k].en)}</span>
          )))}
        </div>
      ))}
      {!turns(u).length && <div className="text-base opacity-60">—</div>}
    </div>
  )
}

const LEFT = 16, ROW_W = 902, GAP = 8, CARD_W = (ROW_W - GAP * 4) / 5

function TVStall({ u, k, t }) {
  const s = STALLS[k], paid = u.flows.some((f) => f.k === k), big = isBig(u)
  return (
    <div className="no-outline rounded-2xl flex flex-col items-center text-center px-1 py-0.5 overflow-hidden" style={{ height: big ? 92 : 132, lineHeight: 1.15, background: TINT[s.type], color: '#24292e', textShadow: 'none', border: `3px solid ${paid ? '#e07b00' : '#24292e'}`, boxShadow: paid ? '0 0 14px 5px #f6c667' : '0 3px 0 rgba(36,41,46,.35)' }}>
      <div className={`flex justify-between w-full font-black ${big ? 'text-sm' : 'text-base'}`}><span className="rounded-md px-1" style={{ background: '#fffdf5' }}>🎲{nums(k, t)}</span><span>×{u.row[s.set][k]}</span><span>🪙{s.cost}</span></div>
      <div className="flex items-center justify-center gap-1"><Art k={k} size={big ? 30 : 40} /><span className={`font-black ${big ? (t(s.zh, s.en).length > 14 ? 'text-xs' : 'text-sm') : 'text-base'} leading-tight`}>{t(s.zh, s.en)}</span></div>
      <div className={`font-bold ${big ? 'text-xs' : 'text-sm'} leading-tight`}>{effect(k, t)}</div>
      {!big && <div className="text-sm leading-tight font-black opacity-70">{t(['蓝摊', '绿摊', '红摊', '紫摊'][['all', 'own', 'take', 'grab'].indexOf(s.type)], ['Blue', 'Green', 'Red', 'Purple'][['all', 'own', 'take', 'grab'].indexOf(s.type)])}</div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  // 2-5 players: one row of boards. 6-10: two rows, and the stalls and landmarks give up some height for them
  const big = isBig(u), per = big ? Math.ceil(n / 2) : n
  const pw = (ROW_W - GAP * (per - 1)) / per, ph = big ? 124 : 146
  const seat = (i) => [LEFT + (i % per) * (pw + GAP), big ? 458 + Math.floor(i / per) * (ph + 6) : 566]
  const home = (p) => (p ? [seat(u.order.indexOf(p))[0] + pw / 2, seat(u.order.indexOf(p))[1] + (big ? 60 : 34)] : big ? [620, 396] : [690, 500])
  const setup = u.phase === 'setup', over = u.phase === 'over'
  const stalls = (set) => {
    const keys = rowKeys(u, set)
    return [0, 1, 2, 3, 4].map((i) => (keys[i] ? <TVStall key={keys[i]} u={u} k={keys[i]} t={t} /> : <div key={`empty-${i}`} className="rounded-2xl" style={{ height: big ? 92 : 132, border: '3px dashed rgba(255,255,255,.35)' }} />))
  }
  const phaseText = u.phase === 'reroll' ? t('要重掷吗？', 'Reroll?') : u.phase === 'buy' ? t('在逛摊子…', 'Shopping…') : u.phase === 'roll' ? (u.extra ? t('对子！再掷一次', 'Doubles! Roll again') : t('选 1 颗或 2 颗', 'Pick 1 or 2 dice')) : ''
  return (
    <>
      <style>{'@keyframes bzcoin{0%{transform:translate(0,0) scale(.6);opacity:1}55%{transform:translate(calc(var(--dx)*.55),calc(var(--dy)*.55 - 60px)) scale(1.35);opacity:1}92%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.9);opacity:0}}'}</style>
      {[['low', 66], ['high', big ? 164 : 204]].map(([set, top]) => (
        <div key={set} className="absolute grid" style={{ left: LEFT, top, width: ROW_W, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: GAP }}>{stalls(set)}</div>
      ))}

      <div className="absolute grid" style={{ left: LEFT, top: big ? 262 : 342, width: ROW_W, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: GAP }}>
        {u.landmarks.map((k) => big ? (
          <div key={k} className="no-outline rounded-2xl flex items-center gap-1 px-1 overflow-hidden" style={{ height: 74, lineHeight: 1.15, background: '#ffefc4', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>
            <Art k={k} size={30} />
            <div className="flex-1 min-w-0">
              <div className="font-black truncate" style={{ fontSize: t(LANDMARKS[k].zh, LANDMARKS[k].en).length > 15 ? 12 : 14 }}>{t(LANDMARKS[k].zh, LANDMARKS[k].en)}</div>
              <div className="font-black text-xs">🪙{priceLine(k)}</div>
              <div className="font-bold" style={{ fontSize: 11 }}>{t(LANDMARKS[k].zhd, LANDMARKS[k].end)}</div>
            </div>
          </div>
        ) : (
          <div key={k} className="no-outline rounded-2xl flex flex-col items-center text-center px-1 py-0.5 overflow-hidden" style={{ height: 110, lineHeight: 1.15, background: '#ffefc4', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>
            <div className="flex items-center justify-center gap-1"><Art k={k} size={28} /><span className="font-black text-base leading-tight">{t(LANDMARKS[k].zh, LANDMARKS[k].en)}</span></div>
            <div className="font-black text-sm leading-tight">🪙{priceLine(k)}</div>
            <div className="font-bold text-sm leading-tight">{t(LANDMARKS[k].zhd, LANDMARKS[k].end)}</div>
          </div>
        ))}
      </div>

      <div className="absolute rounded-2xl flex flex-col items-center justify-center text-center leading-tight" style={{ left: LEFT, top: big ? 340 : 458, width: big ? 300 : 368, height: big ? 112 : 102, background: '#24365a', color: '#fff', border: '3px solid #f4c95d' }}>
        {over ? <>
          <div className="cute text-3xl pop">🏆 {name(u.winner)}</div>
          <div className="text-sm font-bold">{u.capped ? t('回合上限到了：比地标和身家', 'Round limit: decided on landmarks and wealth') : u.order.filter((p) => u.marks[p].length >= E.WIN).length > 1 ? t('多人建满：比身家', 'Several finished: decided on wealth') : t(`建成 ${E.WIN} 座地标！`, `${E.WIN} landmarks built!`)}</div>
        </> : <>
          <div className="cute text-xl flex items-center gap-1"><Avatar a={by[u.turn]?.avatar} size={28} />{t(`轮到 ${name(u.turn)}`, `${name(u.turn)}'s turn`)} ⏱ {secs(u.deadline)}</div>
          {u.next && u.next !== u.turn && <div className="text-sm font-bold opacity-80 truncate max-w-full px-2">{t(`下一个 ${name(u.next)}`, `Next: ${name(u.next)}`)}</div>}
          {setup ? <>
            <div className="cute text-2xl text-amber-300">{t(`开市采购 第 ${u.setupRound}/${E.SETUP_ROUNDS} 圈`, `Opening buys ${u.setupRound}/${E.SETUP_ROUNDS}`)}</div>
            <div className="text-sm font-bold">{t('还不掷骰子，先进货', 'No dice yet: stock your market')}</div>
          </> : <>
            {u.dice ? <div key={u.rollNo} className="die-toss flex items-center gap-2">{u.dice.map((d, i) => <Die key={i} n={d} size={48} />)}<span className="cute text-4xl text-amber-300">{total(u)}</span>{isDouble(u) && <span className="cute text-xl text-amber-300">{t('对子', 'Doubles')}</span>}</div>
              : <div className="cute text-3xl">🎲 {t('掷骰子！', 'Roll!')}</div>}
            <div className="text-sm font-bold">{phaseText}</div>
          </>}
        </>}
      </div>
      <div className="tvpanel absolute px-3 py-1 flex flex-col gap-0.5 overflow-hidden" style={{ left: big ? 324 : 392, top: big ? 340 : 458, width: big ? 594 : 526, height: big ? 112 : 102, borderRadius: 18 }}>
        <div className="font-black text-sm truncate">{u.rolledBy && t(`${name(u.rolledBy)} 掷出 ${total(u)}`, `${name(u.rolledBy)} rolled ${total(u)}`)}{u.rolledBy && lastDeal(u, name, t) && ' · '}{lastDeal(u, name, t) || (u.rolledBy ? '' : t('开市：每人轮流买 3 次', 'Opening: everyone buys up to 3 times'))}</div>
        <Gains u={u} by={by} t={t} />
      </div>

      {big ? u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden" style={{ left: seat(i)[0], top: seat(i)[1], width: pw, height: ph, borderRadius: 16, outline: u.turn === p && !over ? '4px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1 shrink-0" style={{ height: 28 }}><Avatar a={by[p]?.avatar} size={26} /><b className="flex-1 min-w-0 truncate text-base">{by[p]?.name}</b><span className="cute text-xl whitespace-nowrap">🪙{u.coins[p]}</span></div>
          <div className="flex items-center justify-between gap-1 shrink-0">
            <div className="flex gap-0.5">{u.landmarks.map((k) => <span key={k} className="flex" style={u.marks[p].includes(k) ? undefined : { filter: 'grayscale(1)', opacity: 0.22 }}><Art k={k} size={18} /></span>)}</div>
            <b className="text-sm whitespace-nowrap">{u.marks[p].length}/{E.WIN}</b>
          </div>
          <div className="grid grid-cols-5 gap-0.5 content-start">
            {E.STALL_KEYS.filter((k) => u.stalls[p][k]).map((k) => <span key={k} className="flex items-center justify-center rounded-md font-black" style={{ background: TINT[STALLS[k].type], fontSize: 11, height: 18 }}><Art k={k} size={16} />{u.stalls[p][k]}</span>)}
          </div>
        </div>
      )) : u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-2 py-1 flex flex-col gap-0.5 overflow-hidden" style={{ left: LEFT + i * (pw + GAP), top: 566, width: pw, height: 146, borderRadius: 18, outline: u.turn === p && !over ? '5px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1"><Avatar a={by[p]?.avatar} size={30} /><b className="flex-1 truncate text-base">{by[p]?.name}</b><span className="cute text-2xl whitespace-nowrap">🪙{u.coins[p]}</span></div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex gap-0.5">{u.landmarks.map((k) => <span key={k} style={u.marks[p].includes(k) ? undefined : { filter: 'grayscale(1)', opacity: 0.22 }}><Art k={k} size={20} /></span>)}</div>
            <b className="text-sm whitespace-nowrap">{u.marks[p].length}/{E.WIN}</b>
          </div>
          <div className="flex flex-wrap content-start gap-x-1 gap-y-0.5">
            {E.STALL_KEYS.filter((k) => u.stalls[p][k]).map((k) => <span key={k} className="inline-flex items-center text-sm font-black rounded-md pr-0.5 leading-5" style={{ background: TINT[STALLS[k].type] }}><Art k={k} size={19} />{u.stalls[p][k]}</span>)}
          </div>
        </div>
      ))}

      {u.flows.flatMap((f, i) => Array.from({ length: Math.min(f.n, big ? 2 : 3) }, (_, j) => {
        const [x, y] = home(f.from), [x2, y2] = home(f.to)
        return <span key={`${u.rollNo}-${i}-${j}`} className="absolute no-outline pointer-events-none" style={{ left: x - 13, top: y - 13, width: 26, height: 26, zIndex: 20, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff3b0, #f2b53a 60%, #b97a12)', border: `3px solid ${INK}`, '--dx': `${x2 - x}px`, '--dy': `${y2 - y}px`, animation: `bzcoin 1.2s ${0.8 + i * (big ? 0.1 : 0.2) + j * 0.1}s ease-in-out both`, opacity: 0 }} />
      }))}

      <TVPanel tall>
        <div className="cute text-2xl">{icon} {t(zh, en)}</div>
        <div className="text-sm font-bold mb-2">{t(`建满 ${E.WIN} 座地标争胜`, `Build ${E.WIN} landmarks to win`)} · {setup ? t('开市中', 'Opening') : u.last ? <b className="text-rose-600">{t('最后一轮！', 'Last round!')}</b> : t(`第 ${u.round}/${E.ROUND_CAP} 轮`, `Round ${u.round}/${E.ROUND_CAP}`)}</div>
        <div className={big ? 'grid grid-cols-2 gap-x-2' : ''}>
          {[...u.order].sort((a, b) => u.marks[b].length - u.marks[a].length || u.coins[b] - u.coins[a]).map((p) => big
            ? <div key={p} className="flex items-center gap-1 min-w-0 text-sm leading-4 mb-0.5"><Avatar a={by[p]?.avatar} size={30} /><div className="min-w-0"><div className="font-black truncate">{by[p]?.name}</div><div className="font-black whitespace-nowrap">🏯{u.marks[p].length} 🪙{u.coins[p]}</div></div></div>
            : <div key={p} className="flex items-center gap-2 text-lg mb-1"><Avatar a={by[p]?.avatar} size={30} /><b className="flex-1 truncate">{by[p]?.name}</b><b className="whitespace-nowrap">🏯{u.marks[p].length} 🪙{u.coins[p]}</b></div>)}
        </div>
        <div className="mt-1 mb-1 font-black text-base">{t('收支记录（最近 3 轮）', 'Coins, last 3 rounds')}</div>
        <History u={u} by={by} t={t} />
      </TVPanel>
    </>
  )
}
