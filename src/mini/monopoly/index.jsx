import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { sfx } from '../../sfx'
import { fx } from '../../components/ui/ParticleOverlay'
import { haptic } from '../../utils/soundEngine'
import MapStage from '../MapStage'
import { RulesBox, R, Spectator, byIdOf, secs } from '../ui'
import * as E from './engine'
export { create, handle, onTimer, pub, priv } from './engine'

export const id = 'monopoly', icon = '🏮', zh = '妖灵大富翁', en = 'Spirit Town Monopoly', min = 2, max = 8
export const defaults = { money: 1500, mode: 'r15' }
export const ownSound = true
const COL = ['#e76f51', '#3d9970', '#4895ef', '#f4a261', '#c77dff', '#f15bb5', '#2a9d8f', '#8d6e63']
const FACE = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const Die = ({ n, size = 56 }) => <div style={{ width: size, height: size, background: '#fffdf5', border: '3px solid #24292e', borderRadius: size / 5, display: 'grid', gridTemplate: 'repeat(3,1fr)/repeat(3,1fr)', padding: size / 9, boxShadow: '0 3px 0 rgba(36,41,46,.4)' }}>{Array.from({ length: 9 }, (_, i) => <span key={i} style={{ margin: 'auto', width: size / 7, height: size / 7, borderRadius: '50%', background: (FACE[n] || []).includes(i) ? '#24292e' : 'transparent' }} />)}</div>
const fillName = (txt, name) => String(txt || '').replace(/\{([^}]+)\}/g, (_, i) => name(i))

export function Settings({ settings, set }) {
  const s = { ...defaults, ...settings }
  const B = ({ on, children, ...p }) => <button {...p} className={`flex-1 rounded-xl py-2 font-black ${on ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>{children}</button>
  return <div className="flex flex-col gap-2">
    <div className="font-bold">起始金币 / Start gold</div><div className="flex gap-2">{[1500, 2000].map((m) => <B key={m} on={s.money === m} onClick={() => set({ money: m })}>{m}</B>)}</div>
    <div className="font-bold">胜利方式 / Win mode</div><div className="flex gap-2"><B on={s.mode === 'r15'} onClick={() => set({ mode: 'r15' })}>15 回合</B><B on={s.mode === 'r20'} onClick={() => set({ mode: 'r20' })}>20 回合</B><B on={s.mode === 'last'} onClick={() => set({ mode: 'last' })}>最后大亨</B></div>
  </div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">在 32 格的妖灵小镇里买地、盖楼、收租。回合制结束时身家（现金+地产+建筑）最高者获胜，或成为最后的大亨。 / Buy, build and collect rent; richest net worth wins after the round limit, or be the last tycoon.</R>
    <R k="行动 Turn">轮到你时掷两颗骰子前进。掷出双数再来一回合，连续三次双数进结界。 / Roll two dice; doubles give another turn, three in a row jails you.</R>
    <R k="买地 Buy">落在无主地可购买；放弃则 10 秒即时竞拍，所有人都能出价。 / Buy free land, or skip to a 10 s instant auction.</R>
    <R k="升级 Build">落在自己的地：小屋→阁楼→灵殿，租金翻倍增长；集齐同色区租金×2。 / Upgrade to 小屋 → 阁楼 → 灵殿; a full colour set doubles rent.</R>
    <R k="特殊 Special">经过起点+200；机会/命运卡；传送门；税收进灵泉奖池，停在奖池格全部归你；客栈歇脚可付100保释或歇一回合。 / GO +200, cards, warp, tax feeds the pool, inn = pay 100 or rest.</R>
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
  const [rolling, setRolling] = useState(false)
  // hop tile by tile
  useEffect(() => {
    const m = u.move
    if (!m || m.n === lastMove.current) { if (!m) setDisp(u.pos); return }
    lastMove.current = m.n
    const p = m.pid
    if (m.warp || !m.steps) { setDisp((d) => ({ ...d, [p]: u.pos[p] })); sfx.pop(); return }
    const dir = m.steps > 0 ? 1 : -1, n = Math.abs(m.steps)
    let i = 0, pos = m.from
    const iv = setInterval(() => { i++; pos = (pos + dir + E.N) % E.N; setDisp((d) => ({ ...d, [p]: pos })); setHopKey((k) => k + 1); sfx.pop(); if (i >= n) { clearInterval(iv); setDisp((d) => ({ ...d, [p]: u.pos[p] })) } }, E.MS.hop)
    return () => clearInterval(iv)
  }, [u.move?.n]) // eslint-disable-line
  useEffect(() => { if (u.rollN !== rollKey.current && u.phase === 'moving' && u.move && u.doubles >= 0) { rollKey.current = u.rollN; setRolling(true); sfx.flip(); setTimeout(() => setRolling(false), 700) } }, [u.rollN, u.phase]) // eslint-disable-line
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
      <div className="min-w-0 flex-1 leading-tight"><div className="font-black truncate text-sm">{by[p]?.name}{u.jailed[p] ? ' 🏮' : ''}</div><div className="text-sm font-black" style={{ color: '#a8620f' }}>🪙 {u.cash[p]}</div><div className="text-[10px] opacity-70">身家 {u.nw[p]}</div></div>
    </div>
  }
  return (
    <MapStage src="monopoly-map.png">
      {/* owner flags */}
      {Object.entries(u.props).map(([ti, pr]) => { const [x, y] = E.pctOf(+ti), oi = u.order.indexOf(pr.o); return <div key={ti} className="absolute flex items-center justify-center font-black" style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(8px,-30px)', minWidth: 26, height: 22, padding: '0 5px', borderRadius: 8, background: COL[oi % 8], border: '2px solid #24292e', color: '#fff', fontSize: 12, opacity: pr.mort ? .45 : 1, zIndex: 3 }}>{pr.mort ? '押' : pr.lv ? ['', '屋', '阁', '殿'][pr.lv] : '⚑'}{pr.lv > 1 ? pr.lv : ''}</div> })}
      {/* tokens */}
      {Object.entries(atTile).flatMap(([ti, arr]) => arr.map((p, k) => { const [x, y] = E.pctOf(+ti); const on = p === curId; return <div key={p} className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: `translate(${-28 + (k - (arr.length - 1) / 2) * 26}px, ${-58}px)`, transition: 'left .22s, top .22s', zIndex: 5 + (on ? 2 : 0) }}><div key={on ? hopKey : 0} className={on ? 'hop' : ''} style={{ filter: on ? 'drop-shadow(0 0 8px #f4a261)' : undefined }}><Avatar a={by[p]?.avatar} size={56} /></div></div> }))}
      {/* HUD */}
      <div className="absolute flex flex-col gap-1.5" style={{ left: 8, top: 58, zIndex: 9 }}>{u.order.slice(0, half).map((p) => <Card key={p} p={p} />)}</div>
      <div className="absolute flex flex-col gap-1.5" style={{ right: 8, top: 58, zIndex: 9 }}>{u.order.slice(half).map((p) => <Card key={p} p={p} />)}</div>
      <div className="absolute px-4 py-1 rounded-full font-black" style={{ left: '50%', top: 188, transform: 'translateX(-50%)', background: 'rgba(250,246,236,.96)', border: '3px solid #24292e', color: '#24292e', zIndex: 9 }}>{u.rounds ? `第 ${u.round}/${u.rounds} 回合` : `第 ${u.round} 回合`} · ⛲ {u.pot}{u.deadline && u.phase !== 'after' && u.phase !== 'moving' ? ` · ⏱ ${secs(u.deadline)}s` : ''}</div>
      {/* centre island */}
      <div className="absolute flex flex-col items-center gap-3" style={{ left: '50%', top: '50%', transform: 'translate(-50%,-50%)', zIndex: 8, width: 420 }}>
        {u.phase !== 'over' && <div className={`flex gap-3 ${rolling ? 'dice-roll' : ''}`}><Die n={u.dice[0]} size={62} /><Die n={u.dice[1]} size={62} /></div>}
        <div className="rounded-3xl px-5 py-3 text-center" style={{ background: 'rgba(250,246,236,.97)', border: '3px solid #24292e', color: '#24292e', minWidth: 300, boxShadow: '0 5px 0 rgba(36,41,46,.35)' }}>
          {u.phase === 'over' ? <div><div className="cute text-3xl">🏆 {name(u.winner)} 获胜！</div>{u.ranking.map((p, i) => <div key={p} className="text-lg font-bold flex items-center justify-center gap-2"><span>{i + 1}.</span><Avatar a={by[p]?.avatar} size={28} />{by[p]?.name} · {u.nw[p]}</div>)}</div>
            : bn ? <div className="cute text-2xl pop">{bn.icon} {fillName(bn.text, name)}</div>
              : u.phase === 'auction' ? <div className="cute text-2xl">🔨 竞拍「{E.TILES[u.auction.tile].zh}」<br />当前 {u.auction.bid || '—'} {u.auction.by ? `(${name(u.auction.by)})` : ''} ⏱ {secs(u.deadline)}s</div>
                : u.phase === 'debt' ? <div className="cute text-2xl">⚠️ {name(u.debt.pid)} 需要抵押地产还债 {u.debt.amt}</div>
                  : u.phase === 'buy' ? <div className="cute text-2xl">{name(curId)} 正在考虑购买「{E.TILES[u.pos[curId]].zh}」{E.TILES[u.pos[curId]].price}</div>
                    : <div className="cute text-2xl">{name(curId)} 的回合</div>}
        </div>
      </div>
      {u.emote && <Emote key={u.emote.n} e={u.emote} p={by[u.emote.pid]} />}
    </MapStage>
  )
}
const Emote = ({ e, p }) => <div className="absolute pop" style={{ left: '50%', bottom: 26, transform: 'translateX(-50%)', zIndex: 9, background: 'rgba(250,246,236,.97)', border: '3px solid #24292e', borderRadius: 20, padding: '4px 14px', color: '#24292e' }}><span className="inline-flex items-center gap-2 font-black"><Avatar a={p?.avatar} size={34} />{e.k}</span></div>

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
  if (!u.alive[pid]) body = <div className="flex-1 flex items-center justify-center cute text-3xl">💸 你已破产，继续围观吧</div>
  else if (u.phase === 'over') body = <div className="flex-1 flex flex-col items-center justify-center gap-2 cute text-3xl">🏆 {name(u.winner)}<div className="text-lg opacity-80">你的身家 {u.nw[pid]}</div></div>
  else if (u.phase === 'debt' && u.debt.pid === pid) {
    const need = u.debt.amt - cash
    body = <div className="flex flex-col gap-2"><div className="cute text-2xl text-center">⚠️ 欠款 {u.debt.amt}，还差 {Math.max(0, need)}</div>
      {m.mine.filter((ti) => !u.props[ti].mort).map((ti) => <button key={ti} onClick={() => go('mortgage', { tile: ti })} className="btn bg-amber-500 !py-3 flex justify-between"><span>{E.TILES[ti].zh} {E.LV_NAME[u.props[ti].lv]}</span><span>抵押 +{E.mortValue(u, ti)}</span></button>)}
      {cash >= u.debt.amt && <Big onClick={() => go('settle')}>✅ 支付</Big>}<button onClick={() => go('giveup')} className="btn bg-rose-600 !py-2">宣告破产</button></div>
  } else if (u.phase === 'auction') {
    const a = u.auction, hi = a.bid
    body = <div className="flex flex-col gap-2"><div className="cute text-2xl text-center">🔨 {E.TILES[a.tile].zh}（{E.TILES[a.tile].price}）</div><div className="text-center">当前最高 {hi || '—'} {a.by && `· ${name(a.by)}`} · ⏱ {secs(u.deadline)}s</div>
      <div className="grid grid-cols-3 gap-2">{[10, 50, 100].map((inc) => <button key={inc} disabled={hi + inc > cash} onClick={() => go('bid', { amt: hi + inc })} className="btn bg-amber-500 !py-4 disabled:opacity-40">+{inc}</button>)}</div><div className="text-center opacity-70 text-sm">出价 = 当前价 + 加价 · 你的现金 {cash}</div></div>
  } else if (!mine) body = <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center"><Avatar a={by[curId]?.avatar} size={90} /><div className="cute text-2xl">{name(curId)} 的回合</div><div className="opacity-70">{({ roll: '掷骰中…', moving: '移动中…', buy: '考虑购买…', upgrade: '考虑升级…', jail: '结界中…', after: '…', debt: '还债中…' })[u.phase] || ''}</div></div>
  else if (u.phase === 'roll') body = <div className="flex flex-col gap-3"><Big onClick={() => go('roll')}>🎲 掷骰子</Big>{m.mine.filter((ti) => u.props[ti].mort).map((ti) => <button key={ti} disabled={cash < E.redeemCost(ti)} onClick={() => go('redeem', { tile: ti })} className="btn bg-sky-500 !py-2 disabled:opacity-40">赎回 {E.TILES[ti].zh} −{E.redeemCost(ti)}</button>)}</div>
  else if (u.phase === 'jail') body = <div className="flex flex-col gap-3"><div className="cute text-2xl text-center">🏮 结界中</div><Big disabled={cash < E.BAIL} onClick={() => go('bail')} className="bg-amber-500 disabled:opacity-40">付 {E.BAIL} 保释并掷骰</Big><Big onClick={() => go('rest')} className="bg-slate-500">😴 歇一回合</Big></div>
  else if (u.phase === 'buy') body = <div className="flex flex-col gap-3"><div className="cute text-2xl text-center">🏷️ {tile.zh}</div><div className="text-center">价格 {tile.price} · 基础租金 {E.baseRent(tile)} · ⏱ {secs(u.deadline)}s</div><Big disabled={cash < tile.price} onClick={() => go('buy')} className="disabled:opacity-40">购买 −{tile.price}</Big><Big onClick={() => go('skip')} className="bg-amber-500">🔨 放弃 → 竞拍</Big></div>
  else if (u.phase === 'upgrade') { const pr = u.props[tile.i]; body = <div className="flex flex-col gap-3"><div className="cute text-2xl text-center">🏯 {tile.zh} · {E.LV_NAME[pr.lv]}</div><Big onClick={() => go('upgrade')}>升级 → {E.LV_NAME[pr.lv + 1]} −{E.upCost(tile)}</Big><Big onClick={() => go('noup')} className="bg-slate-500">不升级</Big></div> }
  else body = <div className="flex-1 flex items-center justify-center cute text-2xl">{u.banner ? fillName(u.banner.text, name) : '…'}</div>
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 min-h-0">
      <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2"><Avatar a={by[pid]?.avatar} size={36} /><div className="font-black flex-1">{name(pid)}</div><div className="cute text-2xl" style={{ color: '#a8620f' }}>🪙 {cash}</div></div>
      <div className="flex gap-2"><button onClick={() => setTab('game')} className={`flex-1 rounded-xl py-1 font-black ${tab === 'game' ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>🎲 游戏</button><button onClick={() => setTab('props')} className={`flex-1 rounded-xl py-1 font-black ${tab === 'props' ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>🏠 我的地产 ({m.mine.length})</button></div>
      <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-2">
        {tab === 'game' ? body : <div className="flex flex-col gap-2">{m.mine.length === 0 && <div className="text-center opacity-70 py-6">还没有地产</div>}{m.mine.map((ti) => { const pr = u.props[ti], tt = E.TILES[ti]; return <div key={ti} className="rounded-2xl bg-white/10 p-2 flex items-center gap-2"><span style={{ width: 14, height: 14, borderRadius: 4, background: E.GROUPS[tt.g].c, border: '2px solid #24292e' }} /><div className="flex-1 font-black">{tt.zh}<div className="text-xs opacity-70 font-normal">{pr.mort ? '已抵押' : E.LV_NAME[pr.lv]} · 租金 {E.rentOf(u, ti)}</div></div><span className="text-sm">{tt.price}</span></div> })}<div className="text-sm opacity-70 text-center">身家 {u.nw[pid]}</div></div>}
      </div>
      <div className="flex gap-2">{EM.map((k, i) => <button key={k} onClick={() => go('emote', { k: ['😭 房租太贵', '💰 发财了', '😈 哈哈'][i] })} className="flex-1 rounded-xl bg-white/15 py-1 text-sm font-black">{['😭 房租太贵', '💰 发财了', '😈 哈哈'][i]}</button>)}</div>
    </div>
  )
}
