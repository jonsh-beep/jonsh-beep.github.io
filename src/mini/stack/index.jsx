import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, R } from '../ui'
import { say } from '../../utils/voiceModerator'
import { sfx, haptic } from '../../utils/soundEngine'
import * as E from './engine'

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

const HUES = ['#f4a261', '#e76f51', '#8ab17d', '#5b8db8', '#e9c46a', '#b27cf0']
// one tower drawn in a box `w` wide; only the top `show` floors fit
function Tower({ tw, w, floorH, show, moving }) {
  const from = Math.max(0, tw.floors.length - show)
  return (
    <div className="relative" style={{ width: w, height: floorH * (show + 2) }}>
      {tw.floors.slice(from).map((f, i) => { const n = from + i; return (
        <div key={n} className="absolute" style={{ left: `${f.x}%`, width: `${f.w}%`, bottom: i * floorH, height: floorH, background: n === 0 ? '#6b4a1f' : HUES[n % HUES.length], border: '2px solid #24292e', boxSizing: 'border-box', overflow: 'hidden' }}>
          {n > 0 && floorH >= 14 && <div className="h-full flex justify-evenly items-center">{Array.from({ length: Math.max(1, Math.floor(f.w / 9)) }).map((_, k) => <span key={k} style={{ width: floorH * 0.35, height: floorH * 0.55, background: '#fff6c9', border: '1px solid #24292e' }} />)}</div>}
        </div>
      ) })}
      {moving && <div ref={moving} className="absolute" style={{ bottom: (tw.floors.length - from) * floorH + 6, height: floorH, width: `${tw.floors.at(-1).w}%`, left: 0, background: HUES[tw.floors.length % HUES.length], border: '2px solid #24292e', boxSizing: 'border-box' }} />}
    </div>
  )
}

function Play({ u, me, send, t }) {
  const tw = u.towers[me.pid]
  const n = tw.floors.length, w = tw.floors.at(-1).w
  const block = useRef(null), born = useRef(performance.now()), sent = useRef(0)
  const over = tw.down || E.height(tw) >= E.ROOF
  useEffect(() => {
    born.current = performance.now() - Math.random() * 900
    let raf
    const loop = () => { raf = requestAnimationFrame(loop); if (block.current) block.current.style.left = `${E.swing(performance.now() - born.current, w, n)}%` }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [n, w, u.round])
  const tap = () => {
    if (over || sent.current === `${u.round}-${n}`) return
    sent.current = `${u.round}-${n}`
    send({ a: 'drop', x: E.swing(performance.now() - born.current, w, n), floor: n })
    sfx.pop(); haptic(25)
  }
  return (
    <button onPointerDown={tap} className="flex-1 min-h-0 flex flex-col items-center justify-end rounded-3xl bg-white/10 overflow-hidden touch-none select-none">
      <div className="cute text-3xl py-1">{tw.down ? `💥 ${t('倒了！', 'It fell!')}` : E.height(tw) >= E.ROOF ? `🏆 ${t('封顶！', 'Topped out!')}` : t('点屏幕放下', 'Tap to drop')}</div>
      <div className="w-full px-1"><Tower tw={tw} w="100%" floorH={24} show={13} moving={over ? null : block} /></div>
    </button>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const tw = u.towers[me.pid]
  return (
    <div className="flex-1 min-h-0 flex flex-col p-3 gap-2">
      <div className="flex justify-between font-black"><span>{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}</span><span>🏠 {E.height(tw)} {t('层', 'floors')}</span><span className="text-amber-300">{u.phase === 'play' ? `⏱ ${secs(u.deadline)}s` : ''}</span></div>
      {u.phase === 'play' ? <Play u={u} me={me} send={send} t={t} /> : <div className="rounded-2xl bg-white/10 p-3 flex flex-col gap-1">
        <div className="cute text-2xl text-center">{u.phase === 'over' ? t('最终排名', 'Final standings') : t('本回合结果', 'Round result')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="flex items-center gap-2"><Avatar a={by[p]?.avatar} size={30} /><b className="flex-1 truncate">{by[p]?.name}</b><span>🏠{E.height(u.towers[p])}</span><b className="w-12 text-right">{u.scores[p]}</b></div>)}
        {u.phase === 'reveal' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2">{t('下一回合', 'Next round')}</button>}
      </div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      if (e.k === 'down') say(`${name(e.pid)}的房子倒了！`, `${name(e.pid)}'s house fell!`)
      else say(`${name(e.pid)}盖到${e.h}层！`, `${name(e.pid)} reached floor ${e.h}!`)
    }
  }, [u.events, name])
  const colW = Math.min(230, Math.floor(1220 / n)), tallest = Math.max(1, ...u.order.map((p) => E.height(u.towers[p])))
  const show = Math.max(12, Math.min(24, tallest + 2)), floorH = Math.floor(440 / (show + 1))
  return (
    <>
      <div className="absolute text-center cute text-3xl" style={{ left: 0, right: 0, top: 68 }}>{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)} {u.phase === 'play' ? `⏱ ${secs(u.deadline)}` : u.phase === 'over' ? t('· 游戏结束', '· Game over') : t('· 本回合结束', '· Round over')}</div>
      <div className="absolute flex justify-center items-end" style={{ left: 30, right: 30, top: 115, bottom: 16 }}>
        {u.order.map((p) => {
          const tw = u.towers[p], h = E.height(tw), lead = h === tallest && h > 0
          return (
            <div key={p} className="flex flex-col items-center justify-end h-full" style={{ width: colW }}>
              <div className="cute text-4xl">{lead && '👑'}{h}{tw.down && ' 💥'}</div>
              <div className="flex-1 flex items-end" style={{ borderBottom: '6px solid #24292e' }}><Tower tw={tw} w={colW - 16} floorH={floorH} show={show} /></div>
              <div className="tvpanel flex items-center gap-1 px-2 py-1 mt-2 max-w-full"><Avatar a={by[p]?.avatar} size={34} /><b className="truncate text-lg">{by[p]?.name}</b><b>⭐{u.scores[p]}</b></div>
            </div>
          )
        })}
      </div>
    </>
  )
}
