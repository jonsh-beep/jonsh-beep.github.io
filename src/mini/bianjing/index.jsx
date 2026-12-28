import { useEffect, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { useT } from '../../i18n'
import { secs, byIdOf, Spectator, R, TVPanel, ActionDock } from '../ui'
import * as E from './engine'
import { BUYABLE, CROWDS, CUT_MAX, DECK_MIN, DISH, EVENTS, FINE, GROUPS, GUESTS, HAND_MAX, LAND, MAX_ROUNDS, OPEN_SEATS, PERMIT_COST, REPAIR_COST, REPAIR_EVERY, SHOPS, SHOP_KEYS, TAX_EVERY, WEATHER, inGroup } from './data'
import { CARD } from './cards'

export const id = 'bianjing', icon = '🍜', zh = '汴京百味街', en = 'Bianjing Food Street', min = 2, max = OPEN_SEATS
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings() {
  return <div className="text-sm opacity-80">{OPEN_SEATS > 4 ? '建店 + 存银两达标获胜：2–4 人 8 店 50 两，5–7 人 7 店 40 两，8–10 人 6 店 30 两 · 约 40–60 分钟 / Shops and silver to win: 8 and 50 (2–4 players), 7 and 40 (5–7), 6 and 30 (8–10)' : '轮末有 8 间店且有 50 两获胜 · 约 40–60 分钟 / 8 shops and 50 silver wins · 40–60 min'}</div>
}

// painted pictures (public/assets/sprites/bj-*.webp); a name not listed here falls back to its emoji
const PAINTED = new Set([
  ...SHOP_KEYS, 'dish1', 'dish2', 'dish3', 'dish4', ...Object.keys(GUESTS), ...Array.from({ length: 23 }, (_, i) => `card${i + 1}`),
  'sunny', 'breeze', 'heat', 'rain', 'snow', 'calm', 'lantern', 'temple', 'harvest', 'price', 'thief', 'tax', 'repair', 'permit', 'officer', 'flyer', 'ingot', 'emblem', 'lot',
])
export const Pic = ({ name, emoji, size = 28 }) => (PAINTED.has(name)
  ? <Sprite name={`bj-${name}`} w={size} h={size} style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }} />
  : <span aria-hidden="true" style={{ fontSize: size * 0.82, lineHeight: 1, display: 'inline-block', width: size, textAlign: 'center', textShadow: 'none', flexShrink: 0 }}>{emoji}</span>)
const ShopPic = ({ k, size }) => <Pic name={k} emoji={SHOPS[k].icon} size={size} />
const DishPic = ({ tier, size }) => <Pic name={`dish${tier}`} emoji={DISH[tier].icon} size={size} />
const GuestPic = ({ k, size }) => <Pic name={k} emoji={GUESTS[k].icon} size={size} />
const Silver = ({ size = 18 }) => <Pic name="ingot" emoji="🪙" size={size} />
const WeatherPic = ({ k, size }) => <Pic name={k} emoji={WEATHER[k].icon} size={size} />
const EventPic = ({ k, size }) => <Pic name={k} emoji={EVENTS[k].icon} size={size} />

const TINT = { washe: '#f9dcd2', youyi: '#d8efd1', yawu: '#d6e6fa' }
const card = { background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }
const PHASE = {
  bid: ['① 竞价抢先手', '① Bid for turn order'], lamp: ['点天灯', 'Sky lantern'], draft: ['② 拿商业牌', '② Take a card'], cards: ['③ 打商业牌', '③ Play cards'], trim: ['弃牌', 'Discard'],
  buy: ['④ 买地·建店·买菜', '④ Buy'], prep: ['⑤ 备菜（删菜）', '⑤ Prep the menu'], serve: ['⑥ 招待客人', '⑥ Serve'], tally: ['本轮结算', 'Round over'], over: ['结束', 'Game over'],
}
const nameIn = (by, p) => by[p]?.name ?? '?'
const say1 = (e, by, t) => t(e.zh, e.en).replaceAll('{0}', nameIn(by, e.who)).replaceAll('{1}', nameIn(by, e.to))

// ---- the die: tumbles for a moment, then shows what was rolled ----
function Die({ n, seq, size = 72 }) {
  const [face, setFace] = useState(n)
  useEffect(() => {
    let k = 0
    const iv = setInterval(() => {
      k++
      setFace(k > 9 ? n : 1 + Math.floor(Math.random() * 6))
      if (k > 9) clearInterval(iv)
    }, 90)
    return () => clearInterval(iv)
  }, [n, seq])
  const PIPS = { 1: [[20, 20]], 2: [[11, 11], [29, 29]], 3: [[11, 11], [20, 20], [29, 29]], 4: [[11, 11], [29, 11], [11, 29], [29, 29]], 5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]], 6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]] }
  return <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={`${n}`}><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="#fffdf5" stroke="#3a2321" strokeWidth="2.6" />{PIPS[face].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={face === 1 ? 5.5 : 3.6} fill={face === 1 || face === 4 ? '#c8473a' : '#3a2321'} />)}</svg>
}
// show a roll for a few seconds after it happens
function useRoll(dice) {
  const [seen, setSeen] = useState(0)
  useEffect(() => {
    if (!dice) return
    const h = setTimeout(() => setSeen(dice.seq), 3500)
    return () => clearTimeout(h)
  }, [dice?.seq])
  return dice && dice.seq !== seen ? dice : null
}

function CardFace({ cid, t, onClick, sel, dim, small, stack }) {
  const c = CARD[cid]
  if (stack) return (
    <div className="rounded-xl p-1 flex flex-col items-center text-center leading-tight w-full" style={{ ...card, background: c.response ? '#efe6fb' : '#fffaf0' }}>
      <Pic name={`card${cid}`} emoji={c.icon} size={34} />
      <span className="font-black text-[11px]">{t(c.zh, c.en)}</span>
    </div>
  )
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="rounded-xl p-1.5 flex gap-1.5 text-left leading-tight w-full" style={{ ...card, background: sel ? '#ffe39a' : c.response ? '#efe6fb' : '#fffaf0', border: `3px solid ${sel ? '#e07b00' : '#24292e'}`, opacity: dim ? 0.55 : 1 }}>
      <Pic name={`card${cid}`} emoji={c.icon} size={small ? 24 : 32} />
      <span className="flex-1 min-w-0">
        <span className="block font-black text-sm">{t(c.zh, c.en)} <span className="opacity-50 font-bold">#{cid}</span></span>
        {!small && <span className="block text-xs font-bold">{t(c.zhText, c.enText)}</span>}
      </span>
    </button>
  )
}

function Guest({ g, t, extra, onClick, dim, sel, mine, tiny }) {
  const who = GUESTS[g.kind]
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="rounded-xl p-1 flex flex-col items-center leading-tight w-full" style={{ ...card, border: `3px solid ${sel ? '#e07b00' : '#24292e'}`, opacity: dim ? 0.5 : 1 }}>
      <GuestPic k={g.kind} size={tiny ? 36 : 44} />
      <span className={`font-black whitespace-nowrap ${tiny ? 'text-[11px]' : 'text-sm'}`}>{t(who.zh, tiny ? who.en.split(' ').pop() : who.en)}</span>
      <span className="text-xs font-black">{t(`点 ${g.eats} 道菜`, `eats ${g.eats}`)}</span>
      <span className="flex gap-0.5">{g.likes.map((k) => <span key={k} className="rounded px-0.5" title={t(SHOPS[k].zh, SHOPS[k].en)} style={{ background: mine?.includes(k) ? '#ffd166' : TINT[SHOPS[k].group] }}><ShopPic k={k} size={tiny ? 17 : 22} /></span>)}</span>
      {extra}
    </button>
  )
}

// ---- TV ----
// one plot on a street, with what is wrong with its shop: a leaking roof, or no licence
function Plot({ p, u, i, w, h, pic, label, t }) {
  const lots = u.lots[p], k = lots[i], owned = lots.length > i
  const broken = k && u.broken[p].includes(k), bare = k && !u.permit[p].includes(k)
  return (
    <div className="relative rounded-lg flex flex-col items-center justify-center" style={{ width: w, height: h, background: broken ? '#cfc6b4' : k ? TINT[SHOPS[k].group] : owned ? '#e9e2cf' : 'transparent', border: owned ? '2px solid #24292e' : '2px dashed rgba(36,41,46,.3)' }}>
      {k ? <><ShopPic k={k} size={pic} />{label && <span className="text-[10px] font-black whitespace-nowrap">{t(SHOPS[k].zh, SHOPS[k].en.split(' ')[0])}</span>}</> : !owned && <span className="text-[10px] font-bold opacity-50">{LAND[i]}</span>}
      {broken && <span className="absolute" style={{ left: -3, top: -5 }}><Pic name="repair" emoji="🔨" size={18} /></span>}
      {bare && <span className="absolute rounded-full font-black flex items-center justify-center" style={{ right: -4, top: -5, width: 15, height: 15, fontSize: 10, background: '#c8473a', color: '#fff' }}>!</span>}
    </div>
  )
}
const Dishes = ({ d }) => [1, 2, 3, 4].filter((x) => d[x]).map((x) => <span key={x} className="inline-block ml-1 whitespace-nowrap"><DishPic tier={x} size={16} />{d[x]}</span>)
const marks = (u, p) => `${u.shield[p] ? ' 🧧' : ''}${u.lamp[p] > 0 ? ' 🎈' : ''}`
const status = (u, p, t) => (u.phase === 'bid' && u.bidIn[p] ? t('已出价', 'bid in') : u.phase === 'prep' && u.ready[p] ? t('备好', 'ready') : u.phase === 'buy' && u.turn == null && !u.todo.includes(p) ? t('买好了', 'done') : '')

function Street({ p, u, by, t }) {
  const n = u.lots[p].filter(Boolean).length, turn = u.turn === p && u.phase !== 'prep'
  return (
    <div className="flex items-center gap-2 rounded-2xl px-2 py-1" style={{ ...card, border: `3px solid ${turn ? '#e07b00' : '#24292e'}`, background: turn ? '#fff0c2' : '#faf6ec' }}>
      <Avatar a={by[p]?.avatar} size={44} />
      <div className="leading-tight" style={{ width: 132 }}>
        <div className="font-black truncate">{u.order.indexOf(p) + 1}. {by[p]?.name}{marks(u, p)}</div>
        <div className="font-black"><Silver />{u.money[p]} · {t('店', 'shops ')} {n}/{u.goal.shops}</div>
      </div>
      <div className="flex gap-1">{LAND.map((_, i) => <Plot key={i} p={p} u={u} i={i} w={46} h={48} pic={28} label t={t} />)}</div>
      <div className="text-xs font-black leading-tight flex-1 text-right">
        <div><Dishes d={u.deck[p]} /></div>
        <div>{t(`商业牌 ${u.cards[p]}`, `${u.cards[p]} cards`)}{status(u, p, t) && ` · ${status(u, p, t)}`}</div>
      </div>
    </div>
  )
}
// five to ten players: two columns of short streets
function SmallStreet({ p, u, by, t }) {
  const n = u.lots[p].filter(Boolean).length, turn = u.turn === p && u.phase !== 'prep'
  return (
    <div className="rounded-xl px-1.5 py-0.5 leading-tight" style={{ ...card, border: `3px solid ${turn ? '#e07b00' : '#24292e'}`, background: turn ? '#fff0c2' : '#faf6ec' }}>
      <div className="flex items-center gap-1 font-black text-sm">
        <Avatar a={by[p]?.avatar} size={24} />
        <span className="flex-1 truncate">{u.order.indexOf(p) + 1}. {by[p]?.name}{marks(u, p)}{status(u, p, t) && <span className="opacity-60 text-xs"> {status(u, p, t)}</span>}</span>
        <span className="whitespace-nowrap"><Silver size={15} />{u.money[p]} · {n}/{u.goal.shops}{t('店', '')}</span>
        <span className="whitespace-nowrap text-xs"><Dishes d={u.deck[p]} /></span>
      </div>
      <div className="flex gap-1 mt-0.5">{LAND.map((_, i) => <Plot key={i} p={p} u={u} i={i} w={39} h={27} pic={24} t={t} />)}</div>
    </div>
  )
}

function Journal({ u, by, t }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="cute text-xl">📒 {t('行动日志 · 判例', 'Log and rulings')}</div>
      <div className="flex flex-col gap-1 overflow-hidden" style={{ textShadow: 'none' }}>
        {[...u.log].reverse().slice(0, 14).map((e) => (
          <div key={e.seq} className="text-sm leading-tight pb-1" style={{ borderBottom: '1px solid rgba(36,41,46,.18)' }}>
            <span className="font-bold">{say1(e, by, t)}</span>
            {e.tip && <div className="text-xs rounded px-1" style={{ background: '#fff0c2' }}>⚖️ {t(e.tip[0], e.tip[1])}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}

export function TV({ v, t }) {
  const u = v.mg, by = byIdOf(v.players), ev = EVENTS[u.event], wx = WEATHER[u.weather], roll = useRoll(u.dice)
  const play = u.pending?.play
  const crowd = u.order.length > 4, shopping = u.phase === 'buy' && u.turn == null
  return (
    <>
      <div className="absolute flex flex-col gap-1.5" style={{ left: 16, top: 62, width: 900 }}>
        <div className="rounded-2xl px-3 py-1 leading-tight" style={card}>
          <div className="flex items-center gap-3">
            <span className="font-black text-xl whitespace-nowrap">{t(`第 ${u.round} 轮`, `Round ${u.round}`)}</span>
            <span className="font-black text-xl whitespace-nowrap">{t(...PHASE[u.phase])}</span>
            {u.turn && !['prep', 'trim'].includes(u.phase) && <span className="font-black text-xl whitespace-nowrap truncate" style={{ color: '#c2410c' }}>{nameIn(by, u.turn)}</span>}
            {shopping && <span className="font-black whitespace-nowrap" style={{ color: '#c2410c' }}>{t(`还有 ${u.todo.length} 人`, `${u.todo.length} still shopping`)}</span>}
            {u.deadline && <span className="font-black whitespace-nowrap">⏳{secs(u.deadline)}s</span>}
            <span className="flex-1 text-right font-black whitespace-nowrap"><WeatherPic k={u.weather} size={30} /> {t(wx.zh, wx.en)}<span className="text-xs font-bold opacity-70">　{t('下一轮', 'next')} </span><WeatherPic k={u.forecast} size={22} /></span>
          </div>
          <div className="flex items-center gap-2 text-sm font-bold">
            <EventPic k={u.event} size={20} /><span className="truncate"><b>{t(ev.zh, ev.en)}</b>{t('：', ': ')}{t(ev.zhText, ev.enText)}　·　{t(wx.zhText, wx.enText)}</span>
            <span className="flex-1 text-right whitespace-nowrap" style={{ color: u.round % TAX_EVERY === 0 ? '#c8473a' : undefined }}><Pic name="tax" emoji="🧾" size={18} /> {u.round % TAX_EVERY === 0 ? t('本轮收商税', 'Tax this round') : t(`${TAX_EVERY - (u.round % TAX_EVERY)} 轮后收税`, `tax in ${TAX_EVERY - (u.round % TAX_EVERY)}`)}</span>
          </div>
        </div>
        <div className={`flex ${u.queue.length > 8 ? 'gap-1' : 'gap-2'}`}>
          {u.queue.map((g, i) => <div key={`${i}-${g.kind}-${g.likes.join()}`} className="flex-1 min-w-0"><Guest g={g} t={t} tiny={u.queue.length > 7} extra={<span className="text-[11px] font-bold opacity-70 whitespace-nowrap">{i ? t(`插队 ${i} 两`, `jump ${i}`) : t('队首免费', 'free')}</span>} /></div>)}
        </div>
        <div className="flex gap-1 items-stretch">
          {u.phase === 'draft' ? (
            u.cardRow.map((cid, i) => <div key={i} className="flex-1 min-w-0"><CardFace cid={cid} t={t} stack={crowd} /></div>)
          ) : (
            u.shopRow.map((k, i) => (
              <div key={`${k}-${i}`} className={`flex-1 min-w-0 rounded-xl flex items-center gap-1 px-1 py-0.5 ${crowd ? 'flex-col text-center' : ''}`} style={{ ...card, background: TINT[SHOPS[k].group] }}>
                <ShopPic k={k} size={crowd ? 34 : 40} />
                <div className="leading-tight text-sm"><div className="font-black whitespace-nowrap">{t(SHOPS[k].zh, crowd ? SHOPS[k].en.split(' ')[0] : SHOPS[k].en)}</div><div className="font-bold whitespace-nowrap text-xs">{t(`造 ${SHOPS[k].price} · 逛 ${SHOPS[k].rent}`, `${SHOPS[k].price} · +${SHOPS[k].rent}`)}</div></div>
              </div>
            ))
          )}
        </div>
        {crowd
          ? <div className="grid grid-cols-2 gap-1">{u.order.map((p) => <SmallStreet key={p} p={p} u={u} by={by} t={t} />)}</div>
          : <div className="flex flex-col gap-1">{u.order.map((p) => <Street key={p} p={p} u={u} by={by} t={t} />)}</div>}
      </div>
      <TVPanel tall><Journal u={u} by={by} t={t} /></TVPanel>
      {play && (
        <div className="absolute rounded-3xl p-3 flex flex-col gap-1" style={{ ...card, left: 260, top: 250, width: 420, borderWidth: 4 }}>
          <div className="cute text-2xl">{nameIn(by, play.by)} {t('打出', 'plays')}{play.args.target ? ` → ${nameIn(by, play.args.target)}` : ''}</div>
          <CardFace cid={play.id} t={t} />
          <div className="font-black text-center">{play.vetoed ? t('🚫 已被驳回…还有人要反驳吗？', '🚫 Vetoed… any counter?') : t('等待回应…', 'Waiting for answers…')}</div>
        </div>
      )}
      {roll && <div className="absolute flex flex-col items-center rounded-3xl p-4" style={{ ...card, left: 400, top: 260 }}><Die n={roll.n} seq={roll.seq} size={120} /><div className="font-black text-xl">{nameIn(by, roll.who)}</div></div>}
      {u.phase === 'over' && (
        <div className="absolute rounded-3xl p-4 flex flex-col gap-1 items-center" style={{ ...card, left: 250, top: crowd ? 90 : 180, width: 440, borderWidth: 4 }}>
          <div className="cute text-4xl">🏆 {nameIn(by, u.winner)}</div>
          <div className="font-black">{u.how === 'goal' ? t(`建满 ${u.goal.shops} 间店，银两达标`, `${u.goal.shops} shops and the silver to match`) : t(`打满 ${MAX_ROUNDS} 轮`, `${MAX_ROUNDS} rounds played`)}</div>
          {u.rank.map((p, i) => <div key={p} className="flex items-center gap-2 w-full font-black"><span>{i + 1}</span><Avatar a={by[p]?.avatar} size={crowd ? 30 : 36} /><span className="flex-1">{by[p]?.name}</span><span>{t('店', 'shops ')} {u.lots[p].filter(Boolean).length} · <Silver />{u.money[p]}</span></div>)}
        </div>
      )}
    </>
  )
}

// ---- phone: what a card needs to know before it can be played ----
const Choice = ({ on, onClick, children, disabled }) => <button type="button" disabled={disabled} onClick={onClick} className="rounded-xl px-2 py-1.5 font-black text-sm leading-tight disabled:opacity-35" style={{ background: on ? '#ffd166' : '#fff', color: '#24292e', border: `2px solid ${on ? '#e07b00' : '#24292e'}` }}>{children}</button>
const Row = ({ title, children }) => <div className="flex flex-col gap-1"><div className="font-black text-sm">{title}</div><div className="flex flex-wrap gap-1">{children}</div></div>
const shopName = (k, t) => <><ShopPic k={k} size={18} /> {t(SHOPS[k].zh, SHOPS[k].en)}</>

function PlaySheet({ cid, u, me, m, by, t, onPlay, onClose }) {
  const c = CARD[cid]
  const [a, setA] = useState({})
  const set = (x) => setA((old) => ({ ...old, ...x }))
  const mine = u.lots[me].filter(Boolean), rivals = u.order.filter((p) => p !== me)
  const rest = m.hand.slice()
  rest.splice(rest.indexOf(cid), 1)
  const toggle = (key, value, max) => setA((old) => {
    const list = old[key] || []
    return { ...old, [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value].slice(-max) }
  })
  const who = (filter) => (
    <Row title={t('选一位对手', 'Pick a rival')}>
      {rivals.map((p) => <Choice key={p} on={a.target === p} disabled={!filter(p)} onClick={() => set({ target: p, theirs: null })}><Avatar a={by[p]?.avatar} size={20} /> {by[p]?.name}</Choice>)}
    </Row>
  )
  let body = null, ready = true
  if (c.need === 'src') {
    body = <Row title={t('从哪里加菜', 'Where from')}><Choice on={a.src === 'kitchen'} onClick={() => set({ src: 'kitchen' })}>{t('后厨翻 2 张（看运气）', '2 from the kitchen (luck)')}</Choice><Choice on={a.src === 'hall'} disabled={!m.hall.length} onClick={() => set({ src: 'hall' })}>{t('雅阁上面 2 张', 'Top of the hall')} {m.hall.map((d, i) => <DishPic key={i} tier={d} size={18} />)}</Choice></Row>
    ready = !!a.src
  } else if (c.need === 'picks') {
    body = <Row title={t('挑 2 家', 'Pick 2')}>{inGroup(c.group).map((k) => <Choice key={k} on={a.picks?.includes(k)} onClick={() => toggle('picks', k, 2)}>{shopName(k, t)}{mine.includes(k) ? ' ✓' : ''}</Choice>)}</Row>
    ready = a.picks?.length === 2
  } else if (c.need === 'opt') {
    body = <Row title={t('拿什么换', 'Trade in')}><Choice on={a.opt === '333'} disabled={u.deck[me][3] < 3} onClick={() => set({ opt: '333' })}>{t('3 道三品', 'Three Grade 3')}</Choice><Choice on={a.opt === '32'} disabled={!u.deck[me][3] || !u.deck[me][2]} onClick={() => set({ opt: '32' })}>{t('三品＋二品', 'Grade 3 + Grade 2')}</Choice></Row>
    ready = !!a.opt
  } else if (c.need === 'swap') {
    body = <>
      {who((p) => u.lots[p].some(Boolean))}
      {a.target && <Row title={t('要对方哪间', 'Take which')}>{u.lots[a.target].filter(Boolean).map((k) => <Choice key={k} on={a.theirs === k} disabled={mine.includes(k)} onClick={() => set({ theirs: k })}>{shopName(k, t)}</Choice>)}</Row>}
      {a.target && <Row title={t('拿你哪间换', 'Give which')}>{mine.map((k) => <Choice key={k} on={a.mine === k} disabled={u.lots[a.target].includes(k)} onClick={() => set({ mine: k })}>{shopName(k, t)}</Choice>)}</Row>}
    </>
    ready = !!(a.target && a.theirs && a.mine)
  } else if (c.need === 'shop') {
    const built = SHOP_KEYS.filter((k) => u.order.some((p) => u.lots[p].includes(k)))
    body = <Row title={t('拆哪一种店', 'Which shop type')}>{built.map((k) => <Choice key={k} on={a.shop === k} onClick={() => set({ shop: k })}>{shopName(k, t)} ×{u.order.filter((p) => u.lots[p].includes(k)).length}{mine.includes(k) ? t('（你也有）', ' (yours too)') : ''}</Choice>)}</Row>
    ready = !!a.shop
  } else if (c.need === 'mode') {
    body = <Row title={t('二选一', 'Choose')}><Choice on={a.mode === 'collect'} onClick={() => set({ mode: 'collect' })}>{t('每人给我 3 两', 'Each pays me 3')}</Choice><Choice on={a.mode === 'give'} onClick={() => set({ mode: 'give' })}>{t('我给每人 2 两', 'I pay each 2')}</Choice></Row>
    ready = !!a.mode
  } else if (c.need === 'stock') {
    body = <Row title={t('二选一', 'Choose')}><Choice on={a.stock === 'two3'} onClick={() => set({ stock: 'two3' })}>{t('2 道三品', 'Two Grade 3')}</Choice><Choice on={a.stock === 'one2'} onClick={() => set({ stock: 'one2' })}>{t('1 道二品', 'One Grade 2')}</Choice></Row>
    ready = !!a.stock
  } else if (c.need === 'dishes') {
    const picked = a.dishes || []
    const left = (d) => u.deck[me][d] - picked.filter((x) => x === d).length
    body = <Row title={t(`点菜撤掉（${picked.length}/2）`, `Tap to remove (${picked.length}/2)`)}>
      {[4, 3, 2, 1].filter((d) => u.deck[me][d]).map((d) => <Choice key={d} disabled={picked.length >= 2 || !left(d)} onClick={() => set({ dishes: [...picked, d] })}><DishPic tier={d} size={18} /> {t(DISH[d].zh, DISH[d].en)} ×{left(d)} · +{DISH[d].price}</Choice>)}
      {picked.length > 0 && <Choice onClick={() => set({ dishes: [] })}>↺ {t('重选', 'Again')} {picked.map((d, i) => <DishPic key={i} tier={d} size={18} />)}</Choice>}
    </Row>
    ready = picked.length === 2
  } else if (c.need === 'target') {
    body = who((p) => u.cards[p] > 0)
    ready = !!a.target
  } else if (c.need === 'duel') {
    body = <>{who((p) => u.cards[p] > 0)}<Row title={t('你出哪张', 'Your card')}>{rest.map((x, i) => <Choice key={i} on={a.mine === x} onClick={() => set({ mine: x })}>#{x} {t(CARD[x].zh, CARD[x].en)}</Choice>)}{!rest.length && <span className="text-sm font-bold">{t('没有别的牌', 'No other card')}</span>}</Row></>
    ready = !!(a.target && a.mine)
  } else if (c.need === 'markets') {
    body = <Row title={t('挑 2 样重洗', 'Pick 2 to reshuffle')}>{[['guests', '客人', 'Guests'], ['shops', '店铺', 'Shops'], ['cards', '商业牌', 'Cards']].map(([k, z, e]) => <Choice key={k} on={a.markets?.includes(k)} onClick={() => toggle('markets', k, 2)}>{t(z, e)}</Choice>)}</Row>
    ready = a.markets?.length === 2
  }
  return (
    <ActionDock tall>
      <CardFace cid={cid} t={t} />
      {body}
      <div className="flex gap-2">
        <button className="btn bg-gray-500 flex-1" onClick={onClose}>{t('先不打', 'Back')}</button>
        <button className="btn bg-amber-500 flex-[2] disabled:opacity-40" disabled={!ready} onClick={() => onPlay(a)}>{t('打出', 'Play it')}</button>
      </div>
    </ActionDock>
  )
}

function ChooseSheet({ u, me, m, by, t, send }) {
  const [c, setC] = useState(null), [s, setS] = useState(null)
  const flood = m.choose.type === 'flood', mine = u.lots[me].filter(Boolean)
  const ready = (!m.hand.length || c != null) && (!flood || !mine.length || s != null)
  return (
    <ActionDock tall>
      <div className="font-black text-lg">{flood ? t('🌊 水患：自选要失去的', '🌊 Flood: choose what to lose') : t(`⚔️ ${nameIn(by, m.choose.by)} 向你斗宝：出一张`, `⚔️ ${nameIn(by, m.choose.by)} duels you: show a card`)}</div>
      {flood && mine.length > 0 && <Row title={t('毁掉哪间店（地基保留）', 'Which shop (the lot stays)')}>{mine.map((k) => <Choice key={k} on={s === k} onClick={() => setS(k)}>{shopName(k, t)}</Choice>)}</Row>}
      {m.hand.length > 0 && <div className="flex flex-col gap-1">{m.hand.map((x, i) => <CardFace key={i} cid={x} t={t} small sel={c === x} onClick={() => setC(x)} />)}</div>}
      <button className="btn bg-amber-500 disabled:opacity-40" disabled={!ready} onClick={() => send({ a: 'choose', card: c, shop: s })}>{t('确定', 'Confirm')}</button>
    </ActionDock>
  )
}

function Stepper({ value, max, onChange }) {
  const Btn = ({ d }) => <button type="button" onClick={() => onChange(Math.max(0, Math.min(max, value + d)))} disabled={d > 0 ? value >= max : value <= 0} className="rounded-xl font-black text-xl disabled:opacity-35" style={{ width: 56, height: 46, background: '#fff', border: '2px solid #24292e' }}>{d > 0 ? '+' : '−'}</button>
  return <div className="flex items-center justify-center gap-4"><Btn d={-1} /><span className="font-black text-3xl w-20 text-center">{value}</span><Btn d={1} /></div>
}

// who a handbill would bring, and the guest it has already brought
function Flyers({ m, money, t, send }) {
  if (m.recruit) return <div className="flex flex-col gap-1"><div className="font-black text-sm"><Pic name="flyer" emoji="📣" size={20} /> {t('传单招来的客人（只招待你，不用插队）', 'Your handbill brought (yours alone, no queue)')}</div><Guest g={m.recruit} t={t} /></div>
  return (
    <Row title={<><Pic name="flyer" emoji="📣" size={20} /> {t('发传单招客（每轮一次，可不发）', 'Hand out bills (once a round, optional)')}</>}>
      {Object.entries(CROWDS).map(([k, c]) => <Choice key={k} disabled={money < c.cost} onClick={() => send({ a: 'flyer', crowd: k })}>{t(`${c.zh} · ${c.cost} 两`, `${c.en} · ${c.cost}`)}<br />{c.kinds.map((g) => <GuestPic key={g} k={g} size={22} />)}</Choice>)}
    </Row>
  )
}

function Turn({ u, m, me, by, t, send }) {
  const [bid, setBid] = useState(1), [open, setOpen] = useState(null), [drop, setDrop] = useState(null)
  useEffect(() => { setOpen(null); setDrop(null) }, [u.phase, u.round])
  const money = u.money[me], mine = u.turn === me
  const note = (zh, en) => <ActionDock><div className="font-black text-center">{t(zh, en)}</div></ActionDock>

  if (m.respond) {
    const play = u.pending.play
    return (
      <ActionDock tall>
        <div className="font-black text-lg">⚠️ {nameIn(by, play.by)} {t('打出', 'plays')}{play.args.target ? ` → ${nameIn(by, play.args.target)}` : ''}{play.vetoed ? t('（已被驳回）', ' (vetoed)') : ''}</div>
        <CardFace cid={play.id} t={t} />
        {m.respond.veto && <button className="btn bg-rose-500" onClick={() => send({ a: 'respond', with: 'veto' })}>🚫 {play.vetoed ? t('打出驳回：让它照常生效', 'Veto the veto') : t('打出「一纸驳回」', 'Veto it')}</button>}
        {m.respond.ward && <button className="btn bg-emerald-600" onClick={() => send({ a: 'respond', with: 'ward' })}>🧧 {t('打出「门神护佑」', 'Ward myself')}</button>}
        <button className="btn bg-gray-500" onClick={() => send({ a: 'respond', with: 'pass' })}>{t('不回应', 'Let it be')}</button>
      </ActionDock>
    )
  }
  if (u.pending) return note('有张牌在等回应…', 'A card is waiting for answers…')
  if (m.choose) return <ChooseSheet u={u} me={me} m={m} by={by} t={t} send={send} />
  if (u.asking) return note(`等 ${u.asking.waiting.map((p) => nameIn(by, p)).join('、')} 选择…`, `Waiting for ${u.asking.waiting.map((p) => nameIn(by, p)).join(', ')}…`)

  switch (u.phase) {
    case 'bid':
      if (m.bid != null) return note(`已出 ${m.bid} 两，等其他人`, `You bid ${m.bid}; waiting`)
      return (
        <ActionDock>
          <div className="font-black text-center">{t('暗中出价：价高者先拿牌、先招待（出的钱会付掉）', 'Bid in secret: highest goes first (you pay your bid)')}</div>
          <Stepper value={Math.min(bid, money)} max={money} onChange={setBid} />
          <button className="btn bg-amber-500" onClick={() => send({ a: 'bid', amt: Math.min(bid, money) })}>{t(`出价 ${Math.min(bid, money)} 两`, `Bid ${Math.min(bid, money)}`)}</button>
        </ActionDock>
      )
    case 'lamp':
      if (!mine) return note(`等 ${nameIn(by, u.turn)} 决定天灯`, `${nameIn(by, u.turn)} is deciding`)
      return (
        <ActionDock>
          <div className="font-black text-center">🎈 {t(`再付 ${u.lampPrice} 两抢到第一？`, `Pay ${u.lampPrice} again to go first?`)}</div>
          <div className="flex gap-2"><button className="btn bg-gray-500 flex-1" onClick={() => send({ a: 'lamp', yes: false })}>{t('不用', 'No')}</button><button className="btn bg-amber-500 flex-1" onClick={() => send({ a: 'lamp', yes: true })}>{t('点天灯', 'Yes')}</button></div>
        </ActionDock>
      )
    case 'draft': {
      if (!mine) return note(`${nameIn(by, u.turn)} 在挑商业牌`, `${nameIn(by, u.turn)} is picking a card`)
      const full = m.hand.length >= HAND_MAX
      return (
        <ActionDock tall>
          <div className="font-black">{t('拿 1 张商业牌', 'Take one card')}</div>
          {full && <Row title={t(`手牌满 ${HAND_MAX} 张：先点一张丢掉`, `Hand full: tap one to drop first`)}>{m.hand.map((x, i) => <Choice key={i} on={drop === x} onClick={() => setDrop(x)}>{t(CARD[x].zh, CARD[x].en)}</Choice>)}</Row>}
          {u.cardRow.map((cid, i) => <CardFace key={i} cid={cid} t={t} dim={full && drop == null} onClick={full && drop == null ? undefined : () => send({ a: 'take', i, drop })} />)}
          <button className="btn bg-gray-500" onClick={() => send({ a: 'take', i: null })}>{t('不拿', 'Skip')}</button>
        </ActionDock>
      )
    }
    case 'cards': {
      if (!mine) return note(`${nameIn(by, u.turn)} 在打牌`, `${nameIn(by, u.turn)} is playing`)
      if (open != null && m.hand.includes(open)) return <PlaySheet key={open} cid={open} u={u} me={me} m={m} by={by} t={t} onClose={() => setOpen(null)} onPlay={(args) => { send({ a: 'play', card: open, args }); setOpen(null) }} />
      return (
        <ActionDock tall>
          <div className="font-black">{t('轮到你打牌（可以打多张）', 'Play cards (as many as you like)')}</div>
          {m.hand.map((x, i) => <CardFace key={i} cid={x} t={t} dim={CARD[x].response} onClick={CARD[x].response ? undefined : () => setOpen(x)} />)}
          {!m.hand.length && <div className="text-sm font-bold">{t('手上没有牌', 'No cards')}</div>}
          <button className="btn bg-amber-500" onClick={() => send({ a: 'done' })}>{t('打完了', 'Done')}</button>
        </ActionDock>
      )
    }
    case 'trim':
      if (!u.todo.includes(me)) return note('等别人弃牌…', 'Others are discarding…')
      return (
        <ActionDock tall>
          <div className="font-black">{t(`手牌超过 ${HAND_MAX} 张：点一张丢掉`, `Over ${HAND_MAX} cards: tap one to discard`)}</div>
          {m.hand.map((x, i) => <CardFace key={i} cid={x} t={t} small onClick={() => send({ a: 'drop', card: x })} />)}
        </ActionDock>
      )
    case 'buy': {
      const together = u.turn == null // a big table shops all at once
      if (together ? !u.todo.includes(me) : !mine) return together ? note('买好了，等其他人', 'Done; waiting') : note(`${nameIn(by, u.turn)} 在置办`, `${nameIn(by, u.turn)} is shopping`)
      const bare = u.lots[me].filter((k) => k && !u.permit[me].includes(k)).length
      const leaking = u.broken[me]
      const lots = u.lots[me], extra = u.event === 'price' && !u.shield[me] ? 1 : 0
      const used = (what) => !u.unlimited[me] && u.bought[me][what] >= 1
      const land = LAND[lots.length]
      return (
        <ActionDock tall>
          <div className="font-black">{u.unlimited[me] ? t('大兴土木：不限次数', 'Building spree: no limits') : t('每样本轮最多 1 次', 'One of each this round')}</div>
          <Choice disabled={land == null || used('land') || money < land} onClick={() => send({ a: 'land' })}>🟫 {land == null ? t('地基已买满', 'No more lots') : t(`买一块地 · ${land} 两`, `Clear a lot · ${land}`)}（{t(`空地 ${lots.filter((x) => !x).length}`, `${lots.filter((x) => !x).length} empty`)}）</Choice>
          <Row title={t('建店（要有空地）', 'Build (needs an empty lot)')}>
            {u.shopRow.map((k, i) => <Choice key={i} disabled={lots.includes(k) || !lots.includes(null) || used('shop') || money < SHOPS[k].price + extra} onClick={() => send({ a: 'build', shop: k })}>{shopName(k, t)}<br />{t(`造价 ${SHOPS[k].price + extra} · 逛 ${SHOPS[k].rent}`, `cost ${SHOPS[k].price + extra} · visit ${SHOPS[k].rent}`)}{lots.includes(k) ? t(' · 已有', ' · owned') : ''}</Choice>)}
          </Row>
          <Row title={t('买菜（菜越好，招待赚越多）', 'Buy a dish')}>
            {BUYABLE.map((d) => <Choice key={d} disabled={used('dish') || money < DISH[d].price + extra} onClick={() => send({ a: 'dish', tier: d })}><DishPic tier={d} size={18} /> {t(DISH[d].zh, DISH[d].en)}<br />{t(`${DISH[d].price + extra} 两 · 上桌 +${DISH[d].value}`, `${DISH[d].price + extra} · earns ${DISH[d].value}`)}</Choice>)}
          </Row>
          {(bare > 0 || leaking.length > 0) && (
            <Row title={t('牌照和维修（不限次数）', 'Licences and repairs (no limit)')}>
              {bare > 0 && <Choice disabled={money < PERMIT_COST} onClick={() => send({ a: 'permit' })}><Pic name="permit" emoji="🪪" size={22} /> {t(`办牌照 ${bare} 间 · ${bare * PERMIT_COST} 两`, `License ${bare} shops · ${bare * PERMIT_COST}`)}<br /><span className="text-xs">{t(`无牌被查每间罚 ${FINE} 两`, `unlicensed: fined ${FINE} each if checked`)}</span></Choice>}
              {leaking.map((k) => <Choice key={k} disabled={money < REPAIR_COST} onClick={() => send({ a: 'repair', shop: k })}><Pic name="repair" emoji="🔨" size={22} /> {t(`修${SHOPS[k].zh} · ${REPAIR_COST} 两`, `Repair ${SHOPS[k].en} · ${REPAIR_COST}`)}</Choice>)}
            </Row>
          )}
          <button className="btn bg-amber-500" onClick={() => send({ a: 'done' })}>{t('买好了', 'Done')}</button>
        </ActionDock>
      )
    }
    case 'prep': {
      if (u.ready[me]) return note('备好菜了，等其他人', 'Ready; waiting')
      const d = u.deck[me], total = d[1] + d[2] + d[3] + d[4]
      return (
        <ActionDock tall>
          <Flyers m={m} money={money} t={t} send={send} />
          <div className="font-black">{t(`删菜：每道 1 两，本轮还可删 ${CUT_MAX - u.cuts[me]} 道（至少留 ${DECK_MIN} 道）`, `Remove dishes: 1 silver each, ${CUT_MAX - u.cuts[me]} left (keep ${DECK_MIN})`)}</div>
          <div className="flex flex-wrap gap-1">{[4, 3, 2, 1].filter((x) => d[x]).map((x) => <Choice key={x} disabled={!m.canCut} onClick={() => send({ a: 'cut', tier: x })}><DishPic tier={x} size={18} /> {t(DISH[x].zh, DISH[x].en)} ×{d[x]}</Choice>)}</div>
          <div className="text-xs font-bold">{t(`菜单共 ${total} 道。删掉差菜，翻到好菜的机会更大。`, `${total} dishes. Fewer poor dishes means better draws.`)}</div>
          <button className="btn bg-amber-500" onClick={() => send({ a: 'done' })}>{t('备好了', 'Ready')}</button>
        </ActionDock>
      )
    }
    case 'serve': {
      if (!mine) return note(`${nameIn(by, u.turn)} 在招待客人`, `${nameIn(by, u.turn)} is serving`)
      const shops = u.lots[me].filter(Boolean)
      return (
        <ActionDock tall>
          <div className="font-black">{t('招待哪位？（亮黄色是你有的店）', 'Serve whom? (yellow = your shops)')}</div>
          <div className="grid grid-cols-3 gap-1">
            {m.recruit && <Guest g={m.recruit} t={t} mine={shops} onClick={() => send({ a: 'serve', i: -1 })} extra={<span className="text-[11px] font-black" style={{ color: '#c2410c' }}>{t('传单客 · 免费', 'your bill · free')}</span>} />}
            {u.queue.map((g, i) => {
              const cost = u.free[me] ? 0 : i
              return <Guest key={i} g={g} t={t} mine={shops} dim={cost > money} onClick={cost > money ? undefined : () => send({ a: 'serve', i })} extra={<span className="text-[11px] font-black">{cost ? t(`插队 ${cost} 两`, `pay ${cost}`) : t('免费', 'free')}</span>} />
            })}
          </div>
        </ActionDock>
      )
    }
    case 'tally': return note('本轮结束，下一轮马上开始', 'Next round soon')
    case 'over': return note(u.winner === me ? '🏆 你赢了！' : `🏆 ${nameIn(by, u.winner)} 胜出`, u.winner === me ? '🏆 You win!' : `🏆 ${nameIn(by, u.winner)} wins`)
    default: return null
  }
}

function MyShop({ u, me, t }) {
  const lots = u.lots[me], d = u.deck[me], mine = lots.filter(Boolean)
  const groups = Object.keys(GROUPS).map((g) => [g, inGroup(g).filter((k) => mine.includes(k)).length])
  return (
    <div className="rounded-2xl p-2 flex flex-col gap-1" style={card}>
      <div className="font-black text-sm">🏘️ {t('我的街', 'My street')} · {mine.length}/{u.goal.shops}</div>
      <div className="flex flex-wrap gap-1">
        {lots.map((k, i) => <span key={i} className="rounded-lg px-1 text-xs font-black" style={{ background: k ? TINT[SHOPS[k].group] : '#e9e2cf', border: '2px solid #24292e' }}>{k ? <>{shopName(k, t)}{u.broken[me].includes(k) && <b style={{ color: '#c2410c' }}> {t('漏', 'leak')}</b>}{!u.permit[me].includes(k) && <b style={{ color: '#c8473a' }}> {t('无牌', 'no licence')}</b>}</> : t('空地', 'empty')}</span>)}
        {!lots.length && <span className="text-xs font-bold opacity-60">{t('还没有地', 'No lots yet')}</span>}
      </div>
      <div className="text-xs font-bold">{groups.map(([g, n]) => `${t(GROUPS[g].zh, GROUPS[g].en)} ${n}/4${n >= 4 ? ' (+2)' : n >= 3 ? ' (+1)' : ''}`).join(' · ')}</div>
      <div className="text-xs font-black">{t('菜单：', 'Menu: ')}{[1, 2, 3, 4].filter((x) => d[x]).map((x) => <span key={x} className="mr-2"><DishPic tier={x} size={16} /> {t(DISH[x].zh, DISH[x].en)}×{d[x]}</span>)}</div>
    </div>
  )
}

export function Phone({ pub: room, me, send }) {
  const u = room.mg, m = me.mg, { t } = useT(), by = byIdOf(room.players), roll = useRoll(u?.dice)
  if (!m || m.spectator) return <Spectator t={t} />
  const ev = EVENTS[u.event], wx = WEATHER[u.weather], p = me.pid
  return (
    <div className="flex-1 min-h-0 flex flex-col" style={{ textShadow: 'none' }}>
      <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-2 p-2">
        <div className="grid grid-cols-3 gap-1 text-center">
          <div className="rounded-xl py-1" style={card}><div className="text-xs font-bold">{t('银两', 'Silver')}</div><div className="font-black text-xl">{u.money[p]}<span className="text-xs">/{u.goal.money}</span></div></div>
          <div className="rounded-xl py-1" style={card}><div className="text-xs font-bold">{t('店铺', 'Shops')}</div><div className="font-black text-xl">{u.lots[p].filter(Boolean).length}<span className="text-xs">/{u.goal.shops}</span></div></div>
          <div className="rounded-xl py-1" style={card}><div className="text-xs font-bold">{t('顺位', 'Order')}</div><div className="font-black text-xl">{u.order.indexOf(p) + 1}<span className="text-xs">/{u.order.length}</span></div></div>
        </div>
        <div className="text-center text-sm font-black text-white">{t(`第 ${u.round} 轮`, `Round ${u.round}`)} · {t(...PHASE[u.phase])}{u.deadline ? ` ⏳${secs(u.deadline)}s` : ''}</div>
        <div className="rounded-xl px-2 py-1 text-xs font-bold flex flex-col" style={card}>
          <span><WeatherPic k={u.weather} size={22} /> <b>{t(wx.zh, wx.en)}</b>{t('：', ': ')}{t(wx.zhText, wx.enText)}　·　{t('下一轮', 'next')} <WeatherPic k={u.forecast} size={18} /> {t(WEATHER[u.forecast].zh, WEATHER[u.forecast].en)}</span>
          <span><EventPic k={u.event} size={22} /> <b>{t(ev.zh, ev.en)}</b>{t('：', ': ')}{t(ev.zhText, ev.enText)}{ev.bad && u.shield[p] ? t('（你有护佑）', ' (you are warded)') : ''}</span>
          <span style={{ color: u.round % TAX_EVERY === 0 ? '#c8473a' : undefined }}><Pic name="tax" emoji="🧾" size={18} /> {u.round % TAX_EVERY === 0 ? t('本轮结束收商税（每 2 间店 1 两）', 'Merchant tax at the end of this round (1 per 2 shops)') : t(`${TAX_EVERY - (u.round % TAX_EVERY)} 轮后收商税`, `Merchant tax in ${TAX_EVERY - (u.round % TAX_EVERY)}`)}　·　<Pic name="officer" emoji="👮" size={18} /> {t('官差随时查牌照', 'officials may check any round')}</span>
        </div>
        {roll && <div className="flex items-center justify-center gap-2 text-white font-black"><Die n={roll.n} seq={roll.seq} size={56} />{nameIn(by, roll.who)}</div>}
        <MyShop u={u} me={p} t={t} />
        <div className="rounded-2xl p-2 text-xs font-bold" style={card}>
          {u.order.map((q) => <div key={q} className="flex items-center gap-1"><Avatar a={by[q]?.avatar} size={18} /><span className="flex-1 truncate">{by[q]?.name}</span><span><Silver size={14} />{u.money[q]} · {t('店', 'shops ')}{u.lots[q].filter(Boolean).length} · {t('牌', 'cards ')}{u.cards[q]}</span></div>)}
        </div>
        {m.hand.length > 0 && u.phase !== 'cards' && <div className="flex flex-col gap-1">{m.hand.map((x, i) => <CardFace key={i} cid={x} t={t} />)}</div>}
        <div className="rounded-2xl p-2 text-xs" style={card}>
          <div className="font-black">📒 {t('最近发生', 'Latest')}</div>
          {[...u.log].reverse().slice(0, 8).map((e) => <div key={e.seq} className="leading-snug">{say1(e, by, t)}{e.tip && <span className="opacity-70"> ⚖️ {t(e.tip[0], e.tip[1])}</span>}</div>)}
        </div>
      </div>
      <Turn u={u} m={m} me={p} by={by} t={t} send={send} />
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">{OPEN_SEATS > 4 ? '开酒楼、建商业街。轮末店铺和银两都达标就赢（2–4 人 8 店 50 两；5–7 人 7 店 40 两；8–10 人 6 店 30 两）；几个人同时达成比银两。 / End a round with enough shops and silver to win: 8 and 50 (2–4), 7 and 40 (5–7), 6 and 30 (8–10); if several do, silver decides.' : '开酒楼、建商业街。轮末有 8 间店且手上 50 两就赢；几个人同时达成比银两。 / End a round with 8 shops and 50 silver to win; if several do, silver decides.'}</R>
      <R k="一轮 A round">① 竞价定顺位 ② 按顺位拿商业牌 ③ 打牌 ④ 买地、建店、买菜、办牌照、修店 ⑤ 删菜、发传单 ⑥ 招待客人。5 人起第 ④ 步大家同时买。 / Bid for order, take a card, play cards, buy (shops, dishes, licences, repairs), trim the menu and hand out bills, serve a guest. From 5 players everybody shops at once.</R>
      <R k="招待 Serving">客人点几道菜，就从你的菜单翻几道，菜价就是收入；客人还会逛他喜欢的店，你有这家店就再收钱。插队挑后面的客人，每跳一位付 1 两。 / A guest’s dishes are drawn from your menu and paid at their value; your shops among the guest’s favourites pay too. Skipping ahead costs 1 per guest.</R>
      <R k="天气 Weather">每轮一种天气，电视上预告下一轮：春风旺游艺，酷暑旺茶水酒肆，大雨逛店减半，大雪客人少点菜、瓦舍旺。 / Each round has weather and a forecast: breeze helps games, heat helps drinks, downpour halves visits, snow means fewer dishes but busy stages.</R>
      <R k="税·修·查 Upkeep">{`每 ${TAX_EVERY} 轮收商税（每 2 间店 1 两）。每 ${REPAIR_EVERY} 轮，3 间店以上的街会坏一间，修好要 ${REPAIR_COST} 两。官差随时查牌照，无牌每间罚 ${FINE} 两。 / Tax every ${TAX_EVERY} rounds (1 per 2 shops). Every ${REPAIR_EVERY} rounds a street of 3+ springs a leak (${REPAIR_COST} to fix). Officials check licences unannounced: ${FINE} a shop without one.`}</R>
      <R k="传单 Handbills">备菜时可花钱发传单，招来指定人群的一位客人，只招待你。 / While prepping you may pay for bills that bring one guest of a chosen crowd, for you alone.</R>
      <R k="成片经营 Districts">同一类 4 家店里有 3 家，每次逛那类多收 1；4 家齐全多收 2。 / Three of a district: +1 a visit there; all four: +2.</R>
      <R k="商业牌 Cards">{`手牌最多 ${HAND_MAX} 张。任何牌都可能被「一纸驳回」打断。 / At most ${HAND_MAX} cards. Any card can be vetoed.`}</R>
      {big && <R k="完整说明 Full list">每张牌、每家店、每种事件的细节，在手机上点 📖 规则。 / Every card, shop and event is listed under 📖 Rules on the phone.</R>}
    </div>
  )
}
