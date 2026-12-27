import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { sfx } from '../../sfx'
import { fx } from '../../components/ui/ParticleOverlay'
import { haptic } from '../../utils/soundEngine'
import MapStage from '../MapStage'
import { RulesBox, R, Spectator, byIdOf, secs } from '../ui'
import * as E from './engine'
import { MoneyTable, MyMoney, MoneyLines } from '../MoneyUI'
import { useT } from '../../i18n'
export { create, handle, onTimer, pub, priv } from './engine'

export const id = 'monopoly', icon = '🏮', zh = '妖灵大富翁', en = 'Spirit Town Monopoly', min = 2, max = 8
export const defaults = { money: 1500, mode: 'r15' }
export const ownSound = true
const COL = ['#e76f51', '#3d9970', '#4895ef', '#f4a261', '#c77dff', '#f15bb5', '#2a9d8f', '#8d6e63']
const FACE = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const ORI = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }
const FACES = [[1, 'rotateY(0deg)'], [6, 'rotateY(180deg)'], [3, 'rotateY(90deg)'], [4, 'rotateY(-90deg)'], [2, 'rotateX(90deg)'], [5, 'rotateX(-90deg)']]
// A real 3D cube: tumbles through extra full turns and lands showing `n` on the front.
function Die3D({ n, roll, size = 64, spins = 2 }) {
  const h = size / 2, [rx, ry] = ORI[n] || ORI[1], k = roll * spins * 360
  return <div style={{ perspective: 600, width: size, height: size }}><div key={roll} className="die-toss" style={{ width: size, height: size }}>
    <div style={{ width: size, height: size, position: 'relative', transformStyle: 'preserve-3d', transform: `rotateX(${rx + k}deg) rotateY(${ry + k}deg)`, transition: roll ? 'transform 1s cubic-bezier(.15,.7,.2,1)' : 'none' }}>
      {FACES.map(([v, tf]) => <div key={v} style={{ position: 'absolute', inset: 0, transform: `${tf} translateZ(${h}px)`, background: 'linear-gradient(145deg,#fffdf5,#efe6cf)', border: '3px solid #24292e', borderRadius: size / 5, display: 'grid', gridTemplate: 'repeat(3,1fr)/repeat(3,1fr)', padding: size / 9, backfaceVisibility: 'hidden' }}>{Array.from({ length: 9 }, (_, i) => <span key={i} style={{ margin: 'auto', width: size / 7, height: size / 7, borderRadius: '50%', background: (FACE[v] || []).includes(i) ? (v === 1 ? '#c8473a' : '#24292e') : 'transparent' }} />)}</div>)}
    </div></div></div>
}
// Houses / shops / spirit halls built beside owned tiles (level 1 / 2 / 3). Roof colour = owner colour.
function Bldg({ lv, color, shop, dim }) {
  const roof = color, wall = '#f6ecd2', ink = '#24292e'
  return <svg width="62" height="62" viewBox="0 0 62 62" style={{ opacity: dim ? 0.45 : 1, filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.35))' }}>
    <ellipse cx="31" cy="56" rx="24" ry="5" fill="rgba(0,0,0,.22)" />
    {lv === 0 && <g><rect x="29" y="22" width="3" height="32" fill="#8d6e63" stroke={ink} strokeWidth="2" /><path d="M32 22 L52 28 L32 35Z" fill={color} stroke={ink} strokeWidth="2.5" strokeLinejoin="round" /></g>}
    {lv === 1 && <g><rect x="12" y="30" width="38" height="24" fill={wall} stroke={ink} strokeWidth="3" /><path d="M7 32 L31 12 L55 32Z" fill={roof} stroke={ink} strokeWidth="3" strokeLinejoin="round" /><rect x="26" y="40" width="10" height="14" fill="#8d6e63" stroke={ink} strokeWidth="2" />{shop && <g><path d="M12 36 H50 V42 H12Z" fill="#f4a261" stroke={ink} strokeWidth="2" /><path d="M18 36v6M26 36v6M34 36v6M42 36v6" stroke="#fff" strokeWidth="3" /></g>}</g>}
    {lv === 2 && <g><rect x="12" y="36" width="38" height="18" fill={wall} stroke={ink} strokeWidth="3" /><path d="M8 38 L31 26 L54 38Z" fill={roof} stroke={ink} strokeWidth="3" strokeLinejoin="round" /><rect x="18" y="22" width="26" height="14" fill={wall} stroke={ink} strokeWidth="3" /><path d="M14 24 L31 9 L48 24Z" fill={roof} stroke={ink} strokeWidth="3" strokeLinejoin="round" /><rect x="27" y="42" width="8" height="12" fill="#8d6e63" stroke={ink} strokeWidth="2" /><rect x="26" y="27" width="10" height="6" fill="#ffd166" stroke={ink} strokeWidth="2" /></g>}
    {lv >= 3 && <g><rect x="10" y="42" width="42" height="12" fill={wall} stroke={ink} strokeWidth="3" /><path d="M4 44 L31 33 L58 44Z" fill={roof} stroke={ink} strokeWidth="3" strokeLinejoin="round" /><rect x="16" y="30" width="30" height="8" fill={wall} stroke={ink} strokeWidth="3" /><path d="M11 32 L31 21 L51 32Z" fill={roof} stroke={ink} strokeWidth="3" strokeLinejoin="round" /><rect x="22" y="19" width="18" height="6" fill={wall} stroke={ink} strokeWidth="3" /><path d="M18 20 L31 6 L44 20Z" fill="#f4c542" stroke={ink} strokeWidth="3" strokeLinejoin="round" /><circle cx="31" cy="5" r="3" fill="#e76f51" stroke={ink} strokeWidth="2" /></g>}
  </svg>
}
const fillName = (txt, name) => String(txt || '').replace(/\{([^}]+)\}/g, (_, i) => name(i))
const place = (t, tile) => t(tile.zh, tile.en)
const level = (t, lv) => t(E.LV_NAME[lv], E.LV_EN[lv])
const news = (t, b, name) => fillName(t(b.text, b.en || b.text), name)

export function Settings({ settings, set }) {
  const { t } = useT()
  const s = { ...defaults, ...settings }
  const B = ({ on, children, ...p }) => <button {...p} className={`flex-1 rounded-xl py-2 font-black ${on ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>{children}</button>
  return <div className="flex flex-col gap-2">
    <div className="font-bold">起始金币 / Start gold</div><div className="flex gap-2">{[1500, 2000].map((m) => <B key={m} on={s.money === m} onClick={() => set({ money: m })}>{m}</B>)}</div>
    <div className="font-bold">胜利方式 / Win mode</div><div className="flex gap-2"><B on={s.mode === 'r15'} onClick={() => set({ mode: 'r15' })}>{t('15 回合', '15 rounds')}</B><B on={s.mode === 'r20'} onClick={() => set({ mode: 'r20' })}>{t('20 回合', '20 rounds')}</B><B on={s.mode === 'last'} onClick={() => set({ mode: 'last' })}>{t('最后大亨', 'Last tycoon')}</B></div>
  </div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">在 32 格的妖灵小镇里买地、盖楼、收租。回合制结束时身家（现金+地产+建筑）最高者获胜，或成为最后的大亨。 / Buy, build and collect rent; richest net worth wins after the round limit, or be the last tycoon.</R>
    <R k="行动 Turn">轮到你时掷两颗骰子前进。掷出双数再来一回合，连续三次双数进结界。 / Roll two dice; doubles give another turn, three in a row jails you.</R>
    <R k="买地 Buy">落在无主地可购买；放弃则 10 秒即时竞拍，所有人都能出价。 / Buy free land, or skip to a 10 s instant auction.</R>
    <R k="升级 Build">落在自己的地：小屋→阁楼→灵殿，租金是原价的 1、3、6、10 倍；集齐同色区租金再×2。 / Upgrade to 小屋 → 阁楼 → 灵殿; rent is ×1, ×3, ×6, ×10 and a full colour set doubles it.</R>
    <R k="特殊 Special">经过起点+200；机会/命运卡；传送门；税收进灵泉奖池，停在奖池格全部归你；路过客栈格没事；被「送进客栈」后可付 100 保释或歇一回合。 / GO +200, cards, warp, tax feeds the pool, the inn does nothing unless you are sent there, then pay 100 or rest.</R>
    <R k="破产 Debt">付不起时可抵押地产；仍不够就出局。 / Mortgage to pay; if still short you are out.</R>
  </RulesBox>
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const [disp, setDisp] = useState(u.pos)
  const [hopKey, setHopKey] = useState(0)
  const [bn, setBn] = useState(null)
  const lastMove = useRef(0), lastBn = useRef(0), lastEm = useRef(0), prevCash = useRef(null)
  const rollKey = useRef(0)
    // hop tile by tile
  useEffect(() => {
    const m = u.move
    if (!m || m.n === lastMove.current) { if (!m) setDisp(u.pos); return }
    lastMove.current = m.n
    const p = m.pid
    if (m.warp || !m.steps) { setDisp((d) => ({ ...d, [p]: u.pos[p] })); sfx.pop(); return }
    const dir = m.steps > 0 ? 1 : -1, n = Math.abs(m.steps)
    let i = 0, pos = m.from
    let iv = null
    const t0 = setTimeout(() => { iv = setInterval(() => { i++; pos = (pos + dir + E.N) % E.N; setDisp((d) => ({ ...d, [p]: pos })); setHopKey((k) => k + 1); sfx.pop(); if (i >= n) { clearInterval(iv); setDisp((d) => ({ ...d, [p]: u.pos[p] })) } }, E.MS.hop) }, m.roll ? 1050 : 0)
    return () => { clearTimeout(t0); clearInterval(iv) }
  }, [u.move?.n]) // eslint-disable-line
  useEffect(() => { if (u.rollN !== rollKey.current && u.phase === 'moving' && u.move?.roll) { rollKey.current = u.rollN; sfx.flip(); setTimeout(() => sfx.thud(), 850) } }, [u.rollN, u.phase]) // eslint-disable-line
  useEffect(() => {
    const b = u.banner; if (!b || b.n === lastBn.current) return
    lastBn.current = b.n; setBn(b); const tm = setTimeout(() => setBn((x) => (x && x.n === b.n ? null : x)), 3000)
    if (b.kind === 'good') { sfx.good(); fx.burst('sparks', { x: 0.5, y: 0.5 }) } else if (b.kind === 'bad') sfx.bad(); else if (b.kind === 'card') sfx.reveal(); else sfx.click()
    return () => clearTimeout(tm)
  }, [u.banner?.n]) // eslint-disable-line
  useEffect(() => { if (u.phase === 'over') { sfx.fanfare(); fx.burst('confetti', { x: 0.5, y: 0.5 }) } }, [u.phase])
  useEffect(() => { if (u.lastRent && u.lastRent.n === u.banner?.n) { sfx.clink(); fx.burst('chips', { x: 0.5, y: 0.5 }) } }, [u.lastRent?.n]) // eslint-disable-line
  const curId = u.order[u.turn]
  const atTile = {}
  u.order.forEach((p) => { if (!u.alive[p]) return; const d = disp[p] ?? u.pos[p]; (atTile[d] = atTile[d] || []).push(p) })
  const half = Math.ceil(u.order.length / 2)
  const Card = ({ p }) => {
    const i = u.order.indexOf(p), on = p === curId && u.phase !== 'over'
    return <div className="flex items-center gap-2 rounded-2xl px-2 py-1" style={{ width: 144, height: 60, background: 'rgba(250,246,236,.96)', border: `3px solid ${on ? '#f4a261' : '#24292e'}`, boxShadow: on ? '0 0 0 3px rgba(244,162,97,.5)' : '0 3px 0 rgba(36,41,46,.3)', opacity: u.alive[p] ? 1 : .4, color: '#24292e' }}>
      <div style={{ position: 'relative' }}><Avatar a={by[p]?.avatar} size={38} /><span style={{ position: 'absolute', left: -2, bottom: 0, width: 14, height: 14, borderRadius: '50%', background: COL[i % 8], border: '2px solid #24292e' }} /></div>
      <div className="min-w-0 flex-1 leading-tight"><div className="font-black truncate text-sm">{['🥇', '🥈', '🥉'][[...u.order].sort((x, y) => u.nw[y] - u.nw[x]).indexOf(p)] || ''}{by[p]?.name}{u.jailed[p] ? ' 🏮' : ''}</div><div className="text-sm font-black" style={{ color: '#a8620f' }}>🪙 {u.cash[p]}</div><div className="text-[10px] opacity-70">{t('身家', 'Worth')} {u.nw[p]}</div></div>
    </div>
  }
  return (
    <MapStage src="monopoly-map.png">
      {/* tile plates on the stone ring */}
      {E.TILES.map((tl) => { const [x, y] = E.posOf(tl.i), c = [0, 10, 16, 26].includes(tl.i), w = c ? 74 : 56, h = c ? 62 : 46, gcol = tl.g != null ? E.GROUPS[tl.g].c : null
        const bg = { go: '#f4c45a', inn: '#f0966e', pot: '#78c8e6', jail: '#b08ad0', chance: '#fae18c', fate: '#dcbef0', tax: '#e2e2e2', lux: '#e2e2e2', warp: '#96e6dc' }[tl.t] || '#f3ecd6'
        return <div key={tl.i} className="absolute flex flex-col items-center justify-center text-center" style={{ left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: 10, background: bg, border: `3px solid ${u.props[tl.i] ? COL[u.order.indexOf(u.props[tl.i].o) % 8] : '#24292e'}`, boxShadow: u.props[tl.i] ? `0 0 0 2px #24292e, 0 3px 0 rgba(36,41,46,.35)` : undefined, color: '#24292e', fontSize: c ? t(15, 13) : t(11, 9), fontWeight: 900, lineHeight: 1.05, opacity: .96, zIndex: 2, overflow: 'hidden' }}>{gcol && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 8, background: gcol, borderBottom: '2px solid #24292e' }} />}<span style={{ marginTop: gcol ? 8 : 0 }}>{place(t, tl)}</span>{tl.price && <span style={{ fontSize: 10, opacity: .7 }}>{tl.price}</span>}</div> })}
      {/* houses / shops built on the lots inside the ring */}
      {Object.entries(u.props).map(([ti, pr]) => { const [x, y] = E.posOf(+ti), [nx, ny] = E.inward(+ti), oi = u.order.indexOf(pr.o), flag = pr.lv === 0
        const off = flag ? [0, 0] : [nx * 46, ny * 46]
        return <div key={ti} className="absolute" style={{ left: x + off[0] - 31, top: y + off[1] - (flag ? 50 : 44), zIndex: 3 + Math.round(y / 100), pointerEvents: 'none' }}><div key={pr.lv} className={pr.lv ? 'pop' : ''}><Bldg lv={pr.lv} color={COL[oi % 8]} shop={+ti % 2 === 0} dim={pr.mort} /></div></div> })}
      {/* tokens */}
      {Object.entries(atTile).flatMap(([ti, arr]) => arr.map((p, k) => { const [x, y] = E.pctOf(+ti); const on = p === curId; return <div key={p} className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: `translate(${-28 + (k - (arr.length - 1) / 2) * 26}px, ${-58}px)`, transition: 'left .22s, top .22s', zIndex: 5 + (on ? 2 : 0) }}><div key={on ? hopKey : 0} className={on ? 'hop' : ''} style={{ filter: on ? 'drop-shadow(0 0 8px #f4a261)' : undefined }}><Avatar a={by[p]?.avatar} size={56} /></div></div> }))}
      {/* HUD */}
      <div className="absolute flex flex-col gap-1.5" style={{ left: 8, top: 58, zIndex: 9 }}>{u.order.slice(0, half).map((p) => <Card key={p} p={p} />)}</div>
      {(u.book || []).length > 0 && <div className="absolute rounded-2xl px-2 py-1" style={{ left: 8, top: 326, width: 172, zIndex: 9, background: 'rgba(250,246,236,.96)', border: '3px solid #24292e', color: '#24292e' }}>
        <div className="font-black text-sm">📒 {t('最近收支', 'Latest money')}</div>
        <MoneyLines book={[...u.book].reverse().map((e) => ({ ...e, why: e.why.map((w) => fillName(w, name)) }))} by={by} t={t} lines={9} short />
      </div>}
      <div className="absolute flex flex-col gap-1.5" style={{ right: 8, top: 58, zIndex: 9 }}>{u.order.slice(half).map((p) => <Card key={p} p={p} />)}</div>
      <div className="absolute px-4 py-1 rounded-full font-black" style={{ left: '50%', top: 188, transform: 'translateX(-50%)', background: 'rgba(250,246,236,.96)', border: '3px solid #24292e', color: '#24292e', zIndex: 9 }}>{u.rounds ? t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`) : t(`第 ${u.round} 回合`, `Round ${u.round}`)} · ⛲ {u.pot}{u.deadline && u.phase !== 'after' && u.phase !== 'moving' ? ` · ⏱ ${secs(u.deadline)}s` : ''}</div>
      {/* centre island */}
      <div className="absolute flex flex-col items-center gap-3" style={{ left: '50%', top: '50%', transform: 'translate(-50%,-50%)', zIndex: 8, width: 420 }}>
        {u.phase !== 'over' && <div className="flex gap-4"><Die3D n={u.dice[0]} roll={u.rollN} size={64} spins={2} /><Die3D n={u.dice[1]} roll={u.rollN} size={64} spins={3} /></div>}
        <div className="rounded-3xl px-5 py-3 text-center" style={{ background: 'rgba(250,246,236,.97)', border: '3px solid #24292e', color: '#24292e', minWidth: 300, boxShadow: '0 5px 0 rgba(36,41,46,.35)' }}>
          {u.phase === 'over' ? <div><div className="cute text-3xl">🏆 {name(u.winner)} {t('获胜！', 'wins!')}</div>{u.ranking.map((p, i) => <div key={p} className="text-lg font-bold flex items-center justify-center gap-2"><span>{i + 1}.</span><Avatar a={by[p]?.avatar} size={28} />{by[p]?.name} · {u.nw[p]}</div>)}</div>
            : bn ? <div className="cute text-2xl pop">{bn.icon} {news(t, bn, name)}</div>
              : u.phase === 'auction' ? <div className="cute text-2xl">🔨 {t('竞拍', 'Auction:')}「{place(t, E.TILES[u.auction.tile])}」<br />{t('当前', 'Now')} {u.auction.bid || '—'} {u.auction.by ? `(${name(u.auction.by)})` : ''} ⏱ {secs(u.deadline)}s</div>
                : u.phase === 'debt' ? <div className="cute text-2xl">⚠️ {name(u.debt.pid)} {t('需要抵押地产还债', 'must mortgage to pay')} {u.debt.amt}</div>
                  : u.phase === 'buy' ? <div className="cute text-2xl">{name(curId)} {t('正在考虑购买', 'is thinking of buying')}「{place(t, E.TILES[u.pos[curId]])}」{E.TILES[u.pos[curId]].price}</div>
                    : <div className="cute text-2xl">{t(`${name(curId)} 的回合`, `${name(curId)}'s turn`)}</div>}
        </div>
      </div>
      {u.emote && <Emote key={u.emote.n} e={u.emote} p={by[u.emote.pid]} t={t} />}
    </MapStage>
  )
}
// what is sent stays Chinese; each screen shows it in its own language
const EMOTE_EN = { '😭 房租太贵': '😭 Rent!', '💰 发财了': '💰 Rich!', '😈 哈哈': '😈 Haha' }
const Emote = ({ e, p, t }) => <div className="absolute pop" style={{ left: '50%', bottom: 26, transform: 'translateX(-50%)', zIndex: 9, background: 'rgba(250,246,236,.97)', border: '3px solid #24292e', borderRadius: 20, padding: '4px 14px', color: '#24292e' }}><span className="inline-flex items-center gap-2 font-black"><Avatar a={p?.avatar} size={34} />{t(e.k, EMOTE_EN[e.k] ?? e.k)}</span></div>

const EM = ['😭', '💰', '😈']
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [tab, setTab] = useState('game')
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i) }, [])
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), pid = me.pid, curId = u.order[u.turn], mine = curId === pid
  const name = (i) => by[i]?.name || '?'
  const go = (a, extra = {}) => { haptic(12); sfx.click(); send({ a, ...extra }) }
  const pos = u.pos[pid], tile = E.TILES[u.tile ?? pos], cash = u.cash[pid]
  const Big = ({ children, ...p }) => <button {...p} className={`btn w-full !py-5 text-2xl ${p.className || 'bg-emerald-500'}`}>{children}</button>
  let body
  if (!u.alive[pid]) body = <div className="flex-1 flex items-center justify-center cute text-3xl">💸 {t('你已破产，继续围观吧', 'You are bankrupt – enjoy the show')}</div>
  else if (u.phase === 'over') body = <div className="flex-1 flex flex-col items-center justify-center gap-2 cute text-3xl">🏆 {name(u.winner)}<div className="text-lg opacity-80">{t('你的身家', 'Your net worth')} {u.nw[pid]}</div></div>
  else if (u.phase === 'debt' && u.debt.pid === pid) {
    const need = u.debt.amt - cash
    body = <div className="flex flex-col gap-2"><div className="cute text-2xl text-center">⚠️ {t('欠款', 'You owe')} {u.debt.amt}，{t('还差', 'short by')} {Math.max(0, need)}</div>
      {m.mine.filter((ti) => !u.props[ti].mort).map((ti) => <button key={ti} onClick={() => go('mortgage', { tile: ti })} className="btn bg-amber-500 !py-3 flex justify-between"><span>{place(t, E.TILES[ti])} {level(t, u.props[ti].lv)}</span><span>{t('抵押', 'Mortgage')} +{E.mortValue(u, ti)}</span></button>)}
      {cash >= u.debt.amt && <Big onClick={() => go('settle')}>✅ {t('支付', 'Pay')}</Big>}<button onClick={() => go('giveup')} className="btn bg-rose-600 !py-2">{t('宣告破产', 'Declare bankruptcy')}</button></div>
  } else if (u.phase === 'auction') {
    const a = u.auction, hi = a.bid
    body = <div className="flex flex-col gap-2"><div className="cute text-2xl text-center">🔨 {place(t, E.TILES[a.tile])}（{E.TILES[a.tile].price}）</div><div className="text-center">{t('当前最高', 'Top bid')} {hi || '—'} {a.by && `· ${name(a.by)}`} · ⏱ {secs(u.deadline)}s</div>
      <div className="grid grid-cols-3 gap-2">{[10, 50, 100].map((inc) => <button key={inc} disabled={hi + inc > cash} onClick={() => go('bid', { amt: hi + inc })} className="btn bg-amber-500 !py-4 disabled:opacity-40">+{inc}</button>)}</div><div className="text-center opacity-70 text-sm">{t('出价 = 当前价 + 加价 · 你的现金', 'Your bid = current + raise · your cash')} {cash}</div></div>
  } else if (!mine) body = <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center"><Avatar a={by[curId]?.avatar} size={90} /><div className="cute text-2xl">{t(`${name(curId)} 的回合`, `${name(curId)}'s turn`)}</div><div className="opacity-70">{t(...({ roll: ['掷骰中…', 'Rolling…'], moving: ['移动中…', 'Moving…'], buy: ['考虑购买…', 'Deciding to buy…'], upgrade: ['考虑升级…', 'Deciding to build…'], jail: ['结界中…', 'In the barrier…'], debt: ['还债中…', 'Paying a debt…'] }[u.phase] || ['', '']))}</div></div>
  else if (u.phase === 'roll') body = <div className="flex flex-col gap-3"><Big onClick={() => go('roll')}>🎲 {t('掷骰子', 'Roll the dice')}</Big>{m.mine.filter((ti) => u.props[ti].mort).map((ti) => <button key={ti} disabled={cash < E.redeemCost(ti)} onClick={() => go('redeem', { tile: ti })} className="btn bg-sky-500 !py-2 disabled:opacity-40">{t('赎回', 'Redeem')} {place(t, E.TILES[ti])} −{E.redeemCost(ti)}</button>)}</div>
  else if (u.phase === 'jail') body = <div className="flex flex-col gap-3"><div className="cute text-2xl text-center">🏮 {t('结界中', 'In the barrier')}</div><Big disabled={cash < E.BAIL} onClick={() => go('bail')} className="bg-amber-500 disabled:opacity-40">{t(`付 ${E.BAIL} 保释并掷骰`, `Pay ${E.BAIL} bail and roll`)}</Big><Big onClick={() => go('rest')} className="bg-slate-500">😴 {t('歇一回合', 'Rest a turn')}</Big></div>
  else if (u.phase === 'buy') body = <div className="flex flex-col gap-3"><div className="cute text-2xl text-center">🏷️ {place(t, tile)}</div><div className="text-center">{t('价格', 'Price')} {tile.price} · {t('基础租金', 'Base rent')} {E.baseRent(tile)} · ⏱ {secs(u.deadline)}s</div><Big disabled={cash < tile.price} onClick={() => go('buy')} className="disabled:opacity-40">{t('购买', 'Buy')} −{tile.price}</Big><Big onClick={() => go('skip')} className="bg-amber-500">🔨 {t('放弃 → 竞拍', 'Skip → auction')}</Big></div>
  else if (u.phase === 'upgrade') { const pr = u.props[tile.i]; body = <div className="flex flex-col gap-3"><div className="cute text-2xl text-center">🏯 {place(t, tile)} · {level(t, pr.lv)}</div><Big onClick={() => go('upgrade')}>{t('升级', 'Build')} → {level(t, pr.lv + 1)} −{E.upCost(tile)}</Big><Big onClick={() => go('noup')} className="bg-slate-500">{t('不升级', 'Not now')}</Big></div> }
  else body = <div className="flex-1 flex items-center justify-center cute text-2xl">{u.banner ? news(t, u.banner, name) : '…'}</div>
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 min-h-0">
      <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2"><Avatar a={by[pid]?.avatar} size={36} /><div className="font-black flex-1">{name(pid)}</div><div className="cute text-2xl" style={{ color: '#a8620f' }}>🪙 {cash}</div></div>
      <div className="flex gap-2"><button onClick={() => setTab('game')} className={`flex-1 rounded-xl py-1 font-black ${tab === 'game' ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>🎲 {t('游戏', 'Play')}</button><button onClick={() => setTab('props')} className={`flex-1 rounded-xl py-1 font-black ${tab === 'props' ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>🏠 {t('我的地产', 'Property')} ({m.mine.length})</button><button onClick={() => setTab('money')} className={`flex-1 rounded-xl py-1 font-black ${tab === 'money' ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>📒 {t('排名收支', 'Money')}</button></div>
      <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-2">
        {tab === 'game' ? body : tab === 'money' ? <><div className="rounded-2xl p-2" style={{ background: '#faf6ec', color: '#24292e', border: '2px solid #24292e' }}><MoneyTable order={u.order} total={u.nw} book={u.book} by={by} t={t} why={false} /></div><MyMoney book={(u.book || []).filter((e) => e.p === pid)} t={t} /></> : <div className="flex flex-col gap-2">{m.mine.length === 0 && <div className="text-center opacity-70 py-6">{t('还没有地产', 'No property yet')}</div>}{m.mine.map((ti) => { const pr = u.props[ti], tt = E.TILES[ti]; return <div key={ti} className="rounded-2xl bg-white/10 p-2 flex items-center gap-2"><span style={{ width: 14, height: 14, borderRadius: 4, background: E.GROUPS[tt.g].c, border: '2px solid #24292e' }} /><div className="flex-1 font-black">{place(t, tt)}<div className="text-xs opacity-70 font-normal">{pr.mort ? t('已抵押', 'Mortgaged') : level(t, pr.lv)} · {t('租金', 'Rent')} {E.rentOf(u, ti)}</div></div><span className="text-sm">{tt.price}</span></div> })}<div className="text-sm opacity-70 text-center">{t('身家', 'Net worth')} {u.nw[pid]}</div></div>}
      </div>
      <div className="flex gap-2">{EM.map((k, i) => <button key={k} onClick={() => go('emote', { k: ['😭 房租太贵', '💰 发财了', '😈 哈哈'][i] })} className="flex-1 rounded-xl bg-white/15 py-1 text-sm font-black">{t(['😭 房租太贵', '💰 发财了', '😈 哈哈'][i], ['😭 Rent!', '💰 Rich!', '😈 Haha'][i])}</button>)}</div>
    </div>
  )
}
