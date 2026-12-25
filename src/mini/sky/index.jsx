import { useEffect, useRef, useState } from 'react'
import { Avatar, charSrc } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { ART as asset, Sprite } from '../../components/art/Art'
import { CITIES, ROUTES, TICKETS, COLORS, WILD, POINTS } from './map'

export const id = 'sky', icon = '🗡️', zh = '御剑航线', en = 'Sword Routes', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const NAMES = { 16: ['短局', 'Short'], 22: ['标准', 'Standard'], 30: ['长局', 'Long'] }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">每人飞剑数 / Swords each</div>
      <div className="flex gap-2">{E.PIECES.map((n) => <button key={n} onClick={() => set({ pieces: n })} className={`flex-1 rounded-xl py-2 font-black text-sm ${s.pieces === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}<br />{NAMES[n][0]} {NAMES[n][1]}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">开通飞剑航线、完成秘密航线，分数最高者胜。 / Open sword routes and finish your secret tickets; most points wins.</R>
      <R k="回合 Turn">三选一：抽 2 张行旅牌、开一条航线、或抽新秘券（3 张至少留 1）。 / Do one: draw 2 travel cards, open a route, or draw tickets (keep at least 1 of 3).</R>
      <R k="抽牌 Draw">可拿明牌或盲抽。拿明面的虹牌（万能）只能抽这 1 张，且不能作为第二张。 / Take face-up or blind. A face-up rainbow (wild) is your only card and cannot be taken second.</R>
      <R k="开航线 Claim">打出与长度相同张数的同色牌（虹牌任意代替）；灰色航线可用任一颜色。双航线一人只能占一条，2–3 人时只开放一条。 / Pay cards of the route colour equal to its length (wilds substitute); grey takes any one colour. You may own one lane of a double; with 2–3 players only one lane opens.</R>
      <R k="得分 Score">长度 1–6 得 1 / 2 / 4 / 7 / 10 / 15 分。结束时完成的秘券加分、没完成扣分，最长连续航线 +10。 / Lengths 1–6 score 1, 2, 4, 7, 10, 15. Finished tickets add, unfinished subtract; longest continuous path +10.</R>
      <R k="结束 End">有人剩 2 把飞剑或更少时，每人再行动一次。 / When someone is down to 2 swords, everyone gets one more turn.</R>
    </div>
  )
}

// ---- art ----
const INK = '#24292e'
const PCOL = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#9333ea']
const HUE = {
  jade: ['翠', 'Jade', '#3fae74'], cobalt: ['蓝', 'Cobalt', '#3b6fd6'], amber: ['金', 'Amber', '#f2c12e'], crimson: ['赤', 'Crimson', '#d9434f'], ink: ['墨', 'Ink', '#3a3d46'],
  white: ['白', 'White', '#fffdf5'], violet: ['紫', 'Violet', '#8b5cc7'], orange: ['橙', 'Orange', '#ee7b30'], rainbow: ['虹', 'Wild', '#ffffff'], gray: ['任意', 'Any', '#aaa89c'],
}
const RAINBOW = 'linear-gradient(135deg,#ff8a8a,#ffd66b,#8ee08e,#7fc4ff,#c79bff)'
const DARK = ['cobalt', 'crimson', 'ink', 'violet']
const fill = (c) => (c === WILD ? RAINBOW : HUE[c][2])
const cityName = (c, t) => t(CITIES[c].zh, CITIES[c].en)

export function TravelCard({ c, n = null, w = 46, t }) {
  return (
    <span className="no-outline inline-flex flex-col items-center justify-center font-black select-none" style={{ width: w, height: w * 1.3, borderRadius: w * 0.16, background: fill(c), border: `2px solid ${INK}`, color: DARK.includes(c) ? '#fff' : INK, textShadow: 'none', boxShadow: '0 2px 3px rgba(0,0,0,.3)', lineHeight: 1 }}>
      <span style={{ fontSize: w * 0.3 }}>{t(HUE[c][0], HUE[c][1])}</span>
      <Sprite name={`sk-${c}`} size={w * (n === null ? 0.66 : 0.48)} />
      {n !== null && <span style={{ fontSize: w * 0.42 }}>{n}</span>}
    </span>
  )
}

const Sword = ({ fill: f = '#fff' }) => <g stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
  <path d="M-6 -3.4 H10 L18 0 L10 3.4 H-6Z" fill={f} />
  <path d="M-9 -7 H-6 V7 H-9Z" fill="#ffd34d" />
  <path d="M-16 -2 H-9 V2 H-16Z" fill="#8a5a34" /><circle cx="-17" cy="0" r="2.4" fill="#ffd34d" />
</g>

// painted map sheet under the routes
const Scenery = () => <g>
  <image href={asset('sky-bg.jpg')} x="2" y="2" width="896" height="636" preserveAspectRatio="xMidYMid slice" style={{ clipPath: 'inset(0 round 34px)' }} />
  <rect x="2" y="2" width="896" height="636" rx="34" fill="none" stroke="#8a7a4e" strokeWidth="4" />
</g>

function routeGeo(r) {
  const a = CITIES[r.a], b = CITIES[r.b]
  const d = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / d, uy = (b.y - a.y) / d
  const ox = -uy * r.side * 8.5, oy = ux * r.side * 8.5, trim = 17
  const x = a.x + ux * trim + ox, y = a.y + uy * trim + oy, L = d - 2 * trim
  const at = (s) => [x + ux * s, y + uy * s]
  return { at, L, step: L / r.len, angle: (Math.atan2(uy, ux) * 180) / Math.PI }
}
const Seg = ({ a, b, ...p }) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...p} />

// an opened route: a glowing flight line with its owner riding a flying sword along it
function Opened({ r, g, seat, who, fresh }) {
  const col = PCOL[seat], a = g.at(-3), b = g.at(g.L + 3)
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [mx, my] = g.at(g.L / 2)
  const tilt = g.angle > 90 ? g.angle - 180 : g.angle < -90 ? g.angle + 180 : g.angle // never upside down
  const wide = Math.min(190, g.L * 1.04)
  return (
    <g>
      <Seg a={a} b={b} stroke={col} strokeWidth="26" strokeLinecap="round" opacity=".3" />
      {fresh && <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#ffe066" strokeWidth="34" strokeLinecap="round" opacity="0" strokeDasharray={len}>
        <animate attributeName="stroke-dashoffset" from={len} to="0" dur="0.8s" fill="freeze" />
        <animate attributeName="opacity" values=".9;.9;0;.7;0" dur="2.4s" fill="freeze" />
      </line>}
      {/* stretched a little taller than painted so the blade reads from the sofa */}
      <image href={asset(`sprites/sk-fly${seat}.webp`)} x={mx - wide / 2} y={my - 23} width={wide} height="46" preserveAspectRatio="none" transform={`rotate(${tilt} ${mx} ${my})`} style={{ filter: 'drop-shadow(0 0 1px #24292e) drop-shadow(0 0 1px #24292e)' }} />
      {/* the rider stands on the blade, clear of the hilt */}
      <g transform={`translate(${mx + Math.cos(tilt * Math.PI / 180) * wide * 0.14 + Math.sin(tilt * Math.PI / 180) * 17} ${my + Math.sin(tilt * Math.PI / 180) * wide * 0.14 - Math.cos(tilt * Math.PI / 180) * 17})`}>
        <circle r="15" fill="#fffaf0" stroke={col} strokeWidth="4" />
        {who && <image href={charSrc(who.avatar)} x="-13" y="-17" width="26" height="29" preserveAspectRatio="xMidYMid meet" />}
      </g>
    </g>
  )
}

export function MapSvg({ u, t, by = {}, highlight = null, marks = [], glow = [], label = 17, style }) {
  // opened routes are painted last so their glow lies over the empty lanes
  const order = ROUTES.map((_, i) => i).sort((i, j) => !!u.claimed[i] - !!u.claimed[j])
  return (
    <svg viewBox="0 0 900 640" className="no-outline" style={{ display: 'block', width: '100%', ...style }}>
      <Scenery />
      {order.map((i) => {
        const r = ROUTES[i], g = routeGeo(r), owner = u.claimed[i]
        const shut = !owner && r.twin !== null && u.claimed[r.twin] && u.order.length <= 3
        return (
          <g key={i} data-route={i} opacity={shut ? 0.2 : 1}>
            {glow.includes(i) && <Seg a={g.at(0)} b={g.at(g.L)} stroke="#ffd34d" strokeWidth="38" strokeLinecap="round" opacity=".8" />}
            {!owner && highlight === i && <Seg a={g.at(0)} b={g.at(g.L)} stroke="#ff8a00" strokeWidth="27" strokeLinecap="round" opacity=".85" />}
            {owner ? <Opened r={r} g={g} seat={u.order.indexOf(owner)} who={by[owner]} fresh={highlight === i} />
              : Array.from({ length: r.len }, (_, k) => {
                const a = g.at(k * g.step + 2.5), b = g.at((k + 1) * g.step - 2.5)
                return <g key={k}><Seg a={a} b={b} stroke={INK} strokeWidth="11" strokeLinecap="round" opacity=".75" /><Seg a={g.at(k * g.step + 4)} b={g.at((k + 1) * g.step - 4)} stroke={HUE[r.color][2]} strokeWidth="7" strokeLinecap="round" /></g>
              })}
          </g>
        )
      })}
      {CITIES.map((c, i) => (
        <g key={i}>
          {marks.includes(i) && <circle cx={c.x} cy={c.y} r="36" fill="rgba(255,138,0,.35)" stroke="#ff8a00" strokeWidth="5" />}
          <image href={asset(`sprites/sk-c${i}.webp`)} x={c.x - 32} y={c.y - 36} width="64" height="60" preserveAspectRatio="xMidYMid meet" />
          <text x={c.x} y={c.y + 22 + label} textAnchor="middle" fontSize={label} fontWeight="900" fill={INK} stroke="#fffaf0" strokeWidth={label / 3.5} strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>{t(c.zh, c.en)}</text>
        </g>
      ))}
    </svg>
  )
}

const ticketText = (id, t) => `${cityName(TICKETS[id].a, t)} ⇄ ${cityName(TICKETS[id].b, t)}`
const endsOf = (ids) => ids.flatMap((id) => [TICKETS[id].a, TICKETS[id].b])

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [route, setRoute] = useState(null)
  const [keep, setKeep] = useState([])
  const [focus, setFocus] = useState(null)
  const [showMap, setShowMap] = useState(true)
  const key = `${u.turnNo}-${u.phase}-${m?.pending?.join() || ''}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setRoute(null); setKeep([]); setFocus(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), pid = me.pid, over = u.phase === 'over'
  const claim = route !== null ? m.claims.find((c) => c.r === route) : null
  const choosing = !!m.pending
  const canPick = m.mine && !choosing
  const claims = [...m.claims].sort((a, b) => ROUTES[b.r].len - ROUTES[a.r].len)
  const marks = choosing ? endsOf(keep) : focus !== null ? endsOf([focus]) : endsOf(m.tickets.filter((x) => !x.done).map((x) => x.id))
  const flip = (x) => setKeep((k) => (k.includes(x) ? k.filter((y) => y !== x) : [...k, x]))

  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span><span className="inline-block w-3 h-3 rounded-full mr-1" style={{ background: PCOL[u.order.indexOf(pid)] }} />🗡️ {u.pieces[pid]} {t('剑', 'swords')}</span>
        <span>🏆 {u.scores[pid]}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>
      {u.last && !over && <div className="cute text-lg text-center text-rose-300">⚠️ {t('最后一轮！', 'Last round!')}</div>}
      {u.phase === 'play' && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{m.drawn ? t('再抽一张', 'Draw one more card') : t('轮到你了！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {u.phase === 'tickets' && !choosing && <div className="text-center opacity-80">{t('等大家挑秘密航线…', 'Waiting for others to pick tickets…')}</div>}

      {choosing && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="font-black text-center"><Sprite name="sk-ticket" size="1.4em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} /> {t(`秘密航线：至少留 ${m.minKeep} 张`, `Secret tickets: keep at least ${m.minKeep}`)}</div>
        {m.pending.map((x) => <button key={x} onClick={() => flip(x)} className="no-outline rounded-xl px-2 py-2 font-black text-sm flex justify-between items-center" style={{ background: keep.includes(x) ? '#f6c667' : '#fffaf0', color: INK, border: `3px solid ${keep.includes(x) ? INK : '#c9bd92'}` }}><span>{keep.includes(x) ? '✅' : '⬜'} {ticketText(x, t)}</span><span>{TICKETS[x].v}{t('分', ' pt')}</span></button>)}
        <button disabled={keep.length < m.minKeep} onClick={() => send({ a: 'keep', ids: keep })} className="btn bg-emerald-500 !py-2">{t(`保留 ${keep.length} 张`, `Keep ${keep.length}`)}</button>
      </div>}

      {!over && <>
        <div className="flex gap-1 justify-center flex-wrap">
          {[...COLORS, WILD].filter((c) => m.hand[c]).map((c) => <TravelCard key={c} c={c} n={m.hand[c]} w={36} t={t} />)}
          {![...COLORS, WILD].some((c) => m.hand[c]) && <span className="text-sm opacity-70">{t('没有行旅牌', 'No travel cards')}</span>}
        </div>

        {u.phase === 'play' && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
          <div className="text-xs font-black">{t('明牌（点击抽取）', 'Face-up cards (tap to draw)')}</div>
          <div className="flex justify-between">
            {u.market.map((c, i) => (c ? <button key={i} disabled={!canPick || (m.drawn === 1 && c === WILD)} onClick={() => send({ a: 'draw', i })} className="disabled:opacity-40"><TravelCard c={c} w={50} t={t} /></button> : <span key={i} style={{ width: 50 }} />))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button disabled={!canPick || !m.canBlind} onClick={() => send({ a: 'draw', i: -1 })} className="btn bg-sky-500 !py-2 !text-base"><Sprite name="sk-back" size="1.5em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} /> {t('盲抽', 'Blind draw')}</button>
            <button disabled={!canPick || !!m.drawn || !m.canTickets} onClick={() => send({ a: 'tickets' })} className="btn bg-violet-500 !py-2 !text-base"><Sprite name="sk-ticket" size="1.4em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} /> {t('抽秘券', 'Tickets')}</button>
          </div>
          {m.mustPass && <button onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-2">{t('无法行动，跳过', 'Nothing to do, pass')}</button>}
        </div>}

        {canPick && !m.drawn && claims.length > 0 && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1">
          <div className="text-xs font-black">⚔️ {t('可以开通的航线', 'Routes you can open')}</div>
          <div className="flex flex-col gap-1 overflow-auto" style={{ maxHeight: 210 }}>
            {claims.map(({ r }) => { const x = ROUTES[r]; return (
              <button key={r} onClick={() => setRoute(route === r ? null : r)} className="no-outline flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-black text-left shrink-0" style={{ background: route === r ? '#f6c667' : '#fffaf0', color: INK, border: `2px solid ${INK}` }}>
                <span className="rounded-full shrink-0" style={{ width: 18, height: 18, background: HUE[x.color][2], border: `2px solid ${INK}` }} />
                <span className="flex-1">{cityName(x.a, t)} — {cityName(x.b, t)}</span>
                <span className="whitespace-nowrap">{t(HUE[x.color][0], HUE[x.color][1])}×{x.len} · +{POINTS[x.len]}</span>
              </button>
            ) })}
          </div>
          {claim && <>
            <div className="text-xs">{t('用哪种牌开通？不足的部分自动用虹牌。', 'Pay with which cards? Wilds fill any gap.')}</div>
            <div className="flex gap-2 flex-wrap">{claim.colors.map((c) => { const len = ROUTES[claim.r].len, plain = c === WILD ? 0 : Math.min(len, m.hand[c]); return (
              <button key={c} onClick={() => send({ a: 'claim', r: claim.r, color: c })} className="btn bg-emerald-500 !py-2 !px-3 !text-base">{t(HUE[c][0], HUE[c][1])}×{c === WILD ? len : plain}{c !== WILD && len > plain ? ` + ${t('虹', 'wild')}×${len - plain}` : ''}</button>
            ) })}</div>
          </>}
        </div>}
      </>}

      {m.tickets.length > 0 && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1">
        <div className="text-xs font-black"><Sprite name="sk-ticket" size="1.4em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} /> {t('我的秘密航线（点击看位置）', 'My secret tickets (tap to locate)')}</div>
        {m.tickets.map(({ id: x, done }) => <button key={x} onClick={() => { setFocus(focus === x ? null : x); setShowMap(true) }} className="flex justify-between text-sm font-black text-left" style={{ textDecoration: focus === x ? 'underline' : 'none' }}><span>{done ? '✅' : over ? '❌' : '⏳'} {ticketText(x, t)}</span><span>{over && !done ? '-' : '+'}{TICKETS[x].v}</span></button>)}
      </div>}

      <button onClick={() => setShowMap(!showMap)} className="rounded-xl py-2 font-black text-sm bg-white/15">🗺️ {showMap ? t('收起地图', 'Hide map') : t('看地图', 'Show map')}</button>
      {showMap && <div style={{ overflowX: 'auto' }}><MapSvg u={u} t={t} by={by} highlight={route} marks={marks} label={t(22, 17)} style={{ minWidth: 345 }} /></div>}

      {over && u.result && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 pop">
        <div className="cute text-2xl text-center">🏆 {t('结算', 'Final scores')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => { const r = u.result[p]; return (
          <div key={p} className="text-sm font-black"><div className="flex justify-between text-base"><Who p={by[p]} /><span>{r.total}</span></div>
            <div className="opacity-80">{t('航线', 'Routes')} {r.routes} · {t('秘券', 'Tickets')} {r.ticketSum >= 0 ? '+' : ''}{r.ticketSum} · {t('最长', 'Longest')} {r.longest}{r.bonus ? ` (+${r.bonus})` : ''}</div></div>
        ) })}
      </div>}
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(null)
  useEffect(() => {
    if (last.current === null) last.current = u.events.at(-1)?.seq === 1 ? 0 : u.events.at(-1)?.seq || 0
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'start') say('御剑航线开局，请在手机上挑选秘密航线', 'Sword Routes! Pick your secret tickets on your phone', { priority: 1 })
      else if (e.k === 'turn') say(`轮到${who}`, `${who}'s turn`)
      else if (e.k === 'claim') { const r = ROUTES[e.r]; say(`${who}开通了${CITIES[r.a].zh}到${CITIES[r.b].zh}`, `${who} opens ${CITIES[r.a].en} to ${CITIES[r.b].en}`) }
      else if (e.k === 'tickets') say(`${who}抽取了新的秘券`, `${who} draws new tickets`)
      else if (e.k === 'last') say(`${who}的飞剑快用完了，最后一轮！`, `${who} is nearly out of swords. Last round!`, { priority: 2 })
      else if (e.k === 'over') say('航程结束，揭晓秘密航线！', 'Journey over. Revealing the secret tickets!', { priority: 2 })
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), over = u.phase === 'over' && u.result
  useCalls(u, name)
  const glow = over ? u.order.filter((p) => u.result[p].bonus).flatMap((p) => u.result[p].path) : []
  const lastClaim = [...u.events].reverse().find((e) => e.k === 'claim')
  const ranked = [...u.order].sort((a, b) => u.scores[b] - u.scores[a])
  return (
    <>
      <div className="absolute" style={{ left: 14, top: 62, width: 906, height: 604 }}><MapSvg u={u} t={t} by={by} glow={glow} highlight={!over && lastClaim ? lastClaim.r : null} style={{ height: 604 }} /></div>
      <TVPanel>
        {over ? <>
          <div className="cute text-2xl mb-1">🏆 {name(ranked[0])}</div>
          {ranked.map((p) => { const r = u.result[p]; return (
            <div key={p} className="mb-1" style={{ borderLeft: `6px solid ${PCOL[u.order.indexOf(p)]}`, paddingLeft: 6 }}>
              <div className="flex items-center gap-2 text-lg"><Avatar a={by[p]?.avatar} size={28} /><b className="flex-1 truncate">{by[p]?.name}</b><b>{r.total}</b></div>
              <div className="text-xs font-black">{t('航线', 'Routes')} {r.routes} · {t('秘券', 'Tickets')} {r.ticketSum >= 0 ? '+' : ''}{r.ticketSum} · {t('最长', 'Path')} {r.longest}{r.bonus ? ` 🌟+${r.bonus}` : ''}</div>
              <div className="text-xs leading-tight">{r.tickets.map(({ id: x, done }) => <span key={x} className="inline-block mr-2" style={{ color: done ? '#2b8a5a' : '#c8473a' }}>{done ? '✓' : '✗'}{cityName(TICKETS[x].a, t)}–{cityName(TICKETS[x].b, t)} {done ? '+' : '-'}{TICKETS[x].v}</span>)}</div>
            </div>
          ) })}
        </> : <>
          <div className="cute text-2xl">🗡️ {t('御剑航线', 'Sword Routes')}</div>
          <div className="text-base mb-1 font-black">{u.phase === 'tickets' ? t('挑选秘密航线…', 'Picking secret tickets…') : <>{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</>}</div>
          {u.last && <div className="cute text-xl" style={{ color: '#c8473a' }}>⚠️ {t('最后一轮！', 'Last round!')}</div>}
          {u.order.map((p, i) => (
            <div key={p} className="mb-1 rounded-2xl px-2 py-1" style={{ background: u.turn === p ? '#ffe9a8' : 'transparent', borderLeft: `8px solid ${PCOL[i]}` }}>
              <div className="flex items-center gap-2 text-lg"><Avatar a={by[p]?.avatar} size={32} /><b className="flex-1 truncate">{by[p]?.name}</b><b>{u.scores[p]}</b></div>
              <div className="text-sm font-bold flex gap-3"><span>🗡️{u.pieces[p]}</span><span>🎴{u.cards[p]}</span><span><Sprite name="sk-ticket" size="1.4em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} /> {u.ticketCounts[p]}</span>{u.picking.includes(p) && <span>{t('选券中…', 'choosing…')}</span>}</div>
            </div>
          ))}
          <div className="text-sm font-black mt-2 mb-1">{t('明牌', 'Face up')} · {t('牌堆', 'Deck')} {u.deckN}</div>
          <div className="flex justify-between">{u.market.map((c, i) => (c ? <TravelCard key={i} c={c} w={52} t={t} /> : <span key={i} style={{ width: 52 }} />))}</div>
        </>}
      </TVPanel>
    </>
  )
}
