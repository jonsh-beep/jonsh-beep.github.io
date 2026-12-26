import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import { Sprite, ART } from '../../components/art/Art'
import * as E from './engine'
import { HEXES, VERTS, EDGES, RES, RES_INFO, COST, SCROLLS, total, afford } from './engine'

export const id = 'island', icon = '🏝️', zh = '妖灵开拓岛', en = 'Spirit Isle', min = 3, max = 6
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">胜利分数 / Points to win</div>
      <div className="flex gap-2">{[[7, '7 分（快速）', 'Quick'], [10, '10 分（标准）', 'Standard']].map(([n, a, b]) => <button key={n} onClick={() => set({ target: n })} className={`flex-1 rounded-xl py-2 font-black text-sm ${s.target === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{a}<br />{b}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">先拿到目标分数的人获胜：村落 1 分，灵阁 2 分，功德卷 1 分。 / First to the target wins: village 1, pavilion 2, merit scroll 1.</R>
      <R k="开局 Setup">按蛇形顺序各放 2 个村落和 2 条路，第二个村落立刻收一次资源。 / In snake order place 2 villages and 2 roads; the second village pays out at once.</R>
      <R k="回合 Turn">掷两颗骰子，点数相同的地块给旁边的村落 1 张、灵阁 2 张；然后建造、交易、用卷轴。 / Roll two dice; matching tiles pay villages 1 and pavilions 2. Then build, trade and use scrolls.</R>
      <R k="建造 Costs">路：木+砖。村落：木+砖+毛+麦。灵阁：2 麦+3 矿。卷轴：毛+麦+矿。村落之间至少隔一个路口。 / Road: wood+brick. Village: wood+brick+wool+wheat. Pavilion: 2 wheat+3 ore. Scroll: wool+wheat+ore. Villages need a gap of one corner.</R>
      <R k="灵狐 Fox">掷出 7：手牌超过 7 张的人弃一半，当前玩家移动灵狐并偷一张牌，灵狐所在地块不产出。 / On a 7, hands over 7 discard half; move the spirit fox, steal a card, and that tile stops producing.</R>
      <R k="奖励 Bonus">最长道路（至少 5 段）+2 分；打出护卫卷最多（至少 3 张）+2 分。 / Longest road (5+) +2; most guard scrolls played (3+) +2.</R>
      <R k="交易 Trade">仓库 4 换 1；也可以在手机上向大家发起交易，先接受的人成交。 / Bank 4:1, or post an offer on your phone; the first to accept trades.</R>
    </div>
  )
}

// ---- board art ----
const U = 100
const PCOL = ['#e5484d', '#2f7de1', '#f59e0b', '#9b5de5', '#12a594', '#e93d82']
const INK = '#24292e'
const TILE = { bamboo: '#8ecf8a', stone: '#b7bfcc', lotus: '#f4b8cf', clay: '#dc9a74', wheat: '#f2d478', barren: '#d8cbae' }
const vx = (v) => VERTS[v].x * U, vy = (v) => VERTS[v].y * U
const box = (h) => {
  const xs = h.v.map(vx), ys = h.v.map(vy), x = Math.min(...xs), y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

// painted art: ct-* resource icons, is-* tiles and pieces
const asset = (n) => ART(`sprites/${n}.webp`)
const Ic = ({ r, n = `ct-${r}`, size = '1.4em' }) => <Sprite name={n} size={size} style={{ display: 'inline-block', verticalAlign: '-0.35em' }} />
const Fox = ({ x, y }) => <g transform={`translate(${x} ${y})`}>
  <ellipse cx="0" cy="30" rx="28" ry="8" fill="rgba(0,0,0,.3)" />
  <image href={asset('is-fox')} x="-42" y="-52" width="84" height="86" preserveAspectRatio="xMidYMax meet" />
</g>

const Piece = ({ x, y, c, name, r, w }) => <g transform={`translate(${x} ${y})`}>
  <ellipse cx="0" cy="13" rx={r} ry={r * 0.55} fill={c} stroke={INK} strokeWidth="4" />
  <image href={asset(name)} x={-w / 2} y={-w * 0.78} width={w} height={w} preserveAspectRatio="xMidYMax meet" />
</g>
const Village = ({ x, y, c }) => <Piece x={x} y={y} c={c} name="is-house" r={27} w={62} />
const Pavilion = ({ x, y, c }) => <Piece x={x} y={y} c={c} name="is-pavilion" r={37} w={88} />

export function Board({ u, spots = null, sel = null, onPick = null, view = '-500 -440 1000 880', style }) {
  const list = spots?.list || []
  const col = (p) => PCOL[u.order.indexOf(p)] || '#888'
  const roadLine = (e) => {
    const { a, b } = EDGES[e], k = 0.17
    return { x1: vx(a) + (vx(b) - vx(a)) * k, y1: vy(a) + (vy(b) - vy(a)) * k, x2: vx(b) - (vx(b) - vx(a)) * k, y2: vy(b) - (vy(b) - vy(a)) * k }
  }
  const tap = (i) => (onPick ? () => onPick(i) : undefined)
  return (
    <svg viewBox={view} className="no-outline" style={{ display: 'block', width: '100%', ...style }}>
      <polygon points="0,-436 452,-224 452,210 0,420 -452,210 -452,-224" fill="#6fc3cf" stroke="#3d8f9c" strokeWidth="8" strokeLinejoin="round" />
      {HEXES.map((h, i) => {
        const tile = u.hexes[i], x = h.x * U, y = h.y * U
        const pts = h.v.map((v) => `${vx(v).toFixed(1)},${vy(v).toFixed(1)}`).join(' ')
        return (
          <g key={i}>
            <polygon points={pts} fill={TILE[tile.res]} />
            <image href={asset(`is-${tile.res}`)} {...box(h)} preserveAspectRatio="none" />
            <polygon points={pts} fill="none" stroke="#fbeec4" strokeWidth="9" strokeLinejoin="round" />
            <g transform={`translate(${x} ${y})`}>
              {tile.num && <g>
                <circle cy="34" r="30" fill="#fffaf0" stroke={INK} strokeWidth="3" />
                <text y="42" textAnchor="middle" fontSize="34" fontWeight="900" fill={tile.num === 6 || tile.num === 8 ? '#c4303c' : INK}>{tile.num}</text>
                <text y="58" textAnchor="middle" fontSize="15" fontWeight="900" fill={tile.num === 6 || tile.num === 8 ? '#c4303c' : INK}>{'•'.repeat(6 - Math.abs(7 - tile.num))}</text>
              </g>}
            </g>
          </g>
        )
      })}
      {Object.entries(u.roads).map(([e, p]) => <g key={e} strokeLinecap="round"><line {...roadLine(+e)} stroke={INK} strokeWidth="22" /><line {...roadLine(+e)} stroke={col(p)} strokeWidth="13" /></g>)}
      {Object.entries(u.buildings).map(([v, b]) => (b.city ? <Pavilion key={v} x={vx(+v)} y={vy(+v)} c={col(b.p)} /> : <Village key={v} x={vx(+v)} y={vy(+v)} c={col(b.p)} />))}
      <Fox x={HEXES[u.fox].x * U + (u.hexes[u.fox].num ? 46 : 0)} y={HEXES[u.fox].y * U + (u.hexes[u.fox].num ? 26 : 20)} />
      {spots?.kind === 'road' && list.map((e) => <g key={e} onClick={tap(e)} data-spot={e}>
        <line {...roadLine(e)} stroke={sel === e ? '#ff8a00' : '#ffffff'} strokeWidth={sel === e ? 20 : 12} strokeLinecap="round" strokeDasharray={sel === e ? 'none' : '2 18'} />
        <circle cx={EDGES[e].x * U} cy={EDGES[e].y * U} r="42" fill="transparent" />
      </g>)}
      {(spots?.kind === 'village' || spots?.kind === 'city') && list.map((v) => <g key={v} onClick={tap(v)} data-spot={v}>
        <circle cx={vx(v)} cy={vy(v)} r={spots.kind === 'city' ? 36 : 22} fill={sel === v ? '#ff8a00' : spots.kind === 'city' ? 'none' : 'rgba(255,255,255,.9)'} stroke={spots.kind === 'city' && sel !== v ? '#fff' : INK} strokeWidth={spots.kind === 'city' ? 7 : 4} />
        {sel === v && (spots.kind === 'city' ? <Pavilion x={vx(v)} y={vy(v)} c="#fff4d6" /> : <Village x={vx(v)} y={vy(v)} c="#fff4d6" />)}
        <circle cx={vx(v)} cy={vy(v)} r="48" fill="transparent" />
      </g>)}
      {spots?.kind === 'fox' && list.map((i) => <g key={i} onClick={tap(i)} data-spot={i}>
        <circle cx={HEXES[i].x * U} cy={HEXES[i].y * U} r="66" fill={sel === i ? 'rgba(255,138,0,.45)' : 'transparent'} stroke={sel === i ? '#ff8a00' : 'rgba(255,255,255,.75)'} strokeWidth={sel === i ? 10 : 4} strokeDasharray={sel === i ? 'none' : '12 14'} />
      </g>)}
    </svg>
  )
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
export const Die = ({ n, size = 64 }) => <svg className="no-outline" width={size} height={size} viewBox="0 0 60 60"><rect x="3" y="3" width="54" height="54" rx="12" fill="#fffaf0" stroke={INK} strokeWidth="4" />{(PIPS[n] || []).map((i) => <circle key={i} cx={16 + (i % 3) * 14} cy={16 + Math.floor(i / 3) * 14} r="5.5" fill={n === 1 ? '#c4303c' : INK} />)}</svg>

const costText = (c) => Object.entries(c).flatMap(([r, n]) => Array.from({ length: n }, (_, i) => <Ic key={r + i} r={r} />))
// each card of a cost, faded when the player does not hold it yet
function Cost({ cost, have, size }) {
  return Object.entries(cost).flatMap(([r, n]) => Array.from({ length: n }, (_, i) => <Sprite key={r + i} name={`ct-${r}`} size={size} style={{ filter: i < have[r] ? 'none' : 'grayscale(1)', opacity: i < have[r] ? 1 : 0.3 }} />))
}
const BagText = ({ b, t }) => <span>{RES.filter((r) => b[r]).map((r) => <span key={r} className="whitespace-nowrap mr-2"><Ic r={r} />{t(RES_INFO[r].zh, RES_INFO[r].en)}×{b[r]}</span>)}</span>
const emptyBag = () => Object.fromEntries(RES.map((r) => [r, 0]))

function Stepper({ value, onChange, maxOf, t }) {
  return (
    <div className="grid grid-cols-5 gap-1">
      {RES.map((r) => (
        <div key={r} className="no-outline flex flex-col items-center rounded-xl py-1" style={{ background: '#fffaf0', color: INK, border: `2px solid ${RES_INFO[r].color}` }}>
          <Sprite name={`ct-${r}`} size={34} /><div className="text-xs font-black">{t(RES_INFO[r].zh, RES_INFO[r].en)}</div>
          <button onClick={() => onChange({ ...value, [r]: Math.min(maxOf(r), value[r] + 1) })} disabled={value[r] >= maxOf(r)} className="w-full text-xl font-black disabled:opacity-30">＋</button>
          <div className="text-xl font-black">{value[r]}</div>
          <button onClick={() => onChange({ ...value, [r]: Math.max(0, value[r] - 1) })} disabled={!value[r]} className="w-full text-xl font-black disabled:opacity-30">－</button>
        </div>
      ))}
    </div>
  )
}

const ResPick = ({ value, onPick, allow = () => true, t }) => (
  <div className="grid grid-cols-5 gap-1">
    {RES.map((r) => <button key={r} disabled={!allow(r)} onClick={() => onPick(r)} className="no-outline rounded-xl py-2 font-black text-xs disabled:opacity-30" style={{ background: value === r ? '#f6c667' : '#fffaf0', color: INK, border: `3px solid ${value === r ? INK : RES_INFO[r].color}` }}><div className="text-xl"><Ic r={r} /></div>{t(RES_INFO[r].zh, RES_INFO[r].en)}</button>)}
  </div>
)

const BUILD = { road: ['道路', 'Road', '🛤️'], village: ['村落', 'Village', '🏠'], city: ['灵阁', 'Pavilion', '🏯'], scroll: ['卷轴', 'Scroll', '📜'] }
const BUILD_PIC = { road: 'is-bridge', village: 'is-house', city: 'is-pavilion', scroll: 'is-scroll' }

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [mode, setMode] = useState(null)
  const [sel, setSel] = useState(null)
  const [give, setGive] = useState(emptyBag)
  const [want, setWant] = useState(emptyBag)
  const [showMap, setShowMap] = useState(false)
  const key = `${u.turnNo}-${u.phase}-${u.turn}-${u.setupStep}-${Object.keys(u.roads).length}-${Object.keys(u.buildings).length}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setMode(null); setSel(null); setGive(emptyBag()); setWant(emptyBag()) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = m.mine, have = m.res, pid = me.pid
  const open = (x) => { setMode(x); setSel(null); setGive(emptyBag()); setWant(emptyBag()) }

  // which pieces the map should offer right now
  const placing = !mine ? null : u.phase === 'setup' ? u.setupStep : u.phase === 'main' && u.freeRoads > 0 ? 'road' : u.phase === 'main' && BUILD[mode] && mode !== 'scroll' ? mode : null
  const foxing = mine && u.phase === 'fox' && !!m.fox
  const victims = foxing && sel !== null ? m.fox[sel] || [] : []
  const spots = foxing ? { kind: 'fox', list: m.fox.map((x, i) => (x ? i : null)).filter((x) => x !== null) } : placing ? { kind: placing, list: m.spots[placing] } : null

  const offer = u.offer
  const canAccept = offer && afford(have, offer.want)

  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span><span className="inline-block w-3 h-3 rounded-full mr-1" style={{ background: PCOL[u.order.indexOf(pid)] }} />🏆 {u.scores[pid]}{m.scrolls.some((s) => s.k === 'merit') && u.phase !== 'over' ? `+${m.scrolls.filter((s) => s.k === 'merit').length}` : ''}/{u.target}</span>
        <span>{u.dice ? <><Ic n="is-dice" /> {`${u.dice[0]}+${u.dice[1]}=${u.dice[0] + u.dice[1]}`}</> : ''}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {RES.map((r) => <div key={r} className="no-outline rounded-xl text-center py-1 font-black" style={{ background: '#fffaf0', color: INK, border: `3px solid ${RES_INFO[r].color}` }}><Sprite name={`ct-${r}`} size={40} style={{ margin: '0 auto' }} /><div className="text-xs">{t(RES_INFO[r].zh, RES_INFO[r].en)}</div><div className="text-2xl leading-tight">{have[r]}</div></div>)}
      </div>
      {u.gain?.[pid] && u.phase === 'main' && <div className="text-center text-sm">{t('本次收获', 'You got')} <BagText b={u.gain[pid]} t={t} /></div>}
      {m.stolen && <div className="text-center text-sm text-amber-300">{m.stolen.by === pid ? t('你偷到了', 'You took') : t('灵狐叼走了你的', 'The fox took your')} <Ic r={m.stolen.res} />{t(RES_INFO[m.stolen.res].zh, RES_INFO[m.stolen.res].en)}</div>}

      {u.phase !== 'over' && u.phase !== 'discard' && (mine ? <div className="cute text-xl text-center text-amber-300 pop">{u.phase === 'setup' ? (u.setupStep === 'village' ? t('放一个村落', 'Place a village') : t('放一条路', 'Place a road')) : u.phase === 'fox' ? t('移动灵狐', 'Move the spirit fox') : t('轮到你了！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}

      {u.phase === 'roll' && mine && <button onClick={() => send({ a: 'roll' })} className="btn bg-amber-400 !py-4 !text-2xl"><Ic n="is-dice" /> {t('掷骰子', 'Roll dice')}</button>}

      {u.phase === 'discard' && (m.discard ? <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="text-center font-black">{t(`灵狐来了！请弃 ${m.discard} 张`, `The fox! Discard ${m.discard} cards`)}（{total(give)}/{m.discard}）</div>
        <Stepper value={give} onChange={(v) => total(v) <= m.discard && setGive(v)} maxOf={(r) => have[r]} t={t} />
        <button disabled={total(give) !== m.discard} onClick={() => send({ a: 'discard', res: give })} className="btn bg-rose-500 !py-2">{t('弃掉', 'Discard')}</button>
      </div> : <div className="text-center opacity-80">{t('等大家弃牌…', 'Waiting for discards…')}</div>)}

      {offer && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2 text-sm">
        <div className="font-black text-center"><Who p={by[offer.by]} /> {t('发起交易', 'offers a trade')}</div>
        <div>{t('给出', 'Gives')}：<BagText b={offer.give} t={t} /></div>
        <div>{t('想要', 'Wants')}：<BagText b={offer.want} t={t} /></div>
        {offer.by === pid
          ? <button onClick={() => send({ a: 'cancel' })} className="btn bg-white/20 !py-2 !text-base">{t('撤回', 'Cancel')}</button>
          : offer.replies[pid] ? <div className="text-center opacity-70">{t('你已拒绝', 'You declined')}</div>
            : <div className="grid grid-cols-2 gap-2"><button disabled={!canAccept} onClick={() => send({ a: 'reply', yes: true })} className="btn bg-emerald-500 !py-2 !text-base">{canAccept ? t('接受', 'Accept') : t('资源不够', "Can't afford")}</button><button onClick={() => send({ a: 'reply', yes: false })} className="btn bg-rose-500 !py-2 !text-base">{t('拒绝', 'Decline')}</button></div>}
      </div>}

      {u.phase === 'main' && mine && !placing && mode !== 'bank' && mode !== 'offer' && mode !== 'bounty' && mode !== 'gather' && <>
        <div className="grid grid-cols-4 gap-1.5">
          {Object.keys(BUILD).map((k) => {
            const ok = afford(have, COST[k]) && (k === 'scroll' ? u.deckLeft > 0 : m.spots[k].length > 0)
            return (
              <button key={k} disabled={!ok} onClick={() => (k === 'scroll' ? send({ a: 'buy' }) : open(k))} className="no-outline rounded-2xl flex flex-col items-center gap-0.5 px-0.5 py-1.5 font-black" style={{ background: ok ? '#ffd76a' : '#efe7d2', color: INK, textShadow: 'none', border: `3px solid ${ok ? INK : '#9d937c'}`, boxShadow: ok ? '0 4px 0 #b9821c' : 'none' }}>
                <Sprite name={BUILD_PIC[k]} size={48} style={{ opacity: ok ? 1 : 0.6 }} />
                <span className="text-sm leading-4">{t(BUILD[k][0], BUILD[k][1])}</span>
                <span className="flex flex-wrap justify-center content-start" style={{ minHeight: 40 }}><Cost cost={COST[k]} have={have} size={20} /></span>
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={!RES.some((r) => have[r] >= 4)} onClick={() => open('bank')} className="btn bg-sky-500 !py-2 !text-base">🏦 {t('仓库 4:1', 'Bank 4:1')}</button>
          <button disabled={!total(have) || !!offer || u.offers >= 4} onClick={() => open('offer')} className="btn bg-violet-500 !py-2 !text-base">🤝 {t('发起交易', 'Offer trade')}</button>
        </div>
        <button onClick={() => send({ a: 'end' })} className="btn bg-emerald-500 !py-3">{t('结束回合', 'End turn')}</button>
      </>}

      {mine && u.phase === 'main' && mode === 'bank' && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="font-black text-sm">{t('交出 4 张', 'Give 4 of')}</div>
        <ResPick value={give.pick} onPick={(r) => setGive({ ...emptyBag(), pick: r })} allow={(r) => have[r] >= 4} t={t} />
        <div className="font-black text-sm">{t('换 1 张', 'Get 1 of')}</div>
        <ResPick value={want.pick} onPick={(r) => setWant({ ...emptyBag(), pick: r })} allow={(r) => r !== give.pick} t={t} />
        <div className="grid grid-cols-2 gap-2"><button onClick={() => open(null)} className="btn bg-white/20 !py-2">{t('返回', 'Back')}</button><button disabled={!give.pick || !want.pick || give.pick === want.pick || have[give.pick] < 4} onClick={() => { send({ a: 'bank', give: give.pick, get: want.pick }); open(null) }} className="btn bg-emerald-500 !py-2">{t('兑换', 'Swap')}</button></div>
      </div>}

      {mine && u.phase === 'main' && mode === 'offer' && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="font-black text-sm">{t('我给出', 'I give')}</div>
        <Stepper value={give} onChange={setGive} maxOf={(r) => (want[r] ? 0 : have[r])} t={t} />
        <div className="font-black text-sm">{t('我想要', 'I want')}</div>
        <Stepper value={want} onChange={setWant} maxOf={(r) => (give[r] ? 0 : 9)} t={t} />
        <div className="grid grid-cols-2 gap-2"><button onClick={() => open(null)} className="btn bg-white/20 !py-2">{t('返回', 'Back')}</button><button disabled={!total(give) || !total(want)} onClick={() => { send({ a: 'offer', give, want }); open(null) }} className="btn bg-emerald-500 !py-2">{t('发起交易', 'Send offer')}</button></div>
      </div>}

      {mine && u.phase === 'main' && (mode === 'bounty' || mode === 'gather') && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="font-black text-sm">{mode === 'bounty' ? t('选 2 张（可相同）', 'Pick 2 (may repeat)') : t('收走哪种资源？', 'Which resource?')}</div>
        {mode === 'bounty' ? <Stepper value={want} onChange={(v) => total(v) <= 2 && setWant(v)} maxOf={() => 2} t={t} /> : <ResPick value={want.pick} onPick={(r) => setWant({ ...emptyBag(), pick: r })} t={t} />}
        <div className="grid grid-cols-2 gap-2"><button onClick={() => open(null)} className="btn bg-white/20 !py-2">{t('返回', 'Back')}</button>
          <button disabled={mode === 'bounty' ? total(want) !== 2 : !want.pick} onClick={() => { send({ a: 'play', k: mode, res: mode === 'bounty' ? RES.flatMap((r) => Array(want[r]).fill(r)) : want.pick }); open(null) }} className="btn bg-emerald-500 !py-2">{t('使用', 'Play')}</button></div>
      </div>}

      {(spots || showMap) && <div>
        <Board u={u} spots={spots} sel={sel} onPick={spots ? setSel : null} view="-450 -425 900 850" />
      </div>}
      {placing && <>
        <div className="text-center text-sm">{u.freeRoads > 0 && u.phase === 'main' ? t(`免费修路还剩 ${u.freeRoads} 条`, `${u.freeRoads} free road(s) left`) : t('点地图上的亮点，再确认', 'Tap a marked spot, then confirm')}</div>
        <div className="flex gap-2">
          {u.phase === 'main' && !u.freeRoads && <button onClick={() => open(null)} className="btn bg-white/20 !py-2">{t('返回', 'Back')}</button>}
          {u.phase === 'main' && u.freeRoads > 0 && <button onClick={() => send({ a: 'end' })} className="btn bg-white/20 !py-2">{t('结束回合', 'End turn')}</button>}
          <button disabled={sel === null || !spots.list.includes(sel)} onClick={() => { send({ a: 'build', kind: placing, id: sel }); open(null) }} className="btn bg-emerald-500 flex-1 !py-2">{t('确认建造', 'Build here')}</button>
        </div>
      </>}
      {foxing && <div className="flex flex-col gap-2">
        {sel === null && <div className="text-center text-sm">{t('点一个地块放灵狐', 'Tap a tile for the fox')}</div>}
        {victims.length > 0 && <><div className="text-center text-sm font-black">{t('偷谁的牌？', 'Steal from whom?')}</div>
          <div className="grid grid-cols-3 gap-2">{victims.map((p) => <button key={p} onClick={() => send({ a: 'fox', hex: sel, victim: p })} className="rounded-xl py-2 font-black text-sm bg-white/15"><Avatar a={by[p]?.avatar} size={36} /><div className="truncate">{by[p]?.name}</div><div className="text-xs">{u.counts[p]} {t('张', 'cards')}</div></button>)}</div></>}
        {sel !== null && !victims.length && <button onClick={() => send({ a: 'fox', hex: sel })} className="btn bg-emerald-500 !py-2">{t('放在这里', 'Place the fox')}</button>}
      </div>}
      {!spots && <button onClick={() => setShowMap(!showMap)} className="rounded-xl py-2 font-black text-sm bg-white/15">🗺️ {showMap ? t('收起地图', 'Hide map') : t('看地图', 'Show map')}</button>}

      {m.scrolls.length > 0 && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1">
        <div className="font-black text-sm"><Ic n="is-scroll" /> {t('我的卷轴', 'My scrolls')}</div>
        {m.scrolls.map((s, i) => <div key={i} className="flex items-center gap-2 text-sm">
          <div className="flex-1"><b>{t(SCROLLS[s.k].zh, SCROLLS[s.k].en)}</b><div className="text-xs opacity-70">{t(...SCROLLS[s.k].tip)}{s.fresh && s.k !== 'merit' ? t('（下回合可用）', ' (usable next turn)') : ''}</div></div>
          {s.ready && <button onClick={() => (s.k === 'bounty' || s.k === 'gather' ? open(s.k) : send({ a: 'play', k: s.k }))} className="btn bg-amber-400 !py-1 !px-3 !text-sm">{t('使用', 'Play')}</button>}
        </div>)}
      </div>}

      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
        <div className="cute text-3xl">🏆 <Who p={by[u.winner]} /> {t('获胜！', 'wins!')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="text-lg font-black"><Who p={by[p]} /> · {u.scores[p]}</div>)}
      </div>}
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(null)
  useEffect(() => {
    if (last.current === null) last.current = u.turnNo === 0 && u.events.at(-1)?.seq === 1 ? 0 : u.events.at(-1)?.seq || 0
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'start') say('开拓岛开局！按顺序放下村落和道路', 'Spirit Isle! Take turns placing villages and roads', { priority: 1 })
      else if (e.k === 'turn') say(`轮到${who}掷骰子`, `${who}, roll the dice`)
      else if (e.k === 'roll' && e.n !== 7) say(`${e.n}点`, `${e.n}`)
      else if (e.k === 'seven') say('七点！灵狐出动！', 'Seven! The spirit fox is on the move!', { priority: 1 })
      else if (e.k === 'steal') say(`灵狐从${name(e.from)}那里叼走了一张牌`, `The fox takes a card from ${name(e.from)}`)
      else if (e.k === 'city') say(`${who}建起了灵阁`, `${who} raises a pavilion`)
      else if (e.k === 'village' && u.phase !== 'setup') say(`${who}建了新村落`, `${who} founds a village`)
      else if (e.k === 'play') say(`${who}使用了${SCROLLS[e.card].zh}`, `${who} plays ${SCROLLS[e.card].en}`)
      else if (e.k === 'longest') say(`${who}拿下最长道路！`, `${who} takes the longest road!`, { priority: 1 })
      else if (e.k === 'largest') say(`${who}拿下最强护卫！`, `${who} has the largest guard!`, { priority: 1 })
      else if (e.k === 'offer') say(`${who}发起交易`, `${who} offers a trade`)
      else if (e.k === 'trade') say('成交！', 'Deal!')
      else if (e.k === 'win') say(`恭喜${who}，赢得了开拓岛！`, `${who} wins Spirit Isle!`, { priority: 2 })
    }
  }, [u.events, u.phase, u.turnNo, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useCalls(u, name)
  const over = u.phase === 'over'
  const stepName = { setup: t('开局布置', 'Setup'), roll: t('掷骰子', 'Rolling'), discard: t('超过 7 张的请弃牌', 'Discard over 7'), fox: t('移动灵狐', 'Moving the fox'), main: t('建造与交易', 'Build & trade'), over: t('结束', 'Game over') }
  return (
    <>
      {/* stays above the voice subtitle */}
      <div className="absolute" style={{ left: 20, top: 56, width: 900, height: 608 }}><Board u={u} view="-458 -442 916 866" style={{ height: 608 }} /></div>

      {!over && <div className="tvpanel absolute px-3 py-2 flex items-center gap-2" style={{ left: 18, top: 68, maxWidth: 250 }}>
        <Avatar a={by[u.turn]?.avatar} size={48} />
        <div className="min-w-0 leading-tight"><div className="font-black text-lg truncate">{name(u.turn)}</div><div className="text-sm font-bold">{stepName[u.phase]} · ⏱ {secs(u.deadline)}</div></div>
      </div>}

      {u.dice && <div className="absolute flex flex-col items-center" style={{ left: 24, top: 590 }}>
        <div key={u.turnNo} className="dice-roll flex gap-2"><Die n={u.dice[0]} /><Die n={u.dice[1]} /></div>
        <div className="cute text-3xl">{u.dice[0] + u.dice[1]}</div>
      </div>}

      {u.offer && <div className="tvpanel absolute px-3 py-2 text-base pop" style={{ left: 690, top: 596, width: 228 }}>
        <div className="font-black">🤝 {name(u.offer.by)}</div>
        <div>{t('给', 'Gives')} <BagText b={u.offer.give} t={t} /></div>
        <div>{t('要', 'Wants')} <BagText b={u.offer.want} t={t} /></div>
      </div>}

      {over && <div className="tvpanel absolute px-8 py-5 text-center pop" style={{ left: 270, top: 230, width: 400 }}>
        <div className="cute text-4xl" style={{ color: '#a8540a' }}>🏆 {name(u.winner)}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="flex items-center gap-2 text-xl font-black"><Avatar a={by[p]?.avatar} size={36} /><span className="flex-1 text-left truncate">{by[p]?.name}</span><span>{u.merits?.[p] ? `📜+${u.merits[p]} ` : ''}{u.scores[p]}{t('分', ' pt')}</span></div>)}
      </div>}

      <TVPanel>
        <div className="cute text-2xl">🏝️ {t('妖灵开拓岛', 'Spirit Isle')}</div>
        <div className="text-base mb-2">{t(`先到 ${u.target} 分获胜`, `First to ${u.target} points`)}</div>
        {u.order.map((p, i) => (
          <div key={p} className="mb-1 rounded-2xl px-2 py-0.5" style={{ background: u.turn === p && !over ? '#ffe9a8' : 'transparent', borderLeft: `8px solid ${PCOL[i]}` }}>
            <div className="flex items-center gap-2 text-xl"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate">{by[p]?.name}</b><b>{u.scores[p]}</b></div>
            <div className="text-lg font-black flex gap-3 flex-wrap">
              <span>🎴{u.counts[p]}</span><span><Ic n="is-scroll" />{u.scrollCounts[p]}</span><span><Ic n="is-shield" />{u.guards[p]}{u.largest === p ? t(' 最强护卫+2', ' guard+2') : ''}</span><span><Ic n="is-banner" />{u.roadLen[p]}{u.longest === p ? t(' 最长路+2', ' road+2') : ''}</span>
              {u.phase === 'discard' && u.need[p] && <span style={{ color: '#c8473a' }}>{t(`弃${u.need[p]}张`, `discard ${u.need[p]}`)}</span>}
              {u.offer?.replies[p] && <span>{t('✗拒绝', '✗ no')}</span>}
              {u.phase === 'main' && u.gain?.[p] && <span style={{ color: '#2b8a5a' }}>+{RES.flatMap((r) => Array.from({ length: Math.min(6, u.gain[p][r] || 0) }, (_, i) => <Ic key={r + i} r={r} />))}</span>}
            </div>
          </div>
        ))}
        <div className="text-lg font-black mt-2 leading-8">
          {Object.keys(BUILD).map((k) => <div key={k} className="flex justify-between"><span><Ic n={BUILD_PIC[k]} /> {t(BUILD[k][0], BUILD[k][1])}</span><span>{costText(COST[k])}</span></div>)}
        </div>
      </TVPanel>
    </>
  )
}
