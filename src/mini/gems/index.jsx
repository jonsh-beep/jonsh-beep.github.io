import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel, RulesBox } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { ART as asset, Sprite } from '../../components/art/Art'
import { ALL_CARDS, ELDERS, GOLD, LIMIT, WIN, ELDER_PTS, payment } from './engine'

export const id = 'gems', icon = '💎', zh = '灵石商行', en = 'Spirit Gem Guild', min = 2, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings() {
  return <div className="text-sm opacity-80">无需设置：先到 {WIN} 分（5 人以上 12 分），打完当轮结束 / No settings: first to {WIN} points (12 with 5+ players), then finish the round</div>
}

export function Rules({ big }) {
  return (
    <RulesBox big={big}>
      <R k="目标 Goal">收集法宝，有人达到 15 分（5 人以上 12 分）后打完这一轮，分最高者胜（同分比法宝少）。 / Collect artifacts; once someone has 15 points (12 with 5+ players) the round is finished. Highest wins (ties: fewer cards).</R>
      <R k="行动 Turn">三选一：拿 3 颗不同色灵石（或同色 2 颗，该堆需≥4）；预留 1 张法宝（还有金髓时得 1 个）；购买 1 张法宝。 / One of: take 3 different gems (or 2 alike if 4+ remain); reserve a card (with a gold if any is left); buy a card.</R>
      <R k="折扣 Discount">每张法宝永久减免 1 颗同色费用；金髓可代替任何颜色。 / Each card you own cuts that colour's cost by 1; gold is wild.</R>
      <R k="上限 Limit">手中灵石最多 10 颗，预留最多 3 张。 / Hold at most 10 gems and 3 reserved cards.</R>
      <R k="长老 Elders">折扣达到长老要求即自动来访，+3 分。 / Meet an elder's discounts and they join you for +3.</R>
      <R k="人多 Big table">5–10 人：灵石堆和金髓更多，台面每级翻开 5 张（8 人起 6 张），开局每人白送 2 张（8 人起 3 张）不同颜色的 0 分法宝，每回合 45 秒。 / 5–10 players: bigger gem stacks and more gold, 5 face-up cards per tier (6 from 8 players), everyone starts with 2 free 0-point cards of different colours (3 from 8 players), 45 seconds a turn.</R>
    </RulesBox>
  )
}

// ---- art ----
export const GEM = [
  { zh: '月白', en: 'Moon', fill: '#e8eef8', edge: '#7d8aa8', ink: '#24292e' },
  { zh: '沧蓝', en: 'Tide', fill: '#3b82c4', edge: '#1d4a78', ink: '#fff' },
  { zh: '翠玉', en: 'Jade', fill: '#35a06b', edge: '#17603c', ink: '#fff' },
  { zh: '赤焰', en: 'Ember', fill: '#e0533f', edge: '#8a2a1c', ink: '#fff' },
  { zh: '玄墨', en: 'Ink', fill: '#4b4560', edge: '#211d30', ink: '#fff' },
  { zh: '金髓', en: 'Gold', fill: '#f4bc37', edge: '#8a600c', ink: '#24292e' },
]
// painted gems (gm-*): each colour also has its own shape, so it reads without colour vision
const GEM_PIC = ['white', 'blue', 'green', 'red', 'black', 'gold']
const RELIC_PIC = ['mirror', 'gourd', 'ruyi', 'lantern', 'seal'] // same order as ARTIFACT
const gmPic = (n) => asset(`sprites/gm-${n}.webp`)
export function Gem({ c, s = 22, n, dim }) {
  const g = GEM[c]
  return (
    <svg className="no-outline" viewBox="0 0 24 24" width={s} height={s} style={{ flexShrink: 0, opacity: dim ? 0.35 : 1, overflow: 'visible' }} aria-label={g.en}>
      <image href={gmPic(GEM_PIC[c])} x="-1" y="-1" width="26" height="26" preserveAspectRatio="xMidYMid meet" />
      {n != null && <text x="12" y={c === 3 ? 19 : c === 1 ? 19.5 : 17} textAnchor="middle" fontSize="13" fontWeight="900" fill={g.ink} stroke={g.fill} strokeWidth="2.5" paintOrder="stroke">{n}</text>}
    </svg>
  )
}
// permanent discount: a little jade tablet, square so it is not mistaken for a loose gem
const Disc = ({ c, n, s = 20 }) => <span className="no-outline inline-flex items-center justify-center font-black" style={{ width: s, height: s, borderRadius: 4, background: GEM[c].fill, color: GEM[c].ink, border: `2px solid ${GEM[c].edge}`, fontSize: s * 0.6, lineHeight: 1, textShadow: 'none', opacity: n ? 1 : 0.35, boxSizing: 'border-box' }}>{n}</span>

export const ARTIFACT = [['月华镜', 'Moon Mirror'], ['潮音葫芦', 'Tide Gourd'], ['青竹如意', 'Jade Scepter'], ['赤焰灯', 'Ember Lantern'], ['玄墨印', 'Ink Seal']]
const TIER = [['灵', 'Spirit'], ['玄', 'Mystic'], ['仙', 'Celestial']]
const cardName = (card, t) => t(TIER[card.tier - 1][0] + '·' + ARTIFACT[card.c][0], `${TIER[card.tier - 1][1]} ${ARTIFACT[card.c][1]}`)
const SKY = ['#c9d3ee', '#bfe0ee', '#cdebd3', '#f8d5c4', '#d6d0e4']

export function SpiritCard({ card, w = 74, sel, dim, can }) {
  const h = Math.round(w * 1.34), g = GEM[card.c]
  const costs = card.cost.map((n, c) => [c, n]).filter(([, n]) => n)
  return (
    <span className="no-outline relative block overflow-hidden text-left" style={{ width: w, height: h, borderRadius: w * 0.1, background: '#fffaf0', border: `${sel ? 3 : 2}px solid ${sel ? '#f59e0b' : '#24292e'}`, boxShadow: sel ? '0 0 0 3px #f59e0b' : '0 2px 4px rgba(0,0,0,.35)', color: '#24292e', opacity: dim ? 0.55 : 1, textShadow: 'none', boxSizing: 'border-box' }}>
      <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" className="absolute" style={{ left: 0, top: 0 }}><rect width="100" height="72" fill={SKY[card.c]} /><path d="M0 72 Q25 50 45 66 T100 56V72Z" fill={g.fill} opacity=".3" /></svg>
      <svg viewBox="10 0 80 72" width={w * 0.7} height={w * 0.63} className="absolute" style={{ left: w * 0.24, top: h * 0.2 }}><image href={gmPic(RELIC_PIC[card.c])} x="10" y="0" width="80" height="72" preserveAspectRatio="xMidYMid meet" /></svg>
      <span className="absolute font-black" style={{ left: w * 0.07, top: 0, fontSize: w * 0.3, lineHeight: 1.15 }}>{card.pts || ''}</span>
      <span className="absolute" style={{ right: w * 0.04, top: w * 0.04 }}><Gem c={card.c} s={w * 0.26} /></span>
      <span className="absolute font-black" style={{ right: w * 0.06, bottom: w * 0.02, fontSize: w * 0.13, opacity: 0.6 }}>{'✦'.repeat(card.tier)}</span>
      {can && <span className="absolute font-black" style={{ left: w * 0.38, top: w * 0.03, fontSize: w * 0.2, color: '#1f7a4a' }}>✓</span>}
      <span className="absolute flex flex-col-reverse flex-wrap" style={{ left: w * 0.04, bottom: w * 0.04, maxHeight: w * 0.82, columnGap: 1 }}>{costs.map(([c, n]) => <Gem key={c} c={c} n={n} s={w * 0.27} />)}</span>
    </span>
  )
}
function DeckBack({ tier, n, w, t }) {
  const h = Math.round(w * 1.34)
  return (
    <span className="no-outline flex flex-col items-center justify-center font-black" style={{ width: w, height: h, borderRadius: 8, border: '2px solid #24292e', background: ['#4f8f6a', '#c08a2e', '#5a67a8'][tier - 1], color: '#fff', opacity: n ? 1 : 0.35, textShadow: 'none', boxSizing: 'border-box', lineHeight: 1.2 }}>
      <span style={{ fontSize: Math.max(12, w * 0.22) }}>{t(TIER[tier - 1][0], TIER[tier - 1][1].slice(0, 3))}</span><span style={{ fontSize: Math.max(10, w * 0.15) }}>{'✦'.repeat(tier)}</span><span style={{ fontSize: Math.max(12, w * 0.2) }}>{n}</span>
    </span>
  )
}

const ELDER_NAMES = [['松隐翁', 'Pine Hermit'], ['云鹤姥', 'Crane Matron'], ['寒潭叟', 'Cold-Pool Sage'], ['丹炉师', 'Furnace Master'], ['星盘婆', 'Star Granny'], ['竹笛翁', 'Flute Elder'], ['茶烟客', 'Tea Scholar'], ['石门老', 'Stone Gate'], ['灯下人', 'Lamp Keeper'], ['铁砚公', 'Iron Inkstone']]
// eight painted portraits for ten elders
const FACE = [1, 2, 3, 5, 4, 7, 6, 1, 8, 7]
function ElderFace({ id, s }) {
  return (
    <span className="no-outline shrink-0 overflow-hidden" style={{ width: s, height: s, borderRadius: '50%', background: '#fdeec4', border: '2px solid #24292e', boxSizing: 'border-box' }}>
      <Sprite name={`gm-e${FACE[id]}`} size="100%" />
    </span>
  )
}
function Elder({ id, t, s = 56 }) {
  return (
    <div className="no-outline min-w-0 flex items-center gap-1.5 rounded-xl px-1.5 py-1" style={{ background: '#fff6dc', border: '2px solid #24292e', color: '#24292e', textShadow: 'none' }}>
      <ElderFace id={id} s={s} />
      <div className="min-w-0 leading-tight">
        <div className="font-black truncate" style={{ fontSize: s * 0.27 }}>{t(...ELDER_NAMES[id])} <span style={{ color: '#a8620f' }}>+{ELDER_PTS}</span></div>
        <div className="flex gap-1 mt-1">{ELDERS[id].req.map((n, c) => (n ? <Disc key={c} c={c} n={n} s={s * 0.4} /> : null))}</div>
      </div>
    </div>
  )
}

// up to ten of them in one row on a big table
function ElderMini({ id, t }) {
  return (
    <div className="no-outline relative flex flex-col items-center justify-center gap-0.5 rounded-xl" style={{ width: 84, height: 90, background: '#fff6dc', border: '2px solid #24292e', color: '#24292e', textShadow: 'none', boxSizing: 'border-box' }}>
      <ElderFace id={id} s={40} />
      <span className="absolute font-black" style={{ right: 4, top: 2, fontSize: 13, color: '#a8620f' }}>+{ELDER_PTS}</span>
      <div className="font-black truncate w-full text-center px-0.5 leading-tight" style={{ fontSize: 12 }}>{t(...ELDER_NAMES[id])}</div>
      <div className="flex gap-0.5">{ELDERS[id].req.map((n, c) => (n ? <Disc key={c} c={c} n={n} s={20} /> : null))}</div>
    </div>
  )
}

// ---- phone ----
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [picks, setPicks] = useState([])
  const [sel, setSel] = useState(null)
  const [back, setBack] = useState([])
  const key = `${u.turn}-${u.phase}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setPicks([]); setBack([]) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const act = m.mine && u.phase === 'turn'
  const total = m.gems.reduce((a, b) => a + b, 0)
  const openColours = u.bank.slice(0, 5).filter((x) => x > 0).length
  const need = Math.min(3, openColours)
  const pair = picks.length === 2 && picks[0] === picks[1]
  const okTake = pair || (picks.length === need && need > 0)
  // tap a stack: add it; tap again for a pair when allowed; a third tap clears that colour
  const tapBank = (c) => setPicks((p) => {
    const n = p.filter((x) => x === c).length
    if (n === 0) return p.length === 2 && p[0] === p[1] ? [c] : p.length >= 3 ? p : [...p, c]
    if (n === 1 && u.bank[c] >= 4) return [c, c]
    return p.filter((x) => x !== c)
  })
  const reservedIds = m.reserved.map((c) => c.id)
  // the card being looked at stays open while others play, until it leaves the table
  const live = sel && (sel.tier ? u.decks[sel.tier - 1] > 0 : reservedIds.includes(sel.id) || u.table.flat().some((c) => c?.id === sel.id))
  const selCard = live && !sel.tier ? ALL_CARDS[sel.id] : null
  const afford = (card) => !!payment(card, m.gems, m.bonus)
  const card = (c, w) => <button key={c.id} onClick={() => setSel((s) => (s?.id === c.id ? null : { id: c.id }))}><SpiritCard card={c} w={w} sel={sel?.id === c.id} can={afford(c)} /></button>
  const giveBack = (c) => setBack((b) => (b.length < m.excess && b.filter((x) => x === c).length < m.gems[c] ? [...b, c] : b.filter((x) => x !== c)))
  return (
    <div className="flex-1 flex flex-col p-2 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{u.final ? <span className="text-rose-300">🔔 {t('最后一轮', 'Final round')}</span> : t(`第 ${u.round} 轮`, `Round ${u.round}`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <span>🏆 {u.scores[me.pid]}/{u.win}</span>
      </div>
      {u.phase === 'over' ? <div className="cute text-2xl text-center text-amber-300 pop">{t('胜者', 'Winner')}: <Who p={by[u.order[0]]} /></div>
        : m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{u.phase === 'discard' ? t(`超过 ${LIMIT} 颗，归还 ${m.excess} 颗`, `Over ${LIMIT}: return ${m.excess}`) : t('轮到你了！', 'Your turn!')}</div>
          : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>}

      <div className="rounded-2xl bg-white/10 p-2">
        <div className="flex justify-between text-xs font-black mb-1"><span>{t('我的灵石（上）· 折扣（下）', 'My gems (top) · discounts (bottom)')}</span><span>{total}/{LIMIT}</span></div>
        <div className="grid grid-cols-6 gap-1 justify-items-center">
          {GEM.map((g, c) => (
            <div key={c} className="flex flex-col items-center gap-0.5">
              <Gem c={c} s={34} n={m.gems[c]} dim={!m.gems[c]} />
              {c === GOLD ? <span className="text-[11px] font-black">{t('万能', 'wild')}</span> : <Disc c={c} n={m.bonus[c]} />}
            </div>
          ))}
        </div>
      </div>

      {m.excess > 0 && <div className="rounded-2xl bg-rose-500/20 border-2 border-rose-400 p-2 flex flex-col gap-2">
        <div className="grid grid-cols-6 gap-1">{GEM.map((g, c) => { const k = back.filter((x) => x === c).length; return <button key={c} disabled={!m.gems[c]} onClick={() => giveBack(c)} className={`rounded-xl py-1 flex flex-col items-center ${k ? 'bg-amber-400' : 'bg-white/20'} ${m.gems[c] ? '' : 'opacity-30'}`}><Gem c={c} s={32} n={m.gems[c] - k} /><span className="text-xs font-black">{k ? `-${k}` : ' '}</span></button> })}</div>
        <button disabled={back.length !== m.excess} onClick={() => send({ a: 'discard', gems: back })} className="btn bg-emerald-500 !py-2">{t(`归还 ${back.length}/${m.excess}`, `Return ${back.length}/${m.excess}`)}</button>
      </div>}

      <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="text-xs font-black">{t('灵石堆：点选拿取（点两下＝同色两颗）', 'Gem stacks: tap to pick (twice = a pair)')}</div>
        <div className="grid grid-cols-6 gap-1">
          {GEM.map((g, c) => {
            const k = picks.filter((x) => x === c).length
            return (
              <button key={c} disabled={!act || c === GOLD || !u.bank[c]} onClick={() => tapBank(c)} className={`rounded-xl py-1 flex flex-col items-center ${k ? 'bg-amber-400' : 'bg-white/20'} ${u.bank[c] ? '' : 'opacity-30'}`}>
                <Gem c={c} s={34} n={u.bank[c]} />
                <span className="text-[11px] font-black leading-none mt-0.5">{k ? `+${k}` : t(g.zh, g.en)}</span>
              </button>
            )
          })}
        </div>
        {act && picks.length > 0 && <div className="flex gap-2">
          <button onClick={() => setPicks([])} className="btn bg-white/20 !py-2">{t('清空', 'Clear')}</button>
          <button disabled={!okTake} onClick={() => send({ a: 'take', gems: picks })} className="btn bg-sky-500 flex-1 !py-2">{okTake ? t(`拿取 ${picks.length} 颗`, `Take ${picks.length}`) : t(`选 ${need} 种颜色`, `Pick ${need} colours`)}</button>
        </div>}
        {act && m.stuck && <button onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-2">{t('无事可做，跳过', 'No move — pass')}</button>}
      </div>

      {[3, 2, 1].map((tier) => {
        const row = u.table[tier - 1].map((c, i) => (c ? card(c, 72) : <span key={'e' + i} style={{ width: 72, height: 96 }} />))
        return (
          <div key={tier} className="flex gap-1 justify-center">
            <button disabled={!u.decks[tier - 1]} onClick={() => setSel((s) => (s?.tier === tier ? null : { tier }))} style={{ borderRadius: 8, outline: sel?.tier === tier ? '3px solid #f59e0b' : 'none' }}><DeckBack tier={tier} n={u.decks[tier - 1]} w={36} t={t} /></button>
            {/* five or six face up do not fit across a phone: three to a line */}
            {row.length > 4 ? <div className="grid grid-cols-3 gap-1 content-start">{row}</div> : row}
          </div>
        )
      })}

      {m.reserved.length > 0 && <div className="rounded-2xl bg-white/10 p-2">
        <div className="text-xs font-black mb-1">🔒 {t(`我的预留 ${m.reserved.length}/3（别人看不到）`, `Reserved ${m.reserved.length}/3 (only you)`)}</div>
        <div className="flex gap-2 justify-center">{m.reserved.map((c) => card(c, 82))}</div>
      </div>}

      {u.elders.length > 0 && <div className="grid grid-cols-2 gap-1">{u.elders.map((e) => <Elder key={e} id={e} t={t} s={40} />)}</div>}

      {live && !m.excess && u.phase !== 'over' && <div className="sticky bottom-0 rounded-2xl bg-white/15 p-2 flex gap-3 items-center pop" style={{ zIndex: 5 }}>
        {selCard ? <SpiritCard card={selCard} w={84} /> : <DeckBack tier={sel.tier} n={u.decks[sel.tier - 1]} w={60} t={t} />}
        <div className="flex-1 flex flex-col gap-2 min-w-0">
          <div className="font-black text-sm">{selCard ? cardName(selCard, t) : t('盲抽预留牌堆顶', 'Reserve the top card')}</div>
          {selCard && <button disabled={!act || !afford(selCard)} onClick={() => { setSel(null); send({ a: 'buy', id: selCard.id }) }} className="btn bg-emerald-500 !py-2">{!act ? t('等你的回合', 'Wait your turn') : afford(selCard) ? t('购买', 'Buy') : t('灵石不够', 'Not enough')}</button>}
          {(!selCard || !reservedIds.includes(selCard.id)) && <button disabled={!act || m.reserved.length >= 3} onClick={() => { setSel(null); send(selCard ? { a: 'reserve', id: selCard.id } : { a: 'reserve', tier: sel.tier }) }} className="btn bg-amber-400 text-[#35165f] !py-2">{m.reserved.length >= 3 ? t('预留已满', 'Reserve full') : `${t('预留', 'Reserve')}${u.bank[GOLD] ? t(' +金髓', ' +gold') : ''}`}</button>}
        </div>
        <button onClick={() => setSel(null)} aria-label="close" className="self-start font-black text-xl px-2">✕</button>
      </div>}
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
      if (e.k === 'reserve') say(`${who}预留了一件法宝`, `${who} reserves an artifact`)
      else if (e.k === 'buy' && e.pts >= 3) say(`${who}买下了${e.pts}分的法宝`, `${who} buys a ${e.pts} point artifact`, { priority: 1 })
      else if (e.k === 'elder') say(`${ELDER_NAMES[e.elder][0]}拜访了${who}`, `The ${ELDER_NAMES[e.elder][1]} visits ${who}`, { priority: 2 })
      else if (e.k === 'final') say(`${who}达到${u.win === WIN ? '十五' : '十二'}分，最后一轮！`, `${who} reached ${u.win}. Final round!`, { priority: 3 })
    }
  }, [u.events, u.win, name])
}

function lastLine(e, name, t) {
  if (!e) return null
  const who = e.pid ? name(e.pid) : ''
  if (e.k === 'take') return <>{who} {t('拿了', 'took')} <span className="inline-flex gap-1 align-middle">{e.gems.map((c, i) => <Gem key={i} c={c} s={24} />)}</span></>
  if (e.k === 'reserve') return t(`${who} 预留了一件法宝`, `${who} reserved a card`)
  if (e.k === 'buy') return <>{who} {t('买下', 'bought')} {cardName(ALL_CARDS[e.card], t)}</>
  if (e.k === 'discard') return t(`${who} 归还了 ${e.n} 颗`, `${who} returned ${e.n}`)
  if (e.k === 'pass') return t(`${who} 跳过`, `${who} passed`)
  if (e.k === 'elder') return t(`${ELDER_NAMES[e.elder][0]}拜访了 ${who}`, `${ELDER_NAMES[e.elder][1]} visits ${who}`)
  return null
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useCalls(u, name)
  // "final" and "elder" can follow the move itself, so show the latest move line
  const last = [...u.events].reverse().find((e) => ['take', 'reserve', 'buy', 'discard', 'pass', 'elder'].includes(e.k))
  if (u.order.length > 4) return <BigTable u={u} by={by} last={last} t={t} name={name} />
  return (
    <>
      <div className="absolute flex gap-2 justify-center items-center" style={{ left: 16, top: 66, width: 900, height: 92 }}>
        {u.elders.map((e) => <Elder key={e} id={e} t={t} s={u.elders.length > 4 ? 56 : 64} />)}
      </div>
      {[3, 2, 1].map((tier, r) => (
        <div key={tier} className="absolute flex gap-2 items-center" style={{ left: 30, top: 166 + r * 182 }}>
          <DeckBack tier={tier} n={u.decks[tier - 1]} w={82} t={t} />
          {u.table[tier - 1].map((c, i) => (c ? <span key={c.id} className="pop block"><SpiritCard card={c} w={128} /></span> : <span key={'e' + i} style={{ width: 128, height: 172 }} />))}
        </div>
      ))}

      <div className="absolute grid grid-cols-2 gap-2" style={{ left: 682, top: 168, width: 232 }}>
        {GEM.map((g, c) => (
          <div key={c} className="no-outline rounded-2xl flex flex-col items-center py-1" style={{ background: '#fff6dc', border: '3px solid #24292e', color: '#24292e', textShadow: 'none' }}>
            <Gem c={c} s={62} n={u.bank[c]} dim={!u.bank[c]} />
            <div className="font-black text-base leading-tight">{t(g.zh, g.en)}</div>
          </div>
        ))}
      </div>

      <div className="absolute flex flex-col items-center justify-center text-center gap-2" style={{ left: 680, top: 520, width: 238, height: 186 }}>
        {u.final && u.phase !== 'over' && <div className="cute text-3xl text-amber-300 pulse-badge">🔔 {t('最后一轮', 'Final round')}</div>}
        {u.phase === 'over' ? <div className="tvpanel px-3 py-3 pop"><div className="cute text-3xl">🏆 {name(u.order[0])}</div><div className="font-black text-xl">{u.scores[u.order[0]]} {t('分', 'pts')}</div></div>
          : <>
            <div className="cute text-2xl">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
            {u.phase === 'discard' && <div className="text-lg font-black">{t('正在归还灵石…', 'Returning gems…')}</div>}
          </>}
        <div className="text-lg font-black leading-snug">{lastLine(last, name, t)}</div>
      </div>

      <TVPanel>
        <div className="cute text-2xl mb-1">💎 {t('灵石商行', 'Spirit Gem Guild')} <span className="text-base">{t(`${u.win} 分`, `to ${u.win}`)}</span></div>
        {u.order.map((p) => {
          const q = u.players[p]
          return (
            <div key={p} className="rounded-2xl px-2 py-1 mb-1.5" style={{ border: '2px solid #24292e', background: u.turn === p ? '#ffe9a8' : '#fffaf0' }}>
              <div className="flex items-center gap-2">
                <Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate text-lg">{by[p]?.name}</b>
                <span className="text-xs">🃏{q.cards} 🔒{q.reserved.length}{q.elders.length > 0 && ` 🧓${q.elders.length}`}</span>
                <span className="cute text-3xl leading-none">{u.scores[p]}</span>
              </div>
              <div className="flex justify-between px-1">
                {GEM.map((g, c) => (
                  <span key={c} className="flex flex-col items-center gap-0.5">
                    <Gem c={c} s={28} n={q.gems[c]} dim={!q.gems[c]} />
                    {c === GOLD ? <span style={{ height: 20 }} /> : <Disc c={c} n={q.bonus[c]} />}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </TVPanel>
    </>
  )
}

// 5-10 players: more cards in the middle, the gem bank along the bottom, two-line rows for the players
function BigTable({ u, by, last, t, name }) {
  return (
    <>
      <div className="absolute flex justify-center items-center" style={{ left: 16, top: 66, width: 900, height: 92, gap: 6 }}>
        {u.elders.map((e) => <ElderMini key={e} id={e} t={t} />)}
      </div>
      {[3, 2, 1].map((tier, r) => (
        <div key={tier} className="absolute flex gap-2 items-center justify-center" style={{ left: 16, top: 164 + r * 152, width: 900 }}>
          <DeckBack tier={tier} n={u.decks[tier - 1]} w={82} t={t} />
          {u.table[tier - 1].map((c, i) => (c ? <span key={c.id} className="pop block"><SpiritCard card={c} w={108} /></span> : <span key={'e' + i} style={{ width: 108, height: 145 }} />))}
        </div>
      ))}

      <div className="absolute grid grid-cols-6" style={{ left: 16, top: 622, width: 500, gap: 6 }}>
        {GEM.map((g, c) => (
          <div key={c} className="no-outline rounded-2xl flex flex-col items-center py-0.5" style={{ background: '#fff6dc', border: '3px solid #24292e', color: '#24292e', textShadow: 'none' }}>
            <Gem c={c} s={56} n={u.bank[c]} dim={!u.bank[c]} />
            <div className="font-black text-sm leading-tight whitespace-nowrap">{t(g.zh, g.en)}</div>
          </div>
        ))}
      </div>

      <div className="absolute flex flex-col items-center justify-center text-center" style={{ left: 526, top: 620, width: 390, height: 92 }}>
        {u.phase === 'over' ? <div className="tvpanel px-4 py-2 pop max-w-full"><div className="cute text-2xl truncate">🏆 {name(u.order[0])} · {u.scores[u.order[0]]} {t('分', 'pts')}</div></div>
          : <>
            {u.final && <div className="cute text-xl text-amber-300 pulse-badge leading-tight">🔔 {t('最后一轮', 'Final round')}</div>}
            <div className="cute text-2xl truncate max-w-full">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
            <div className="text-base font-black truncate max-w-full">{u.phase === 'discard' ? t('正在归还灵石…', 'Returning gems…') : lastLine(last, name, t)}</div>
          </>}
      </div>

      <TVPanel>
        <div className="cute text-2xl mb-1 whitespace-nowrap">💎 {t('灵石商行', 'Spirit Gem Guild')} <span className="text-base">{t(`${u.win} 分`, `to ${u.win}`)}</span></div>
        {u.order.map((p) => {
          const q = u.players[p]
          return (
            <div key={p} className="rounded-xl px-1.5 overflow-hidden" style={{ height: 52, marginBottom: 3, border: '2px solid #24292e', background: u.turn === p ? '#ffe9a8' : '#fffaf0', boxSizing: 'border-box' }}>
              <div className="flex items-center gap-1.5" style={{ height: 23 }}>
                <Avatar a={by[p]?.avatar} size={22} /><b className="flex-1 truncate text-base">{by[p]?.name}</b>
                <span className="text-xs whitespace-nowrap">🃏{q.cards} 🔒{q.reserved.length}{q.elders.length > 0 && ` 🧓${q.elders.length}`}</span>
                <span className="cute text-2xl leading-none">{u.scores[p]}</span>
              </div>
              <div className="flex justify-between items-center" style={{ height: 25 }}>
                {GEM.map((g, c) => (
                  <span key={c} className="flex items-center gap-0.5">
                    <Gem c={c} s={24} n={q.gems[c]} dim={!q.gems[c]} />
                    {c !== GOLD && <Disc c={c} n={q.bonus[c]} s={18} />}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </TVPanel>
    </>
  )
}
