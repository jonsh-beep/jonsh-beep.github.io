import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, R } from '../ui'
import { say } from '../../utils/voiceModerator'
import { sfx, haptic } from '../../utils/soundEngine'
import * as E from './engine'
import * as A from './art'

export const id = 'stack', icon = '🏠', zh = '叠房子', en = 'House Stack', min = 2, max = 12
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">回合 / Rounds</div>
      <div className="flex gap-2">{[1, 3, 5].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${s.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-2xl gap-4' : 'text-base gap-3'}`}>
      <R k="目标 Goal">把房子叠得最高！电视显示所有人的房子高度。 / Build the tallest house; the TV shows everyone's height.</R>
      <R k="操作 Play">楼层在手机上左右移动，点一下放下。超出的部分会被切掉。 / A floor swings on your phone; tap to drop it. Whatever hangs over is cut off.</R>
      <R k="完美 Perfect">对得很准就不缩小，连续 3 次还会变宽。完全没对上就倒塌。 / Line it up to keep the width; three in a row widens it. Miss completely and it falls.</R>
      <R k="得分 Score">层数就是分数，最高的额外 +5。 / One point a floor, +5 for the tallest.</R>
    </div>
  )
}

const GROUND = 612, RAIL = 114, HOOK_H = 64, SKYLINE = 128
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const WOOD = 'linear-gradient(#b98652, #7a4f26)'

// phone and TV clocks differ, so a phone swings its floor by the TV's clock (estimated from each update)
function useHostClock(t) {
  const samples = useRef([])
  if (t && samples.current.at(-1)?.t !== t) samples.current = [...samples.current.slice(-7), { t, off: t - Date.now() }]
  return () => Date.now() + Math.max(...samples.current.map((s) => s.off), samples.current.length ? -Infinity : 0)
}

// how much of the house fits: shrink it a little on short screens, then keep the newest floors
export function layout(boxW, boxH, n) {
  const scale = Math.min(1, Math.max(0.68, boxH / (boxW * (E.BASE_W / 100) * A.FLOOR_RATIO * 7)))
  const width = boxW * scale, full = width * E.BASE_W / 100, fh = full * A.FLOOR_RATIO, ped = full * 1.25 * 207 / 424
  const room = boxH - fh - 16 // leave space for the swinging floor
  const short = n - 1 <= Math.max(1, Math.floor((room - ped) / fh))
  const start = short ? 1 : n - Math.max(1, Math.floor(room / fh))
  return { width, full, fh, ped, start, base: start === 1 ? ped : 0 }
}

function Play({ u, me, send, t, pid }) {
  const tw = u.towers[pid]
  const n = tw.floors.length, top = tw.floors.at(-1), w = top.w
  const over = tw.down || E.height(tw) >= E.ROOF
  const now = useHostClock(u.t), box = useRef(null), block = useRef(null), sent = useRef(0), x = useRef(0)
  const [view, setView] = useState({ w: 343, h: 480 }), [falling, setFalling] = useState(false), [fx, setFx] = useState(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setView({ w: el.clientWidth || 343, h: el.clientHeight || 480 })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { width, full, fh, ped, start, base } = layout(view.w, view.h, n)
  const px = (v) => (v / 100) * width
  useEffect(() => { setFalling(false) }, [n, u.round])
  useEffect(() => {
    let raf
    const loop = () => {
      raf = requestAnimationFrame(loop)
      if (sent.current === `${u.round}-${n}`) return // frozen where it was released
      x.current = E.swing(now() - tw.since, w, n)
      if (block.current) block.current.style.transform = `translateX(${px(x.current)}px)`
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [n, w, u.round, tw.since, width]) // eslint-disable-line

  // what happened to my last drop
  const mine = [...u.events].reverse().find((e) => e.pid === pid), seen = useRef(mine?.seq || 0)
  useEffect(() => {
    if (!mine || mine.seq <= seen.current) return
    seen.current = mine.seq
    const kind = mine.k === 'down' ? 'down' : mine.perfect ? 'perfect' : 'trim'
    setFx({ kind, seq: mine.seq, streak: mine.streak })
    if (kind === 'perfect') sfx.chime(4); else if (kind === 'down') sfx.bad(); else sfx.flip()
    haptic(kind === 'perfect' ? 15 : [40, 40, 40])
  }, [mine?.seq]) // eslint-disable-line

  const tap = () => {
    if (over || u.phase !== 'play' || sent.current === `${u.round}-${n}`) return
    sent.current = `${u.round}-${n}`
    send({ a: 'drop', x: x.current, floor: n })
    setFalling(true); sfx.pop(); haptic(15)
    const key = sent.current
    setTimeout(() => { if (sent.current === key) { sent.current = 0; setFalling(false) } }, 1200) // lost on the way: let them try again
  }
  return (
    <>
      <div ref={box} className="no-outline relative flex-1 min-h-0 overflow-hidden rounded-2xl" style={{ border: '3px solid #24292e', background: `url(${A.BG}) center / cover` }}>
        {/* the newest floors, as many as fit, standing on the pedestal while the house is still short */}
        <div className="absolute top-0 bottom-0" style={{ left: (view.w - width) / 2, width }}>
          <div className="absolute top-0 bottom-0" style={{ left: px(top.x + top.w / 2), borderLeft: '2px dashed rgba(36,41,46,.45)' }} />
          {start === 1 && <A.Sprite name="pedestal" w={full * 1.25} style={{ position: 'absolute', left: px(50) - full * 0.625, bottom: 0 }} />}
          {tw.floors.slice(start).map((f, i) => <A.Slice key={start + i} art={A.floorArt(start + i, f.gold)} left={px(f.x)} width={px(f.w)} mid={px(f.mid)} full={full} height={fh + 1} style={{ bottom: base + i * fh }} />)}
          {!over && <div ref={block} className="absolute left-0" style={{ bottom: falling ? base + (n - start) * fh : undefined, top: falling ? undefined : 8, transition: 'bottom .18s ease-in' }}>
            <div className="relative" style={{ width: px(w), height: fh }}><A.Slice art={A.floorArt(n)} left={0} width={px(w)} mid={px(w) / 2} full={full} height={fh} style={{ top: 0 }} /></div>
          </div>}
        </div>
        {start > 1 && <div className="absolute left-2 bottom-2 rounded-full px-2 text-xs font-black" style={{ background: 'rgba(250,246,236,.92)', color: '#3a2411' }}>▼ {t(`下面还有 ${start - 1} 层`, `${start - 1} more below`)}</div>}
        {fx?.kind === 'perfect' && <div key={fx.seq} className="stack-float cute absolute left-0 right-0 text-center text-3xl" style={{ top: '30%', color: '#b7791f' }}>{t('完美！', 'Perfect!')}{fx.streak >= 2 && ` x${fx.streak}`}</div>}
      </div>
      <div key={fx?.kind === 'perfect' ? 'calm' : fx?.seq || 0} onPointerDown={tap} className={`no-outline relative shrink-0 flex flex-col items-center justify-center rounded-3xl select-none ${fx && fx.kind !== 'perfect' ? 'shake' : ''}`} style={{ touchAction: 'none', height: 92, background: 'repeating-linear-gradient(90deg, rgba(120,80,40,.08) 0 2px, transparent 2px 26px), linear-gradient(#f6e6c4, #e6cc9c)', border: '3px solid #6b431f', color: '#3a2411' }}>
        {fx?.kind === 'perfect' && <div key={fx.seq} className="stack-flash absolute inset-0 rounded-3xl pointer-events-none" />}
        {over ? <div className="cute text-2xl text-center">{tw.down ? `💥 ${t('房子倒了！', 'Your house fell!')}` : `🏆 ${t('封顶了！', 'Topped out!')}`}<div className="text-sm opacity-70">{t('看看别人能盖多高', 'Watch how high the others get')}</div></div>
          : <div className="stack-btn cute text-2xl text-center" style={{ padding: '10px 36px' }}>{t('放下楼层', 'DROP')}</div>}
      </div>
    </>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), p = by[me.pid]
  const tw = u.towers[me.pid]
  const live = (id) => u.scores[id] + (u.phase === 'play' ? E.height(u.towers[id]) : 0)
  const rank = 1 + u.order.filter((id) => live(id) > live(me.pid)).length
  return (
    <div className="flex-1 min-h-0 flex flex-col p-3 gap-2" style={{ height: '100%' }}>
      <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-2 py-1">
        <Avatar a={p?.avatar} size={44} />
        <div className="flex-1 min-w-0"><div className="font-black truncate">{p?.name}</div><div className="text-xs">{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}{u.phase === 'play' && ` · ⏱ ${secs(u.deadline)}s`}</div></div>
        <b className="text-xl">{E.height(tw)}{t('层', 'F')}</b><b>🔥x{tw.streak}</b><b>{t(`第${rank}名`, `#${rank}`)}</b>
      </div>
      {u.phase === 'play' ? <Play key={u.round} u={u} me={me} send={send} t={t} pid={me.pid} /> : <div className="rounded-2xl bg-white/10 p-3 flex flex-col gap-1">
        <div className="cute text-2xl text-center">{u.phase === 'over' ? t('最终排名', 'Final standings') : t('本回合结果', 'Round result')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((id) => <div key={id} className="flex items-center gap-2"><Avatar a={by[id]?.avatar} size={30} /><b className="flex-1 truncate">{by[id]?.name}</b><span>🏠{E.height(u.towers[id])}</span><b className="w-12 text-right">{u.scores[id]}</b></div>)}
        {u.phase === 'reveal' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2">{t('下一回合', 'Next round')}</button>}
      </div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  const heights = u.order.map((p) => E.height(u.towers[p])), tallest = Math.max(0, ...heights)
  const building = u.order.filter((p) => !u.towers[p].down).map((p) => E.height(u.towers[p]))
  const spread = tallest - (building.length ? Math.min(...building) : tallest)
  const colW = Math.min(300, Math.floor(1170 / n))
  const base = colW * (E.BASE_W / 100)
  const done = u.phase !== 'play'
  // while building, never so small that houses turn into specks; at the end of a round, pull back to show every house whole
  const zoom = done ? clamp(420 / ((tallest + 1) * base * A.FLOOR_RATIO), 0.15, 1) : clamp(330 / ((spread + 2) * base * A.FLOOR_RATIO), 0.75, 1)
  const full = base * zoom, fh = full * A.FLOOR_RATIO, pedW = full * 1.3, pedH = pedW * 207 / 424, pedTop = GROUND - pedH
  const center = (i) => 660 + (i - (n - 1) / 2) * colW
  const X = (i, x) => center(i) + ((x - 50) / 100) * colW * zoom
  const hangTop = RAIL + HOOK_H - 8
  const climb = done ? 0 : Math.max(0, hangTop + fh + 18 - (pedTop - tallest * fh)) // how far the view has risen

  // the camera and the crane hooks move every frame without re-rendering
  const state = useRef({}), world = useRef(null), sky = useRef(null), ruler = useRef(null), cranes = useRef({}), cam = useRef(climb)
  state.current = { u, climb, colW, zoom, center }
  useEffect(() => {
    let raf, prev = performance.now()
    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      const s = state.current, dt = Math.min(0.05, (now - prev) / 1000); prev = now
      cam.current += (s.climb - cam.current) * (1 - Math.exp(-dt * 4))
      const c = cam.current
      if (world.current) world.current.style.transform = `translateY(${c}px)`
      if (ruler.current) ruler.current.style.transform = `translateY(${c}px)`
      if (sky.current) sky.current.style.transform = `translateY(${Math.min(c * 0.45, 420)}px)`
      s.u.order.forEach((p, i) => {
        const el = cranes.current[p], tw = s.u.towers[p]
        if (!el) return
        const w = tw.floors.at(-1).w, x = E.swing(Date.now() - tw.since, w, tw.floors.length)
        el.style.transform = `translateX(${s.center(i) + ((x + w / 2 - 50) / 100) * s.colW * s.zoom}px)`
      })
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // one-off effects: sliced-off pieces, "perfect" callouts and the announcer
  const last = useRef(u.events.at(-1)?.seq || 0)
  const [fx, setFx] = useState([])
  useEffect(() => {
    const fresh = u.events.filter((e) => e.seq > last.current)
    if (!fresh.length) return
    last.current = u.events.at(-1).seq
    fresh.forEach((e) => {
      if (e.k === 'down') { sfx.boom(); say(`${name(e.pid)}的房子倒了！`, `${name(e.pid)}'s house fell!`) }
      else if (e.gold) sfx.chime(5); else sfx.pop()
      if (e.k === 'drop' && e.h % 10 === 0) say(`${name(e.pid)}盖到${e.h}层！`, `${name(e.pid)} reached floor ${e.h}!`)
    })
    setFx((old) => [...old.slice(-20), ...fresh])
    const ids = new Set(fresh.map((e) => e.seq))
    setTimeout(() => setFx((old) => old.filter((e) => !ids.has(e.seq))), 1100)
  }, [u.events]) // eslint-disable-line
  const phase = useRef(u.phase)
  useEffect(() => { if (phase.current !== u.phase && u.phase !== 'play') sfx.fanfare(); phase.current = u.phase }, [u.phase])

  // during a round the crown follows the tallest house; at the end it goes to the best total score
  const leader = u.phase === 'over' ? u.order.reduce((a, p) => (u.scores[p] > u.scores[a] ? p : a), u.order[0]) : tallest > 0 ? u.order.find((p) => E.height(u.towers[p]) === tallest) : null
  const floorTop = (k) => pedTop - k * fh
  const marks = Array.from({ length: Math.floor((tallest + 8) / 5) }, (_, i) => (i + 1) * 5)
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#5b959f' }}>
      <div ref={sky} className="absolute inset-0">
        <div className="absolute left-0 right-0" style={{ top: -430, height: 432, background: 'linear-gradient(#2c4a6e, #5b959f)' }} />
        <img src={A.BG} alt="" draggable={false} className="absolute left-0 top-0" style={{ width: 1280, height: 720, maxWidth: 'none' }} />
      </div>
      <div ref={world} className={`absolute inset-0 ${done ? 'stack-settle' : ''}`}>
        {u.order.map((p, i) => {
          const tw = u.towers[p], h = E.height(tw), finished = tw.down || h >= E.ROOF || u.phase !== 'play', crown = tw.floors[h]
          const roofW = (crown.w / 100) * colW * zoom * 1.22
          return (
            <div key={p}>
              <A.Sprite name="pedestal" w={pedW} style={{ position: 'absolute', left: center(i) - pedW / 2, top: pedTop }} />
              {tw.floors.map((f, k) => k > 0 && floorTop(k) < 720 && (
                <A.Slice key={`${u.round}-${k}`} art={A.floorArt(k, f.gold)} left={X(i, f.x)} width={(f.w / 100) * colW * zoom} mid={X(i, f.mid)} full={full} height={fh + 1}
                  style={{ top: floorTop(k), '--from': `${hangTop - floorTop(k) - cam.current}px`, animation: 'stack-land .22s ease-in' }} />
              ))}
              {finished && h > 0 && <A.Sprite key={`roof-${u.round}`} name="roof" w={roofW} style={{ position: 'absolute', left: X(i, crown.x + crown.w / 2) - roofW / 2, top: floorTop(h) - roofW * 208 / 460 + 6, '--from': '-260px', animation: 'stack-land .5s cubic-bezier(.4,0,1,1) both' }} />}
              {fx.filter((e) => e.pid === p).map((e) => (
                <div key={e.seq}>
                  {e.cut && e.cut.w > 0.5 && <A.Slice art={A.floorArt(e.h + (e.k === 'down' ? 1 : 0))} left={X(i, e.cut.x)} width={(e.cut.w / 100) * colW * zoom} mid={X(i, e.cut.mid)} full={full} height={fh} style={{ top: floorTop(e.h + (e.k === 'down' ? 1 : 0)), animation: `stack-fall 1s cubic-bezier(.45,0,.9,.5) forwards`, '--spin': e.cut.x + e.cut.w / 2 > e.cut.mid ? '70deg' : '-70deg' }} />}
                  {e.perfect && <div className="stack-float cute absolute text-center whitespace-nowrap" style={{ left: center(i) - 90, width: 180, top: floorTop(e.h) - 34, fontSize: e.gold ? 34 : 24, color: '#ffe27a' }}>{e.gold && '✨'}{t('完美！', 'Perfect!')}{e.streak >= 2 && ` x${e.streak}`}{e.gold && '✨'}</div>}
                </div>
              ))}
            </div>
          )
        })}
      </div>
      <div className="absolute left-0 overflow-hidden pointer-events-none" style={{ top: SKYLINE, width: 90, height: GROUND - SKYLINE, maskImage: 'linear-gradient(transparent, #000 36px)' }}>
      <div ref={ruler} className="absolute" style={{ left: 14, top: -SKYLINE, width: 56 }}>
        <div className="absolute" style={{ left: 8, top: floorTop(tallest + 8), height: GROUND - floorTop(tallest + 8), width: 4, background: '#6b431f', borderRadius: 2 }} />
        {marks.map((k) => <div key={k} className="absolute flex items-center gap-1 font-black text-sm" style={{ left: 8, top: floorTop(k) - 10 }}><span style={{ width: 12, height: 4, background: '#6b431f' }} />{k}{t('层', 'F')}</div>)}
      </div>
      </div>
      {u.phase === 'play' && <>
        <div className="absolute" style={{ left: 40, right: 20, top: RAIL - 7, height: 12, background: WOOD, border: '2px solid #3a2411', borderRadius: 6 }} />
        {u.order.map((p) => {
          const tw = u.towers[p], k = tw.floors.length, w = (tw.floors.at(-1).w / 100) * colW * zoom
          if (tw.down || E.height(tw) >= E.ROOF) return null
          return (
            <div key={p} ref={(el) => { cranes.current[p] = el }} className="absolute left-0" style={{ top: RAIL - 4 }}>
              <A.Sprite name="hook" h={HOOK_H} style={{ position: 'absolute', left: -HOOK_H * 154 / 385 / 2, top: 0 }} />
              <A.Slice art={A.floorArt(k)} left={-w / 2} width={w} mid={0} full={full} height={fh} style={{ top: HOOK_H - 8 + 4 }} />
            </div>
          )
        })}
      </>}
      <div className="tvpanel absolute flex items-center gap-4 px-5 py-1 cute text-2xl whitespace-nowrap" style={{ left: '50%', top: 56, transform: 'translateX(-50%)' }}>
        <span>{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}</span>
        <span>{u.phase === 'play' ? `⏱ ${secs(u.deadline)}` : u.phase === 'over' ? t('游戏结束', 'Game over') : t('本回合结束', 'Round over')}</span>
        {leader && <span className="flex items-center gap-1">👑 <Avatar a={by[leader]?.avatar} size={30} />{by[leader]?.name}</span>}
      </div>
      {u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute flex flex-col items-center leading-tight" style={{ left: center(i) - Math.min(colW - 6, 190) / 2, width: Math.min(colW - 6, 190), top: GROUND + 10, padding: '2px 4px' }}>
          <div className={`flex items-center max-w-full ${n > 8 ? 'flex-col' : 'gap-1'}`}><Avatar a={by[p]?.avatar} size={n > 8 ? 28 : 36} /><b className={`truncate max-w-full ${n > 8 ? 'text-xs' : ''}`}>{by[p]?.name}</b></div>
          <div className={`flex items-center whitespace-nowrap font-black ${n > 8 ? 'gap-1 text-sm' : 'gap-2'}`}><span className={n > 8 ? 'text-base' : 'text-xl'}>{heights[i]}{t('层', 'F')}{u.towers[p].down && ' 💥'}</span><span>⭐{u.scores[p]}</span></div>
        </div>
      ))}
    </div>
  )
}
