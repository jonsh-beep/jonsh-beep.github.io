import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { useT } from '../../i18n'
import { secs, byIdOf, Spectator, R, TVPanel, ActionDock, PhoneTabs } from '../ui'
import * as E from './engine'
import {
  ACHIEVEMENTS, AREAS, AREA_KEYS, BUILDS, BUSY, CARDS, DRAGON, EVENTS, FEAST, HAND_MAX, HEAT, HIREABLE, INN_COST, MAX_PLAYERS, MAX_STAFF, NIGHTS, ORDER,
  PRICE_MAX, PRICE_MIN, RUMOR_COST, SLOTS, STAFF, TIERS, UPKEEP,
} from './data'

export const id = 'inn', icon = '🏮', zh = '江湖客栈街', en = 'Jianghu Inn Street', min = 2, max = MAX_PLAYERS
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const { t } = useT(), v = settings?.version === 'longmen' ? 'longmen' : 'jianghu'
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {[['jianghu', t(`江湖客栈 · ${NIGHTS} 晚`, `Jianghu · ${NIGHTS} nights`)], ['longmen', t('龙门客栈 · 喊收山', 'Dragon Gate · call it')]].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={v === k} onClick={() => set?.({ version: k })} className={`btn flex-1 !text-sm ${v === k ? 'bg-amber-500' : 'bg-gray-500'}`}>{label}</button>
        ))}
      </div>
      <div className="text-sm opacity-80">{v === 'jianghu'
        ? t(`打满 ${NIGHTS} 晚，总分最高胜 · 约 40–60 分钟`, `${NIGHTS} nights, best total wins · 40–60 min`)
        : t(`区域可升 5 级；现金满 ${DRAGON.goal} 银可喊收山，最多 ${DRAGON.max} 晚`, `Areas go to level 5; call it at ${DRAGON.goal} silver, ${DRAGON.max} nights at most`)}</div>
    </div>
  )
}

const card = { background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }
const Pic = ({ name, size = 28 }) => <Sprite name={name} w={size} h={size} style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }} />
const AreaPic = ({ k, size }) => <Pic name={AREAS[k].pic} size={size} />
const StaffPic = ({ k, size }) => <Pic name={STAFF[k].pic} size={size} />
const CardPic = ({ k, size }) => <Pic name={CARDS[k].pic} size={size} />
const EventPic = ({ k, size }) => <Pic name={EVENTS[k].pic} size={size} />
const Silver = ({ size = 16 }) => <Pic name="bj-ingot" size={size} />
const PHASE = { open: ['① 开市', '① The night’s news'], prep: ['② 准备（一起）', '② Prepare (all at once)'], turns: ['③ 轮流打牌', '③ Cards, in turn'], result: ['④ 开门迎客', '④ Open for business'], over: ['结束', 'Game over'] }
const nameIn = (by, p) => by[p]?.name ?? '?'
const INKS = ['#c0392b', '#1f6fd0', '#1e8449', '#8e44ad', '#d35400', '#00838f', '#c2185b', '#7b5136', '#6b7a0f', '#3949ab']
const inkOf = (u, p) => INKS[u.ids.indexOf(p) % INKS.length]
const Name = ({ u, by, p }) => <span style={{ color: inkOf(u, p) }}>{nameIn(by, p)}</span>
const fill = (text, u, by, e) => text.split(/(\{[01]\})/).map((x, i) => (x === '{0}' ? <Name key={i} u={u} by={by} p={e.who} /> : x === '{1}' ? <Name key={i} u={u} by={by} p={e.to} /> : x))
const slotsOf = (lv) => ['rooms', ...Object.keys(lv).filter((k) => k !== 'rooms')]
const Dots = ({ n, of }) => <span aria-label={`${n}/${of}`} style={{ letterSpacing: -1, color: '#c2410c', fontSize: 10, lineHeight: 1 }}>{'●'.repeat(n)}<span style={{ opacity: 0.3 }}>{'●'.repeat(Math.max(0, of - n))}</span></span>
const levelsIn = (u, k) => (u.version === 'longmen' ? 5 : AREAS[k].cap.length)

// ---- TV ----
function Slot({ u, q, k, w, t, labelled }) {
  if (!k) return <div className="rounded-lg" style={{ width: w, height: w + (labelled ? 16 : 6), border: '2px dashed rgba(36,41,46,.3)' }} />
  const keeper = q.posts[k], badge = w > 80 ? 32 : 20
  return (
    <div className="relative rounded-lg flex flex-col items-center justify-center" style={{ width: w, height: w + (labelled ? 16 : 6), background: keeper ? '#efe6cf' : '#d9d3c4', border: '2px solid #24292e' }}>
      <AreaPic k={k} size={w - 14} />
      <Dots n={q.lv[k]} of={levelsIn(u, k)} />
      {labelled && <span className={`font-black whitespace-nowrap leading-none ${w > 80 ? 'text-sm' : 'text-[9px]'}`}>{t(AREAS[k].zh, AREAS[k].en.split(' ')[0])}</span>}
      <span className="absolute rounded-full flex items-center justify-center overflow-hidden" style={{ right: -5, top: -6, width: badge, height: badge, background: '#fff', border: `2px solid ${keeper ? '#24292e' : '#c8473a'}` }}>
        {keeper === 'owner' ? <span className="text-[9px] font-black">{t('东', 'me')}</span> : keeper ? <StaffPic k={keeper} size={badge - 2} /> : <span className="text-[10px] font-black" style={{ color: '#c8473a' }}>{t('空', '!')}</span>}
      </span>
    </div>
  )
}
function InnCard({ u, p, by, t, small, roomy }) {
  const q = u.players[p], turn = u.turn === p, areas = slotsOf(q.lv), idle = q.staff.filter((j) => STAFF[j].at?.length === 0)
  const slots = q.inn ? [...areas, ...Array(1 + SLOTS - areas.length).fill(null)] : []
  return (
    <div className={`rounded-2xl px-2 py-1 ${small ? 'flex flex-col gap-1' : 'flex items-center gap-3'}`} style={{ ...card, minHeight: roomy ? 138 : undefined, border: `3px solid ${turn ? '#e07b00' : '#24292e'}`, background: turn ? '#fff0c2' : '#faf6ec' }}>
      <div className="flex items-center gap-1.5 min-w-0" style={small ? undefined : { width: 270 }}>
        <Avatar a={by[p]?.avatar} size={small ? 24 : roomy ? 76 : 44} />
        <div className="min-w-0 flex-1 leading-tight">
          <div className={`flex items-center gap-1 font-black whitespace-nowrap ${small ? 'text-sm' : roomy ? 'text-2xl' : ''}`}>
            <span className="truncate"><Name u={u} by={by} p={p} /></span>
            {q.inn && <span className="rounded px-1 text-[11px]" style={{ background: ['#e8e2d0', '#ffe39a', '#ffc58f'][q.tier] }}>{t(TIERS[q.tier].zh, TIERS[q.tier].en)}</span>}
            {u.phase === 'prep' && q.ready && <span className="text-[11px] opacity-60">{t('备好', 'ready')}</span>}
          </div>
          <div className={`font-black whitespace-nowrap ${small ? 'text-xs' : roomy ? 'text-lg' : 'text-sm'}`}>
            <Silver />{q.cash}<span className="ml-1.5">{t('声望', 'Fame ')} {q.rep}</span>
            {q.lv.casino && <span className="ml-1.5" style={{ color: q.heat >= 6 ? '#c8473a' : undefined }}>{t('风声', 'heat ')} {q.heat}</span>}
            {q.debt > 0 && <span className="ml-1.5" style={{ color: '#c8473a' }}>{t('欠', 'debt ')} {q.debt}</span>}
          </div>
          {q.listing && <div className="text-[11px] font-black whitespace-nowrap" style={{ color: '#1e8449' }}>{t(`挂卖 ${q.listing.qty} 份货 × ${q.listing.price} 银`, `selling ${q.listing.qty} goods at ${q.listing.price}`)}</div>}
        </div>
      </div>
      <div className="flex gap-1.5 items-center">
        {q.inn ? slots.map((k, i) => <Slot key={k || i} u={u} q={q} k={k} w={small ? 46 : roomy ? 100 : 62} t={t} labelled={!small} />) : <span className="text-sm font-bold opacity-50">{t('还没买客栈', 'No inn yet')}</span>}
        {idle.map((j, i) => <span key={i} title={t(STAFF[j].zh, STAFF[j].en)}><StaffPic k={j} size={small ? 24 : roomy ? 52 : 36} /></span>)}
      </div>
    </div>
  )
}

function Log({ u, by, t }) {
  return (
    <div className="flex flex-col gap-1" style={{ textShadow: 'none' }}>
      <div className="cute text-xl">{t('街上见闻', 'Word on the street')}</div>
      {[...u.log].reverse().map((e) => <div key={e.seq} className="text-sm font-bold leading-tight pb-1" style={{ borderBottom: '1px solid rgba(36,41,46,.18)' }}>{fill(t(e.zh, e.en), u, by, e)}</div>)}
    </div>
  )
}

const rumourText = (tight, t) => (tight ? t('风声紧', 'Police about') : t('风声松', 'All quiet'))
const Rumours = ({ u, t }) => u.rumours.map((x, i) => <span key={i} className="rounded-full px-2 font-black whitespace-nowrap text-sm" style={{ background: x ? '#f9dcd2' : '#d8efd1', border: '2px solid #24292e' }}>{rumourText(x, t)}</span>)

const AREA_SHORT = (k, t) => t(AREAS[k].zh.replace('后堂', ''), AREAS[k].en.split(' ')[0])
function Breakdown({ r, t }) {
  const chips = [
    ...r.sales.map((s) => [s.area, `${s.n}×${s.unit}=${s.sum}${s.short ? t(' 缺货', ' short') : ''}`, s.short]),
    r.rooms > 0 && ['rooms', `${r.rooms}`],
    r.casino && ['casino', !r.casino.open ? t('没开', 'shut') : r.casino.caught ? t(`被查 罚${r.fine}`, `raided −${r.fine}`) : `${r.casino.n}=${r.casino.sum}`, r.casino.caught],
  ].filter(Boolean)
  return (
    <span className="flex flex-wrap gap-1 items-center">
      {chips.map(([k, text, bad], i) => <span key={i} className="rounded px-1 whitespace-nowrap text-xs font-black" style={{ background: bad ? '#f9dcd2' : '#eee7d3' }}>{AREA_SHORT(k, t)} {text}</span>)}
      {[[r.orders, '订单', 'orders'], [r.feast, '设宴', 'banquet'], [r.vip, '贵客', 'honoured']].filter((x) => x[0] > 0).map(([n, z, e]) => <span key={z} className="rounded px-1 whitespace-nowrap text-xs font-black" style={{ background: '#fff0c2' }}>{t(z, e)} {n}</span>)}
    </span>
  )
}
const signed = (n) => (n > 0 ? `+${n}` : `${n}`)
function Results({ u, by, t }) {
  const rep = u.report
  return (
    <div className="absolute rounded-3xl p-3 flex flex-col gap-1" style={{ ...card, left: 16, top: 150, width: 900, borderWidth: 4, maxHeight: 555, overflow: 'hidden' }}>
      <div className="flex items-center gap-3">
        <span className="cute text-2xl">{t(`第 ${rep.night} 晚账目`, `Night ${rep.night} accounts`)}</span>
        <span className="font-black" style={{ color: rep.tight ? '#c8473a' : '#1e8449' }}>{t('今晚', 'Tonight: ')}{rumourText(rep.tight, t)}</span>
        <span className="flex-1 text-right text-xs font-bold opacity-70">{t('收入 · 支出 · 净赚 · 现银 · 声望', 'in · out · net · silver · fame')}</span>
      </div>
      {u.order.map((p) => {
        const r = rep.players[p]
        return (
          <div key={p} className="flex items-center gap-2 font-black text-sm" style={{ borderTop: '1px solid rgba(36,41,46,.18)', minHeight: u.order.length > 6 ? 40 : 52 }}>
            <Avatar a={by[p]?.avatar} size={28} />
            <span className="truncate" style={{ width: 90 }}><Name u={u} by={by} p={p} /></span>
            <span className="flex-1 min-w-0"><Breakdown r={r} t={t} /></span>
            <span className="w-10 text-right">{r.income}</span>
            <span className="w-10 text-right opacity-70">{r.expense}</span>
            <span className="w-12 text-right" style={{ color: r.net < 0 ? '#c8473a' : '#1e8449' }}>{signed(r.net)}</span>
            <span className="w-14 text-right"><Silver />{r.cash}</span>
            <span className="w-12 text-right">{r.rep}{r.rep !== r.repWas && <span className="text-xs" style={{ color: r.rep > r.repWas ? '#1e8449' : '#c8473a' }}>({signed(r.rep - r.repWas)})</span>}</span>
          </div>
        )
      })}
    </div>
  )
}

function Winner({ u, by, t }) {
  return (
    <div className="absolute rounded-3xl p-4 flex flex-col gap-1 items-center" style={{ ...card, left: 200, top: 80, width: 540, borderWidth: 4 }}>
      <div className="cute text-4xl"><AreaPic k="rooms" size={52} /> {nameIn(by, u.winner)}</div>
      <div className="font-black">{u.caller.length ? (u.caller.includes(u.winner) ? t('收山成功，冠绝江湖', 'Called it, and won') : t('有人收山，可惜没算准', 'Somebody called it too soon')) : t(`打满 ${u.night} 晚`, `${u.night} nights played`)}</div>
      {u.rank.map((p, i) => (
        <div key={p} className="flex items-center gap-2 w-full font-black">
          <span>{i + 1}</span><Avatar a={by[p]?.avatar} size={u.rank.length > 5 ? 28 : 38} /><span className="flex-1 truncate"><Name u={u} by={by} p={p} /></span>
          <span className="flex gap-1">{Object.entries(u.awards).filter(([, who]) => who.includes(p)).map(([k]) => <span key={k} className="rounded px-1 text-xs" style={{ background: '#fff0c2' }}>{t(...ACHIEVEMENTS[k])}</span>)}</span>
          <span className="w-20 shrink-0 text-right whitespace-nowrap">{u.score[p]}{t(' 分', '')}</span>
        </div>
      ))}
      {u.poisons?.length > 0 && (
        <div className="w-full text-xs font-bold flex flex-wrap gap-x-3 pt-1" style={{ borderTop: '2px solid #24292e' }}>
          <span className="font-black">{t('下毒揭晓：', 'Who poisoned whom:')}</span>
          {u.poisons.slice(-10).map((x, i) => <span key={i}><Name u={u} by={by} p={x.by} /> → <Name u={u} by={by} p={x.target} />{x.blocked ? t('（被挡）', ' (stopped)') : ''}</span>)}
        </div>
      )}
    </div>
  )
}

export function TV({ v, t }) {
  const u = v.mg, by = byIdOf(v.players), ev = EVENTS[u.event], small = u.order.length > 4
  return (
    <>
      <div className="absolute flex flex-col gap-1.5" style={{ left: 16, top: 62, width: 900 }}>
        <div className="rounded-2xl px-3 py-1 leading-tight" style={card}>
          <div className="flex items-center gap-3 whitespace-nowrap">
            <span className="font-black text-xl">{u.version === 'longmen' ? t(`龙门 · 第 ${u.night} 晚`, `Dragon Gate · night ${u.night}`) : t(`第 ${u.night} / ${u.nights} 晚`, `Night ${u.night} / ${u.nights}`)}</span>
            <span className="font-black text-xl">{t(...PHASE[u.phase])}</span>
            {u.turn && <span className="font-black text-xl truncate" style={{ color: '#c2410c' }}>{nameIn(by, u.turn)}</span>}
            {u.deadline && <span className="font-black">{t(`剩 ${secs(u.deadline)} 秒`, `${secs(u.deadline)}s`)}</span>}
            <span className="flex-1 text-right font-black">{u.shut ? t('官市关门', 'Market shut') : <>{t('官市货价', 'Goods')} <Silver size={18} />{u.price}</>}</span>
          </div>
          <div className="flex items-center gap-2 text-sm font-bold">
            <EventPic k={u.event} size={28} /><span className="truncate"><b>{t(ev.zh, ev.en)}</b>{t('：', ': ')}{t(ev.zhText, ev.enText)}</span>
            <span className="flex-1 flex justify-end items-center gap-1 whitespace-nowrap">
              <Rumours u={u} t={t} />
              <span className="opacity-70">{t('挖角榜', 'For hire')}</span>
              {u.board.map((j, i) => <span key={i} className="flex items-center gap-0.5 font-black"><StaffPic k={j} size={26} />{t(STAFF[j].zh, STAFF[j].en)}</span>)}
              {!u.board.length && <span>—</span>}
            </span>
          </div>
          {u.caller.length > 0 && u.phase !== 'over' && <div className="font-black" style={{ color: '#c8473a' }}>{u.caller.map((p) => nameIn(by, p)).join('、')} {t('喊了收山：这是最后一晚！', 'called it: this is the last night!')}</div>}
        </div>
        <div className={small ? 'grid grid-cols-2 gap-1.5' : 'flex flex-col gap-2'}>
          {u.order.map((p) => <InnCard key={p} u={u} p={p} by={by} t={t} small={small} roomy={u.order.length <= 4} />)}
        </div>
      </div>
      <TVPanel tall><Log u={u} by={by} t={t} /></TVPanel>
      {u.phase === 'result' && u.report && <Results u={u} by={by} t={t} />}
      {u.phase === 'over' && <Winner u={u} by={by} t={t} />}
    </>
  )
}

// ---- phone ----
const Choice = ({ on, onClick, children, disabled }) => <button type="button" disabled={disabled} onClick={onClick} className="rounded-xl px-2 py-1.5 font-black text-sm leading-tight disabled:opacity-35" style={{ background: on ? '#ffd166' : '#fff', color: '#24292e', border: `2px solid ${on ? '#e07b00' : '#24292e'}` }}>{children}</button>
const Box = ({ title, children, right }) => <div className="rounded-xl px-2 py-1.5 flex flex-col gap-1" style={card}>{title && <div className="flex items-center gap-2 font-black text-sm"><span className="flex-1">{title}</span>{right}</div>}{children}</div>
const Buy = ({ label, cost, error, onClick, t }) => (
  <button type="button" disabled={!!error} onClick={onClick} className="rounded-xl px-2 py-1 font-black text-sm whitespace-nowrap disabled:opacity-40" style={{ background: '#e07b00', color: '#fff', border: '2px solid #24292e', minWidth: 74 }}>
    {label}{cost != null && <> {cost}{t('银', '')}</>}
  </button>
)
function Stepper({ value, set, min: lo = 0, max: hi }) {
  const v = Math.max(lo, Math.min(hi, value))
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" aria-label="-" onClick={() => set(Math.max(lo, v - 1))} className="rounded-lg w-8 h-8 font-black" style={card}>−</button>
      <span className="w-7 text-center font-black text-lg">{v}</span>
      <button type="button" aria-label="+" onClick={() => set(Math.min(hi, v + 1))} className="rounded-lg w-8 h-8 font-black" style={card}>＋</button>
    </span>
  )
}

// the engine's own checks, run on what this phone knows
const asState = (u, p, m) => ({ version: u.version, night: u.night, ids: u.ids, event: u.event, board: u.board, poisons: [], p: { ...Object.fromEntries(u.ids.map((id) => [id, { ...u.players[id], robbed: u.players[id].protected ? u.night : -9 }])), [p]: { ...u.players[p], ...m, robbed: -9 } } })
const why = (text, t) => (text ? t(...text.split(' / ')) : '')

function AreaRow({ st, u, p, k, q, t, send, editable }) {
  const a = AREAS[k], lv = q.lv[k] || 0, top = levelsIn(u, k), cap = E.capsOf(st, k), error = E.buildError(st, p, k)
  const price = a.price[q.tier]
  return (
    <div className="flex items-center gap-2" style={{ borderTop: '1px solid rgba(36,41,46,.15)', paddingTop: 4 }}>
      <AreaPic k={k} size={38} />
      <div className="flex-1 min-w-0 leading-tight">
        <div className="font-black text-sm">{t(a.zh, a.en)} {lv > 0 && <Dots n={lv} of={top} />}</div>
        <div className="text-[11px] font-bold opacity-70">{t(a.guest[0], a.guest[1])} · {lv ? `${cap[lv - 1]}` : `${cap[0]}`}{t(a.unit[0], ` ${a.unit[1]}`)} × {price}{t('银', '')}{a.goods ? t(' · 耗货', ' · uses goods') : ''}{lv > 0 && lv < top ? t(` → ${cap[lv]}`, ` → ${cap[lv]}`) : ''}</div>
        {lv > 0 && !q.posts[k] && <div className="text-[11px] font-black" style={{ color: '#c8473a' }}>{t('没人守：今晚不接客', 'Unkept: no business tonight')}</div>}
      </div>
      {editable && (lv < top
        ? <Buy t={t} label={lv ? t('升级', 'Raise') : t('建造', 'Build')} cost={E.priceToRaise(st, p, k)} error={error} onClick={() => send({ a: 'build', area: k })} />
        : <span className="text-xs font-black opacity-50">{t('满级', 'max')}</span>)}
    </div>
  )
}

function InnTab({ st, u, p, m, q, t, send, editable }) {
  if (!q.inn) return (
    <Box title={t('先买下客栈', 'Buy your inn first')}>
      <div className="text-sm font-bold">{t(`${INN_COST} 银，带大堂和 1 级客房，另有 ${SLOTS} 格空地。`, `${INN_COST} silver: a hall, level 1 rooms and ${SLOTS} empty lots.`)}</div>
      {editable && <Buy t={t} label={t('买下客栈', 'Buy the inn')} cost={INN_COST} error={E.innError(st, p)} onClick={() => send({ a: 'inn' })} />}
    </Box>
  )
  const next = TIERS[q.tier + 1]
  const built = AREA_KEYS.filter((k) => q.lv[k]), rest = AREA_KEYS.filter((k) => !q.lv[k])
  return (
    <>
      <Box title={t(`我的客栈 · ${TIERS[q.tier].zh}`, `My inn · ${TIERS[q.tier].en}`)}>
        {next && <div className="text-[11px] font-bold opacity-70">{t(`升到${next.zh}：${next.types} 种区域（现 ${E.types(q)}）· 升级 ${next.ups} 次（现 ${E.ups(q)}）· 声望 ${next.rep}（现 ${q.rep}）`, `${next.en} needs ${next.types} areas (have ${E.types(q)}), ${next.ups} raises (${E.ups(q)}), fame ${next.rep} (${q.rep})`)}</div>}
        <div className="text-[11px] font-bold opacity-70">{t(`经营费每晚 ${E.upkeepOf(q)} 银（每级 ${UPKEEP}）`, `Upkeep ${E.upkeepOf(q)} a night (${UPKEEP} a level)`)}</div>
        {editable && <div className="text-[11px] font-black" style={{ color: m.built >= BUILDS ? '#c8473a' : '#1e8449' }}>{m.built >= BUILDS ? t('今晚已经动过工，明晚再建', 'Today’s building job is done') : t(`今晚还能建造或升级 ${BUILDS - m.built} 次`, `${BUILDS - m.built} building job left tonight`)}</div>}
        {built.map((k) => <AreaRow key={k} st={st} u={u} p={p} k={k} q={q} t={t} send={send} editable={editable} />)}
      </Box>
      <Box title={t(`可建的区域（空地 ${SLOTS - E.types(q)}）`, `Can be built (${SLOTS - E.types(q)} lots free)`)}>
        {E.types(q) < SLOTS ? rest.map((k) => <AreaRow key={k} st={st} u={u} p={p} k={k} q={q} t={t} send={send} editable={editable} />) : <div className="text-sm font-bold opacity-60">{t('空地用完了', 'No lots left')}</div>}
      </Box>
    </>
  )
}

function StaffTab({ st, p, q, t, send, editable }) {
  const gaps = E.unkept(q), at = q.posts
  return (
    <>
      <Box title={t(`员工 ${q.staff.length}/${MAX_STAFF} · 工钱每晚 ${E.wagesOf(q)} 银`, `Workers ${q.staff.length}/${MAX_STAFF} · wages ${E.wagesOf(q)} a night`)}>
        <div className="text-sm font-black" style={{ color: gaps.length ? '#c8473a' : '#1e8449' }}>{gaps.length ? t(`还缺 ${gaps.length} 个人手`, `${gaps.length} more hand(s) needed`) : t('各处都有人守', 'Every post is kept')}</div>
        <div className="text-[11px] font-bold opacity-70">{t('岗位自动分配，东家自己算一个人手。', 'Posts are filled automatically; you count as one hand.')}</div>
        {q.staff.map((j, i) => {
          const where = Object.keys(at).find((k) => at[k] === j && q.staff.indexOf(j) === i)
          return (
            <div key={i} className="flex items-center gap-2">
              <StaffPic k={j} size={32} />
              <span className="flex-1 font-black text-sm">{t(STAFF[j].zh, STAFF[j].en)}<span className="text-xs opacity-60">　{where ? t(AREAS[where].zh, AREAS[where].en) : ''}</span></span>
              {editable && <button type="button" onClick={() => send({ a: 'fire', job: j })} className="rounded-lg px-2 text-xs font-black" style={card}>{t('辞退', 'Dismiss')}</button>}
            </div>
          )
        })}
      </Box>
      {editable && q.inn && (
        <Box title={t('雇人', 'Hire')}>
          {HIREABLE.map((j) => (
            <div key={j} className="flex items-center gap-2" style={{ borderTop: '1px solid rgba(36,41,46,.15)', paddingTop: 4 }}>
              <StaffPic k={j} size={36} />
              <div className="flex-1 min-w-0 leading-tight"><div className="font-black text-sm">{t(STAFF[j].zh, STAFF[j].en)}<span className="text-xs opacity-60">　{t(`工钱 ${STAFF[j].wage}/晚`, `${STAFF[j].wage} a night`)}</span></div><div className="text-[11px] font-bold opacity-70">{t(STAFF[j].zhText, STAFF[j].enText)}</div></div>
              <Buy t={t} label={t('雇', 'Hire')} cost={STAFF[j].cost} error={E.hireError(st, p, j)} onClick={() => send({ a: 'hire', job: j })} />
            </div>
          ))}
        </Box>
      )}
    </>
  )
}

function Stalls({ st, u, p, q, by, t, send, can }) {
  const [n, setN] = useState({})
  const selling = u.ids.filter((id) => id !== p && u.players[id].listing)
  if (!selling.length) return <div className="text-sm font-bold opacity-60">{t('现在没人挂卖', 'Nobody is selling')}</div>
  return selling.map((id) => {
    const { qty, price } = u.players[id].listing, want = Math.max(1, Math.min(n[id] ?? 1, qty))
    return (
      <div key={id} className="flex items-center gap-2">
        <Avatar a={by[id]?.avatar} size={28} />
        <span className="flex-1 min-w-0 truncate font-black text-sm">{by[id]?.name}<span className="text-xs opacity-60">　{t(`${qty} 份 × ${price} 银`, `${qty} at ${price}`)}</span></span>
        {can && <><Stepper value={want} set={(v) => setN({ ...n, [id]: v })} min={1} max={qty} /><Buy t={t} label={t('买', 'Buy')} cost={want * price} error={!q.inn || E.buyFromError(st, p, id, want)} onClick={() => send({ a: 'buyFrom', from: id, n: want })} /></>}
      </div>
    )
  })
}

function GoodsTab({ st, u, p, m, q, by, t, send, editable }) {
  const [n, setN] = useState(5), [qty, setQty] = useState(1), [price, setPrice] = useState(3)
  const mine = q.listing?.qty || 0, room = Math.max(0, m.store - m.goods - mine), short = Math.max(0, m.wanted - m.goods)
  const top = Math.max(1, Math.min(room, u.shut ? 1 : Math.floor(q.cash / u.price)))
  return (
    <>
      <Box title={t(`我的货 ${m.goods} 份（货仓 ${m.store}）`, `My goods ${m.goods} (store ${m.store})`)} right={<Pic name="gt-rice" size={30} />}>
        <div className="text-[11px] font-bold opacity-70">{t(`今晚大约要用 ${m.wanted} 份`, `About ${m.wanted} needed tonight`)}{m.wanted > m.goods ? t(`，还差 ${short}`, `, ${short} short`) : ''}</div>
        {editable && q.inn && (u.shut ? <div className="text-sm font-black" style={{ color: '#c8473a' }}>{t('断粮：官市关门，只能向别人买', 'Famine: the market is shut')}</div> : (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-black text-sm">{t(`官市 ${u.price} 银/份`, `Market: ${u.price} each`)}</span>
            <Stepper value={n} set={setN} min={1} max={top} />
            <Buy t={t} label={t('进货', 'Buy')} cost={Math.min(n, top) * u.price} error={E.goodsError(st, p, Math.min(n, top))} onClick={() => send({ a: 'goods', n: Math.min(n, top) })} />
            {short > 0 && !E.goodsError(st, p, Math.min(short, top)) && <Buy t={t} label={t(`补齐 ${Math.min(short, top)}`, `Fill ${Math.min(short, top)}`)} cost={Math.min(short, top) * u.price} onClick={() => send({ a: 'goods', n: Math.min(short, top) })} />}
          </div>
        ))}
        {editable && q.inn && !u.shut && q.cash < u.price && m.creditLeft > 0 && <Buy t={t} label={t('向官市赊 1 份', 'Take 1 on credit')} error={E.creditError(st, p, 1)} onClick={() => send({ a: 'credit', n: 1 })} />}
      </Box>
      <Box title={t('向别人买', 'Buy from players')}><Stalls st={st} u={u} p={p} q={{ ...q, goods: m.goods }} by={by} t={t} send={send} can={editable || u.turn === p} /></Box>
      <Box title={t('挂卖我的货', 'Sell my goods')}>
        {mine > 0 && <div className="flex items-center gap-2"><span className="flex-1 font-black text-sm">{t(`挂着 ${mine} 份 × ${q.listing.price} 银`, `${mine} on offer at ${q.listing.price}`)}</span><Choice onClick={() => send({ a: 'list', qty: 0 })}>{t('撤回', 'Withdraw')}</Choice></div>}
        {m.goods + mine > 0 ? (
          <div className="flex items-center gap-2 flex-wrap text-sm font-black">
            {t('份数', 'Qty')} <Stepper value={qty} set={setQty} min={1} max={m.goods + mine} />
            {t('单价', 'Price')} <Stepper value={price} set={setPrice} min={PRICE_MIN} max={PRICE_MAX} />
            <Choice onClick={() => send({ a: 'list', qty: Math.min(qty, m.goods + mine), price })}>{t('挂出去', 'Offer')}</Choice>
          </div>
        ) : <div className="text-sm font-bold opacity-60">{t('没有货可卖', 'Nothing to sell')}</div>}
      </Box>
    </>
  )
}

// what a card needs to know before it can be played
function PlaySheet({ st, u, p, m, q, by, k, t, onPlay, onClose, queueing }) {
  const [a, setA] = useState({})
  const c = CARDS[k]
  const rivals = u.ids.filter((id) => id !== p && u.players[id].inn)
  let body = null, ready = true
  if (k === 'lure') {
    body = <div className="flex flex-wrap gap-1">{AREA_KEYS.filter((x) => q.posts[x]).map((x) => <Choice key={x} on={a.area === x} onClick={() => setA({ area: x })}><AreaPic k={x} size={22} /> {t(AREAS[x].zh, AREAS[x].en)}</Choice>)}</div>
    ready = !!a.area
  } else if (k === 'poison') {
    body = <>
      <div className="flex flex-wrap gap-1">{rivals.map((id) => <Choice key={id} on={a.target === id} onClick={() => setA({ target: id })}><Avatar a={by[id]?.avatar} size={20} /> {by[id]?.name}</Choice>)}</div>
      {a.target && <div className="flex flex-wrap gap-1">{Object.keys(u.players[a.target].lv).map((x) => <Choice key={x} on={a.area === x} onClick={() => setA({ ...a, area: x })}><AreaPic k={x} size={22} /> {t(AREAS[x].zh, AREAS[x].en)}</Choice>)}</div>}
    </>
    ready = !!(a.target && a.area)
  } else if (k === 'poach') {
    body = <>
      <div className="flex flex-wrap gap-1">
        {[...new Set(u.board)].map((j) => <Choice key={`b${j}`} on={a.job === j && a.target == null} onClick={() => setA({ job: j })}><StaffPic k={j} size={22} /> {t(`榜上 ${STAFF[j].zh} ${STAFF[j].cost}银`, `${STAFF[j].en} ${STAFF[j].cost}`)}</Choice>)}
      </div>
      {rivals.filter((id) => u.players[id].staff.length).map((id) => (
        <div key={id} className="flex flex-wrap items-center gap-1">
          <span className="font-black text-xs">{by[id]?.name}{u.players[id].protected ? t('（受保护）', ' (protected)') : ''}</span>
          {[...new Set(u.players[id].staff)].map((j) => <Choice key={j} disabled={u.players[id].protected} on={a.job === j && a.target === id} onClick={() => setA({ job: j, target: id })}><StaffPic k={j} size={20} /> {t(STAFF[j].zh, STAFF[j].en)} {STAFF[j].cost}</Choice>)}
        </div>
      ))}
    </>
    ready = !!a.job
  }
  const error = ready && !queueing ? E.cardError(st, p, k, a) : null
  return (
    <ActionDock tall>
      <div className="flex items-center gap-2"><CardPic k={k} size={44} /><div className="leading-tight"><div className="font-black">{t(c.zh, c.en)}</div><div className="text-xs font-bold">{t(c.zhText, c.enText)}</div></div></div>
      {body}
      {error && <div className="text-xs font-black" style={{ color: '#c8473a' }}>{why(error, t)}</div>}
      <div className="flex gap-2">
        <button type="button" className="btn bg-gray-500 flex-1" onClick={onClose}>{t('先不打', 'Back')}</button>
        <button type="button" className="btn bg-amber-500 flex-[2] disabled:opacity-40" disabled={!ready || !!error} onClick={() => onPlay(a)}>{queueing ? t('轮到我时打出', 'Play on my turn') : t('打出', 'Play it')}</button>
      </div>
    </ActionDock>
  )
}

function Hand({ m, t, onPick, queued = [] }) {
  if (!m.hand.length) return <div className="text-sm font-bold opacity-60">{t('没有手牌', 'No cards')}</div>
  const left = queued.map((x) => x.card)
  return (
    <div className="grid grid-cols-3 gap-1">
      {m.hand.map((k, i) => {
        const at = left.indexOf(k), chosen = at >= 0
        if (chosen) left.splice(at, 1)
        return (
          <button key={i} type="button" disabled={!onPick} onClick={() => onPick(k, chosen)} className="rounded-xl p-1 flex flex-col items-center leading-tight" style={{ ...card, background: chosen ? '#ffe39a' : '#fffaf0', border: `3px solid ${chosen ? '#e07b00' : '#24292e'}` }}>
            <CardPic k={k} size={40} /><span className="font-black text-sm">{t(CARDS[k].zh, CARDS[k].en)}</span>
            {chosen && <span className="text-[10px] font-black">{t('已预选', 'queued')}</span>}
          </button>
        )
      })}
    </div>
  )
}

function CasinoSwitch({ m, q, t, send }) {
  if (!q.lv.casino) return null
  const risk = (tight) => Math.min(100, Math.min(HEAT.max, q.heat + HEAT.open) * HEAT.step + (tight ? HEAT.tight : 0))
  return (
    <Box title={t('赌坊今晚', 'Dice room tonight')}>
      <div className="flex gap-2">
        <Choice on={m.casino} onClick={() => send({ a: 'casino', open: true })}>{t('开', 'Open')}</Choice>
        <Choice on={!m.casino} onClick={() => send({ a: 'casino', open: false })}>{t('关', 'Shut')}</Choice>
        <span className="text-xs font-bold">{m.safe ? t('护身已打出，今晚不查', 'Talisman played: no search') : t(`开的话被查概率 ${risk(false)}%（风声松）/ ${risk(true)}%（风声紧）`, `If open: ${risk(false)}% quiet, ${risk(true)}% police about`)}</span>
      </div>
    </Box>
  )
}

function Own({ u, p, t }) {
  const r = u.report?.players[p]
  if (!r) return null
  return (
    <Box title={t(`今晚账目 · ${rumourText(u.report.tight, t)}`, `Tonight · ${rumourText(u.report.tight, t)}`)}>
      <Breakdown r={r} t={t} />
      <div className="grid grid-cols-3 text-center font-black text-sm">
        <span>{t('收入', 'In')}<br />{r.income}</span><span>{t('支出', 'Out')}<br />{r.expense}</span><span style={{ color: r.net < 0 ? '#c8473a' : '#1e8449' }}>{t('净赚', 'Net')}<br />{signed(r.net)}</span>
      </div>
      <div className="text-[11px] font-bold opacity-70">{t(`工钱 ${r.wages} · 经营费 ${r.upkeep}${r.fine ? ` · 罚款 ${r.fine}` : ''} · 接待 ${r.served} 人次（满 ${BUSY} 且不缺货加声望）`, `Wages ${r.wages} · upkeep ${r.upkeep}${r.fine ? ` · fine ${r.fine}` : ''} · ${r.served} served (${BUSY} without a shortage earns fame)`)}</div>
    </Box>
  )
}

export function Phone({ pub: room, me, send }) {
  const u = room.mg, m = me.mg, { t } = useT(), by = byIdOf(room.players), p = me.pid
  const [tab, setTab] = useState('inn'), [sheet, setSheet] = useState(null)
  if (!m || !u.players[p]) return <Spectator t={t} />
  const q = u.players[p], st = asState(u, p, m), ev = EVENTS[u.event]
  const prep = u.phase === 'prep', turns = u.phase === 'turns', mine = turns && u.turn === p
  const queueing = !mine && (prep || turns)
  const pick = (k, chosen) => {
    if (queueing && chosen) { const list = m.queue.slice(); list.splice(list.findIndex((x) => x.card === k), 1); send({ a: 'queue', plays: list }); return }
    if (k === 'ward' && !q.lv.casino) return
    setSheet(k)
  }
  const play = (args) => {
    if (queueing) send({ a: 'queue', plays: [...m.queue, { card: sheet, args }] })
    else send({ a: 'play', card: sheet, args })
    setSheet(null)
  }
  const gaps = q.inn ? E.unkept(q).length : 0
  const hand = (
    <Box title={t(`手牌 ${m.hand.length}/${HAND_MAX}`, `Cards ${m.hand.length}/${HAND_MAX}`)}>
      <Hand m={m} t={t} queued={queueing ? m.queue : []} onPick={mine || queueing ? pick : null} />
      {queueing && <div className="text-[11px] font-bold opacity-70">{t('现在点牌是预选：轮到你时自动打出。', 'Tapping now queues a card for your turn.')}</div>}
      {m.queueFail && mine && <div className="text-xs font-black" style={{ color: '#c8473a' }}>{t('预选的牌有的打不了，请重选', 'A queued card could not be played')}</div>}
    </Box>
  )
  return (
    <div className="flex-1 min-h-0 flex flex-col" style={{ textShadow: 'none' }}>
      <div className="shrink-0 flex flex-col gap-1 px-2 pt-2 pb-1">
        <div className="grid grid-cols-4 gap-1 text-center">
          {[[t('银两', 'Silver'), q.cash], [t('声望', 'Fame'), q.rep], [t('货', 'Goods'), m.goods], q.lv.casino ? [t('风声值', 'Heat'), q.heat] : [t('身家', 'Worth'), Math.round(m.worth)]].map(([label, v]) => (
            <div key={label} className="rounded-xl py-1 leading-tight" style={card}><div className="text-[11px] font-bold">{label}</div><div className="font-black text-lg">{v}</div></div>
          ))}
        </div>
        <div className="text-center text-sm font-black text-white">{t(`第 ${u.night} 晚`, `Night ${u.night}`)} · {t(...PHASE[u.phase])}{u.deadline ? t(` · 剩 ${secs(u.deadline)} 秒`, ` · ${secs(u.deadline)}s`) : ''}{q.debt > 0 ? <span style={{ color: '#ffb4a8' }}>{t(` · 欠账 ${q.debt}`, ` · debt ${q.debt}`)}</span> : ''}</div>
        {(prep || turns) && <PhoneTabs value={tab} onChange={(k) => { setTab(k); setSheet(null) }} tabs={[['inn', t('客栈', 'Inn')], ['staff', gaps ? t(`人手 缺${gaps}`, `Staff (${gaps}!)`) : t('人手', 'Staff')], ['goods', t('货', 'Goods')], ['cards', t(`手牌 ${m.hand.length}`, `Cards ${m.hand.length}`)]]} />}
      </div>
      <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-2 px-2 pb-2">
        <div className="rounded-xl px-2 py-1 text-xs font-bold flex items-center gap-2" style={card}>
          <EventPic k={u.event} size={30} /><span><b>{t(ev.zh, ev.en)}</b>{t('：', ': ')}{t(ev.zhText, ev.enText)}{u.board.length ? t(`　榜上：${u.board.map((j) => STAFF[j].zh).join('、')}`, `　For hire: ${u.board.map((j) => STAFF[j].en).join(', ')}`) : ''}</span>
        </div>
        {turns && <div className="flex gap-1 items-center justify-center text-black"><Rumours u={u} t={t} /></div>}
        {u.phase === 'open' && <Box title={t('今晚抽到的牌在里面', 'Your cards')}><Hand m={m} t={t} /></Box>}
        {(prep || turns) && tab === 'inn' && <>{turns && mine && <CasinoSwitch m={m} q={q} t={t} send={send} />}<InnTab st={st} u={u} p={p} m={m} q={q} t={t} send={send} editable={prep} /></>}
        {(prep || turns) && tab === 'staff' && <StaffTab st={st} p={p} q={q} t={t} send={send} editable={prep} />}
        {(prep || turns) && tab === 'goods' && <GoodsTab st={st} u={u} p={p} m={m} q={q} by={by} t={t} send={send} editable={prep} />}
        {(prep || turns) && tab === 'cards' && <>
          {turns && <CasinoSwitch m={m} q={q} t={t} send={send} />}
          {hand}
          {prep && (
            <Box title={t(`放传言（${RUMOR_COST} 银，匿名）`, `Start a rumour (${RUMOR_COST}, unsigned)`)}>
              {m.rumor ? <div className="text-sm font-black">{t('已放出：', 'Spread: ')}{rumourText(m.rumor === 'tight', t)}</div> : <div className="flex gap-2">{['tight', 'loose'].map((k) => <Choice key={k} disabled={!!E.rumorError(st, p, k)} onClick={() => send({ a: 'rumor', kind: k })}>{rumourText(k === 'tight', t)}</Choice>)}</div>}
            </Box>
          )}
        </>}
        {u.phase === 'result' && <Own u={u} p={p} t={t} />}
        {u.phase === 'over' && (
          <Box title={t('总分', 'Final scores')}>
            {u.rank.map((id, i) => <div key={id} className="flex items-center gap-2 font-black"><span>{i + 1}</span><Avatar a={by[id]?.avatar} size={28} /><span className="flex-1 truncate">{by[id]?.name}{id === p ? t('（我）', ' (me)') : ''}</span><span>{u.score[id]}{t(' 分', '')}</span></div>)}
          </Box>
        )}
      </div>

      {sheet && (mine || queueing) && m.hand.includes(sheet)
        ? <PlaySheet key={sheet} st={st} u={u} p={p} m={m} q={q} by={by} k={sheet} t={t} onPlay={play} onClose={() => setSheet(null)} queueing={queueing} />
        : u.phase === 'open' ? (
          <ActionDock>
            {m.hand.length > HAND_MAX && <>
              <div className="font-black text-sm">{t(`手牌超过 ${HAND_MAX} 张，点一张弃掉`, `Over ${HAND_MAX} cards: tap one to drop`)}</div>
              <div className="flex flex-wrap gap-1">{m.hand.map((k, i) => <Choice key={i} onClick={() => send({ a: 'discard', card: k })}>{t(CARDS[k].zh, CARDS[k].en)}</Choice>)}</div>
            </>}
            {m.canCall && <button type="button" className="btn bg-red-500" onClick={() => send({ a: 'call' })}>{t('喊收山！今晚定胜负', 'Call it! Tonight decides')}</button>}
            <button type="button" className="btn bg-amber-500 disabled:opacity-50" disabled={q.ready} onClick={() => send({ a: 'ready' })}>{q.ready ? t('等大家…', 'Waiting…') : t('知道了', 'Got it')}</button>
          </ActionDock>
        ) : prep ? (
          <ActionDock>
            {!q.inn && <div className="text-sm font-black">{t('没有客栈就没有收入', 'No inn, no income')}</div>}
            <button type="button" className="btn bg-emerald-500 disabled:opacity-50" disabled={q.ready} onClick={() => send({ a: 'ready' })}>{q.ready ? t('等大家…', 'Waiting…') : gaps ? t(`准备好了（还缺 ${gaps} 人手）`, `Ready (${gaps} posts unkept)`) : t('准备好了', 'Ready')}</button>
          </ActionDock>
        ) : mine ? (
          <ActionDock>
            <div className="font-black">{t('轮到你了：打牌，或直接结束', 'Your turn: play cards, or end it')}</div>
            <div className="flex gap-2">
              {tab !== 'cards' && <button type="button" className="btn bg-amber-500 flex-1" onClick={() => setTab('cards')}>{t('看手牌', 'My cards')}</button>}
              <button type="button" className="btn bg-emerald-500 flex-1" onClick={() => send({ a: 'done' })}>{t('结束回合', 'End turn')}</button>
            </div>
          </ActionDock>
        ) : turns ? (
          <div className="shrink-0 text-center font-black text-white text-sm py-1">{t(`${nameIn(by, u.turn)} 的回合`, `${nameIn(by, u.turn)}’s turn`)}</div>
        ) : null}
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">{`每人开一间客栈，打满 ${NIGHTS} 晚，总分最高胜。龙门版攒到 ${DRAGON.goal} 银可喊收山。 / Run one inn each; after ${NIGHTS} nights the best total wins. In Dragon Gate, call it at ${DRAGON.goal} silver.`}</R>
      <R k="一晚 A night">① 看事件、抽 2 张牌 ② 一起准备：买客栈、建造或升级（每晚一次）、雇人、进货 ③ 轮流打牌 ④ 开门迎客、结账。 / News and two cards; prepare together; play cards in turn; customers arrive and the books are done.</R>
      <R k="客栈 The inn">{`${INN_COST} 银买下，另有 ${SLOTS} 格空地：厨房、酒窖、茶座、柜台、马厩、后堂赌坊任选。每个区域要有人守，岗位自动分配。 / Buy it for ${INN_COST}, then fill ${SLOTS} lots. Every area needs a keeper; posts are filled for you.`}</R>
      <R k="抢客 Customers">声望和区域等级越高，分到的客人越多。价钱自动按你能卖的最高档。 / Fame and area level draw customers. Your price rises by itself once the inn has earned it.</R>
      <R k="手牌 Cards">{`订单（6 货换 ${ORDER.pay} 银）、设宴（付 ${FEAST.cost} 银加声望）、揽客、挖角、下毒、护身。手上最多 ${HAND_MAX} 张，轮到你时能打几张打几张。 / Big order, banquet, touting, poach, poison, talisman. Hold ${HAND_MAX}; on your turn play any number.`}</R>
      <R k="赌坊 Dice room">开门就涨风声值，风声越高越容易被查；可以关门避风头。 / Every open night raises the heat and the chance of a raid; shut to cool off.</R>
      {big && <R k="完整说明 Full list">每个区域、员工、手牌和事件的细节，在手机上点“规则”。 / Every area, worker, card and event is listed under Rules on the phone.</R>}
    </div>
  )
}
