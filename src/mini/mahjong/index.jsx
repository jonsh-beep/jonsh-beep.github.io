import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { Sprite, GameIcon } from '../../components/art/Art'
import * as E from './engine'
import { say } from '../../utils/voiceModerator'
import Tile, { Meld } from './Tile'
import { zhName, enName, WINDS, WINDS_EN } from './tiles'
import { routes, waitInfo, bestDiscard, availFrom } from './hints'
import { HK_POINTS } from './scoring'
import { fanEn } from './fanNames'

export const id = 'mahjong', icon = '🀄', zh = '麻将', en = 'Mahjong', min = 4, max = 4
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const STYLE = { hk: ['港式麻将', 'Hong Kong'], mcr: ['国标麻将', 'International (Chinese Official)'] }
const unit = (style) => (style === 'hk' ? ['番', 'faan'] : ['分', 'pts'])

export function Settings({ settings, set }) {
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  const style = settings.style || 'hk'
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">打法 / Style</div>
      <div className="flex gap-2"><Btn on={style === 'hk'} onClick={() => set({ style: 'hk' })}>港式 Hong Kong</Btn><Btn on={style === 'mcr'} onClick={() => set({ style: 'mcr' })}>国标 International</Btn></div>
      <div className="font-bold">局数 / Hands</div>
      <div className="flex gap-2">{[4, 8, 16].map((n) => <Btn key={n} on={(settings.hands || 4) === n} onClick={() => set({ hands: n })}>{n}</Btn>)}</div>
      {style === 'hk' ? <>
        <div className="font-bold">起胡番数 / Minimum faan</div>
        <div className="flex gap-2">{[0, 1, 3].map((n) => <Btn key={n} on={(settings.minFaan ?? 1) === n} onClick={() => set({ minFaan: n })}>{n}</Btn>)}</div>
      </> : <div className="text-sm opacity-80">国标 8 分起胡 / 8 points needed to win</div>}
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-2xl gap-4' : 'text-base gap-3'}`}>
      <R k="目标 Goal">凑成 4 组（顺子 3 连张或刻子 3 同张）+ 1 对将，就能胡牌（十三幺、七对等特殊牌型也能胡）。 / Make 4 sets (a run or three of a kind) plus 1 pair to win (a few special hands such as seven pairs also win).</R>
      <R k="回合 Turn">摸一张、打一张。别人打出的牌可以碰、杠、胡；只有下家可以吃。 / Draw one, throw one. Claim a discard to pung, kong or win; only the next player may chow.</R>
      <R k="港式 Hong Kong">按番算分，房主定起胡番数；不设七对。 / Scored in faan; the host sets the minimum. No seven pairs.</R>
      <R k="国标 International">至少 8 分才能胡（花牌不算起胡分）。 / At least 8 points to win; flowers don't count towards it.</R>
      <R k="提示 Hints">手机会显示你离哪些牌型最近、还差哪几张。 / Your phone shows which winning hands you're closest to and the tiles you need.</R>
    </div>
  )
}

const Fans = ({ r, style, t }) => <span>{r.fans.map(([n, v]) => <span key={n} className="mr-3 whitespace-nowrap">{t(n, fanEn(n))} <b>{v}{t(...unit(style))}</b></span>)}</span>

function Hints({ u, m, me, t }) {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem('ph_mj_hint') !== '0' } catch { return true } })
  const toggle = () => { setOpen(!open); try { localStorage.setItem('ph_mj_hint', open ? '0' : '1') } catch {} }
  const full = m.hand.length % 3 === 2
  const key = [m.hand.join(), m.melds.map((x) => x.type + x.x).join(), u.handNo, Object.values(u.players).map((p) => p.discards.length + p.open.length).join()].join('|')
  const info = useMemo(() => {
    if (!open || u.phase === 'handover' || u.phase === 'over') return null
    const avail = availFrom(m.hand, m.melds, Object.fromEntries(Object.entries(u.players).filter(([p]) => p !== me.pid)))
    u.players[me.pid].discards.forEach((x) => { if (x < 34 && avail[x] > 0) avail[x]-- })
    const base = { melds: m.melds, avail, style: u.style, seatWind: m.seatWind, roundWind: u.roundWind, flowers: m.flowers, minFaan: u.minFaan }
    const discard = full ? bestDiscard({ ...base, hand: m.hand }) : null
    const waits = full ? (discard.waits || []) : waitInfo({ ...base, hand: m.hand })
    return { discard, waits, list: routes({ ...base, hand: m.hand }).filter((r) => r.need <= 7).slice(0, 4) }
  }, [key, open, u.phase]) // eslint-disable-line
  const min = u.style === 'hk' ? u.minFaan : 8
  return (
    <div className="rounded-2xl bg-white/10 p-2">
      <button onClick={toggle} className="w-full flex justify-between font-black"><span>💡 {t('听牌提示', 'Suggestions')}</span><span className="opacity-70">{open ? t('收起 ▲', 'hide ▲') : t('显示 ▼', 'show ▼')}</span></button>
      {info && <div className="flex flex-col gap-2 mt-1 text-sm">
        {info.discard && <div className="flex items-center gap-2"><span>{t('建议打出', 'Best to throw')}</span><Tile t={info.discard.t} w={30} /><span className="opacity-80">{info.discard.shanten === 0 ? t('打完就听牌！', 'then you are ready!') : t(`打完还差 ${info.discard.shanten + 1} 张`, `then ${info.discard.shanten + 1} away`)}</span></div>}
        {info.waits.length > 0 && <div className="rounded-xl bg-amber-400/20 p-2">
          <div className="font-black">🔔 {t('听牌！胡这些：', 'Ready! You win on:')}</div>
          <div className="flex flex-wrap gap-2 mt-1">{info.waits.map((w) => <div key={w.t} className="text-center"><Tile t={w.t} w={32} dim={!w.left || !w.okSelf} /><div className="text-xs">{t(`剩${w.left}`, `${w.left} left`)}</div><div className="text-xs font-black">{w.ok ? `${w.value}${t(...unit(u.style))}` : w.okSelf ? t('仅自摸', 'self-draw only') : t('番不够', 'too small')}</div></div>)}</div>
        </div>}
        {info.list.map((r, i) => <div key={r.key} className="rounded-xl bg-white/10 p-2">
          <div className="flex justify-between gap-2"><b>{i + 1}. {t(r.zh, r.en)}</b><span className="whitespace-nowrap font-black">{r.need === 0 ? t('已成！', 'done!') : t(`差 ${r.need} 张`, `${r.need} tiles away`)}</span></div>
          <div className="text-xs opacity-80">{t('约', 'about')} {r.value}{t(...unit(u.style))}{!r.ok && ` · ${t(`不够起胡（${min}）`, `below the minimum (${min})`)}`}</div>
          {r.missing.length > 0 && <div className="flex flex-wrap items-center gap-0.5 mt-1"><span className="text-xs mr-1">{t('需要', 'need')}</span>{r.missing.slice(0, 9).map((x, k) => <Tile key={k} t={x} w={22} />)}{r.missing.length > 9 && '…'}</div>}
        </div>)}
      </div>}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const turnKey = m ? `${u.handNo}-${m.hand.join()}` : ''
  const [k0, setK0] = useState(turnKey)
  if (k0 !== turnKey) { setK0(turnKey); setSel(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const rest = m.drawn != null ? (() => { const a = m.hand.slice(); a.splice(a.indexOf(m.drawn), 1); return a })() : m.hand
  const cards = m.drawn != null ? [...rest, m.drawn] : rest
  const r = u.result
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{t(`${WINDS[u.roundWind]}风圈 · 我是${WINDS[m.seatWind]}家`, `${WINDS_EN[u.roundWind]} round · you are ${WINDS_EN[m.seatWind]}`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>🪙 {u.scores[me.pid]}</span>
      </div>
      <div className="flex justify-between text-xs opacity-80"><span>{t(...STYLE[u.style])}</span><span>{t(`第 ${u.handNo}/${u.length} 局 · 剩 ${u.wallLeft} 张`, `Hand ${u.handNo}/${u.length} · ${u.wallLeft} left`)}</span></div>

      {u.phase === 'play' && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你出牌！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {u.phase === 'claim' && !m.claim && <div className="text-center opacity-80">{t('等待碰 / 吃 / 胡…', 'Waiting for claims…')}</div>}

      {m.claim && <div className="rounded-2xl bg-rose-500/20 border-2 border-rose-400 p-3 flex flex-col gap-2 pop">
        <div className="flex items-center justify-center gap-2 font-black"><Who p={by[m.claim.from]} /> {t('打出', 'threw')} <Tile t={m.claim.t} w={38} /></div>
        {m.claim.hu && <button onClick={() => send({ a: 'claim', do: 'hu' })} className="btn bg-rose-500 !py-3">🀄 {t('胡！', 'Win!')}</button>}
        <div className="grid grid-cols-2 gap-2">
          {m.claim.kong && <button onClick={() => send({ a: 'claim', do: 'kong' })} className="btn bg-violet-500 !py-2">{t('杠', 'Kong')}</button>}
          {m.claim.pung && <button onClick={() => send({ a: 'claim', do: 'pung' })} className="btn bg-sky-500 !py-2">{t('碰', 'Pung')}</button>}
          {(m.claim.chow || []).map((x) => <button key={x} onClick={() => send({ a: 'claim', do: 'chow', x })} className="btn bg-emerald-500 !py-2 flex items-center justify-center gap-1">{t('吃', 'Chow')} {[x, x + 1, x + 2].map((y) => <Tile key={y} t={y} w={22} />)}</button>)}
          <button onClick={() => send({ a: 'claim', do: 'pass' })} className="btn bg-white/20 !py-2">{t('过', 'Pass')}</button>
        </div>
      </div>}

      {(u.phase === 'handover' || u.phase === 'over') && r && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
        {r.type === 'draw' ? <div className="cute text-2xl">{t('流局', 'Drawn hand')}</div> : <>
          <div className="cute text-2xl"><Who p={by[r.winner]} /> {r.selfDraw ? t('自摸！', 'self-drew!') : t('胡了！', 'wins!')}</div>
          <div className="text-sm mt-1"><Fans r={r} style={u.style} t={t} /></div>
          <div className="font-black mt-1">{t('你', 'You')} {r.delta[me.pid] > 0 ? '+' : ''}{r.delta[me.pid]}</div>
        </>}
        {u.phase === 'handover' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2 w-full">{t('下一局', 'Next hand')}</button>}
      </div>}

      {(m.melds.length > 0 || m.flowers.length > 0) && <div className="flex flex-wrap items-center gap-1">{m.melds.map((x, i) => <Meld key={i} m={x} w={28} />)}{m.flowers.map((f) => <Tile key={f} t={f} w={24} />)}</div>}
      <div className="flex flex-wrap justify-center gap-1">
        {cards.map((x, i) => <button key={i + '-' + x} onClick={() => setSel(i)} style={{ transform: sel === i ? 'translateY(-8px)' : 'none', marginLeft: m.drawn != null && i === cards.length - 1 ? 10 : 0 }}><Tile t={x} w={44} hi={sel === i} /></button>)}
      </div>

      {m.mine && <div className="flex gap-2">
        <button disabled={sel == null} onClick={() => send({ a: 'discard', t: cards[sel] })} className="btn bg-sky-500 flex-1 !py-3">{sel == null ? t('点一张牌', 'Tap a tile') : `${t('打出', 'Throw')} ${t(zhName(cards[sel]), enName(cards[sel]))}`}</button>
        {m.hu && <button disabled={!m.hu.ok} onClick={() => send({ a: 'hu' })} className="btn bg-rose-500 !py-3">🀄 {m.hu.ok ? t('自摸胡！', 'Win!') : t('番不够', 'Too small')}</button>}
      </div>}
      {m.mine && m.kongs.map((k) => <button key={k} onClick={() => send({ a: 'kong', t: k })} className="btn bg-violet-500 !py-2 flex items-center justify-center gap-2">{t('杠', 'Kong')} <Tile t={k} w={24} /></button>)}

      <Hints u={u} m={m} me={me} t={t} />
    </div>
  )
}

// ---- TV ----
const SPOT = [ // seat 0 bottom, then anticlockwise like a real table
  { left: 245, top: 502, width: 540 }, { left: 655, top: 215, width: 265 }, { left: 245, top: 72, width: 540 }, { left: 105, top: 215, width: 265 },
]

function Seat({ u, pid, p, spot, side, t }) {
  const d = u.players[pid], turn = u.turn === pid
  return (
    <div className="absolute flex flex-col gap-1 items-center" style={spot}>
      <div className="tvpanel flex items-center gap-2 px-3 py-1" style={{ boxShadow: turn ? '0 0 0 5px #ffd23f, 0 0 24px #ffd23f' : undefined }}>
        <Avatar a={p?.avatar} size={36} /><b className="text-lg">{p?.name}</b>
        <b className="text-lg">{t(WINDS[d.wind], WINDS_EN[d.wind])}</b>{u.dealer === pid && <span className="relative inline-flex items-center justify-center"><Sprite name="mj-dealer" size={34} /><b className="absolute text-base">{t('庄', 'D')}</b></span>}
        <b className="text-lg">🪙{u.scores[pid]}</b>
      </div>
      <div className="flex items-center justify-center flex-wrap">
        {Array.from({ length: d.count }).map((_, i) => <Tile key={i} back w={side ? 15 : 22} />)}
        <span className="ml-2 inline-flex flex-wrap justify-center">{d.melds.map((m, i) => <Meld key={i} m={m} w={side ? 22 : 30} />)}{d.flowers.map((f) => <Tile key={f} t={f} w={side ? 20 : 26} />)}</span>
      </div>
      <div className="flex flex-wrap justify-center content-start gap-0.5" style={{ maxWidth: side ? 260 : 540 }}>
        {d.discards.map((x, i) => <Tile key={i} t={x} w={side ? 27 : 30} hi={u.last?.pid === pid && i === d.discards.length - 1} />)}
      </div>
    </div>
  )
}

// call out claims and wins like a real table
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'pung') say(`${who}，碰！`, `${who}: pung!`)
      else if (e.k === 'chow') say(`${who}，吃！`, `${who}: chow!`)
      else if (e.k === 'kong') say(`${who}，杠！`, `${who}: kong!`)
      else if (e.k === 'hu') say(`${who}，胡了！`, `${who} wins!`, { priority: 2 })
      else if (e.k === 'zimo') say(`${who}，自摸！`, `${who} wins by self-draw!`, { priority: 2 })
      else if (e.k === 'draw') say('流局', 'Drawn hand')
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), r = u.result
  useCalls(u, name)
  return (
    <>
      <Sprite name="mj-compass" size={300} className="absolute" style={{ left: 365, top: 232, opacity: .18 }} />
      <Sprite name="mj-tea" size={96} className="absolute" style={{ left: 150, top: 548 }} />
      <Sprite name="mj-dice" size={86} className="absolute" style={{ left: 150, top: 96 }} />
      <Sprite name="mj-wall" size={100} className="absolute" style={{ left: 800, top: 92 }} />
      {u.order.map((pid, i) => <Seat key={pid} u={u} pid={pid} p={by[pid]} spot={SPOT[i]} side={i % 2 === 1} t={t} />)}

      <div className="absolute flex flex-col items-center justify-center text-center" style={{ left: 372, top: 262, width: 280, height: 232 }}>
        <div className="cute text-3xl">{t(`${WINDS[u.roundWind]}风圈`, `${WINDS_EN[u.roundWind]} round`)}</div>
        <div className="text-xl">{t(`第 ${u.handNo}/${u.length} 局 · 余 ${u.wallLeft} 张`, `Hand ${u.handNo}/${u.length} · ${u.wallLeft} left`)}</div>
        {u.last && u.phase !== 'handover' && u.phase !== 'over' && <div className="pop mt-2" key={u.events.at(-1)?.seq}><Tile t={u.last.t} w={70} hi /><div className="text-xl font-black">{name(u.last.pid)} {t('打出', 'threw')} {t(zhName(u.last.t), enName(u.last.t))}</div></div>}
        {u.turn && u.phase === 'play' && <div className="cute text-2xl text-amber-300 mt-1">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>}
        {u.phase === 'claim' && <div className="cute text-2xl text-amber-300 mt-1">{t('碰？吃？胡？', 'Pung? Chow? Win?')} ⏱ {secs(u.deadline)}</div>}
      </div>

      {(u.phase === 'handover' || u.phase === 'over') && r && r.type !== 'draw' && <Sprite name="mj-win" size={560} className="absolute pop" style={{ left: 190, top: 20, zIndex: 19 }} />}
      {(u.phase === 'handover' || u.phase === 'over') && r && <div className="absolute tvpanel pop p-5 text-center" style={{ left: 150, top: 190, width: 740, zIndex: 20 }}>
        {u.phase === 'over' && <div className="cute text-4xl mb-1" style={{ color: '#a8540a' }}>🏆 {t('总冠军', 'Champion')}：{name([...u.order].sort((a, b) => u.scores[b] - u.scores[a])[0])}</div>}
        {r.type === 'draw' ? <div className="cute text-5xl py-4">{t('流局', 'Drawn hand')}</div> : <>
          <div className="cute text-4xl"><Avatar a={by[r.winner]?.avatar} size={64} /> {name(r.winner)} {r.selfDraw ? t('自摸！', 'self-draw!') : t(`胡！(${name(r.from)} 放炮)`, `wins off ${name(r.from)}`)}</div>
          <div className="flex justify-center items-end flex-wrap my-3 gap-0.5">{r.melds.map((m, i) => <Meld key={i} m={m.type === 'kong' ? { ...m } : m} w={34} />)}{r.hand.map((x, i) => <Tile key={i} t={x} w={34} />)}<span className="ml-3"><Tile t={r.tile} w={42} hi /></span></div>
          <div className="text-2xl"><Fans r={r} style={u.style} t={t} /></div>
          <div className="cute text-3xl mt-1" style={{ color: '#c4303c' }}>{r.total}{t(...unit(u.style))}{u.style === 'hk' && ` = ${HK_POINTS[Math.min(10, r.total)]}${t(' 点', ' pts')}`}</div>
          <div className="text-xl mt-1">{u.order.map((p) => <span key={p} className="mr-4">{name(p)} <b>{r.delta[p] > 0 ? '+' : ''}{r.delta[p]}</b></span>)}</div>
        </>}
      </div>}

      <TVPanel>
        <div className="cute text-2xl"><GameIcon id="mahjong" icon="🀄" /> {t(...STYLE[u.style])}</div>
        <div className="text-lg mb-2">{u.style === 'hk' ? t(`${u.minFaan} 番起胡`, `${u.minFaan} faan to win`) : t('8 分起胡', '8 points to win')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="flex items-center gap-2 text-xl mb-1"><Avatar a={by[p]?.avatar} size={36} /><b className="flex-1 truncate">{by[p]?.name}</b><b>{u.scores[p]}</b></div>)}
        <div className="text-base mt-2">📱 {t('手机上看听牌提示和牌型建议', 'Phones show waits and suggested hands')}</div>
      </TVPanel>
    </>
  )
}
