import { useEffect, useRef, useState } from 'react'

// Strokes are {c: colour, w: width, p: [[x,y],...]} in a 1000 x 700 space.
export const W = 1000, H = 700
export const PALETTE = ['#2b1659', '#ff4d79', '#ff9f1c', '#ffd166', '#2ec4b6', '#3a86ff', '#8338ec', '#ffffff']

export function StrokeSvg({ strokes, progress = 1, className = '', bg = '#fffdf5', children }) {
  const total = strokes.reduce((s, k) => s + k.p.length, 0)
  let budget = Math.ceil(total * progress)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={{ background: bg, borderRadius: 24 }}>
      {strokes.map((k, i) => {
        if (budget <= 0) return null
        const pts = k.p.slice(0, budget)
        budget -= k.p.length
        if (pts.length === 1) return <circle key={i} cx={pts[0][0]} cy={pts[0][1]} r={k.w / 2} fill={k.c} />
        return <polyline key={i} points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={k.c} strokeWidth={k.w} strokeLinecap="round" strokeLinejoin="round" />
      })}
      {children}
    </svg>
  )
}

// plays a stroke list in over `ms` milliseconds (used for the TV playback)
export function useProgress(key, ms) {
  const [p, setP] = useState(0)
  useEffect(() => {
    let raf, t0
    setP(0)
    const f = (t) => { t0 = t0 ?? t; const x = Math.min(1, (t - t0) / ms); setP(x); if (x < 1) raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [key, ms])
  return p
}

export function DrawPad({ onChange, single = false, color = null, className = '', under = [] }) {
  const [strokes, setStrokes] = useState([])
  const [col, setCol] = useState(color || PALETTE[0])
  const [wid, setWid] = useState(10)
  const cur = useRef(null)
  const svg = useRef(null)
  const push = (next) => { setStrokes(next); onChange?.(next) }
  const pos = (e) => {
    const r = svg.current.getBoundingClientRect()
    return [Math.round(((e.clientX - r.left) / r.width) * W), Math.round(((e.clientY - r.top) / r.height) * H)]
  }
  const down = (e) => {
    e.preventDefault()
    svg.current.setPointerCapture?.(e.pointerId)
    cur.current = { c: color || col, w: wid, p: [pos(e)] }
    setStrokes((s) => [...(single ? [] : s), cur.current])
  }
  const move = (e) => {
    if (!cur.current) return
    const p = pos(e), last = cur.current.p[cur.current.p.length - 1]
    if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 4) return
    cur.current = { ...cur.current, p: [...cur.current.p, p] }
    setStrokes((s) => [...s.slice(0, -1), cur.current])
  }
  const up = () => {
    if (!cur.current) return
    const done = cur.current; cur.current = null
    setStrokes((s) => { const n = [...s.slice(0, -1), done]; onChange?.(n); return n })
  }
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none border-4 border-white/60 shadow-lg" style={{ background: '#fffdf5', borderRadius: 24, touchAction: 'none' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        {under.map((k, i) => <polyline key={'u' + i} points={k.p.map((p) => p.join(',')).join(' ')} fill={k.p.length === 1 ? k.c : 'none'} stroke={k.c} strokeWidth={k.w} strokeLinecap="round" strokeLinejoin="round" />)}
        {strokes.map((k, i) => k.p.length === 1
          ? <circle key={i} cx={k.p[0][0]} cy={k.p[0][1]} r={k.w / 2} fill={k.c} />
          : <polyline key={i} points={k.p.map((p) => p.join(',')).join(' ')} fill="none" stroke={k.c} strokeWidth={k.w} strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      <div className="flex items-center gap-2 flex-wrap">
        {!color && PALETTE.map((c) => <button key={c} onClick={() => setCol(c)} className="w-8 h-8 rounded-full border-4" style={{ background: c, borderColor: col === c ? '#ffd166' : '#ffffff80' }} />)}
        {[6, 12, 22].map((w) => <button key={w} onClick={() => setWid(w)} className={`w-9 h-9 rounded-full flex items-center justify-center ${wid === w ? 'bg-amber-400' : 'bg-white/20'}`}><span className="rounded-full bg-[#35165f]" style={{ width: w / 1.6 + 4, height: w / 1.6 + 4 }} /></button>)}
        <button onClick={() => push(strokes.slice(0, -1))} className="ml-auto px-3 py-1 rounded-xl bg-white/20 font-black">↩</button>
        <button onClick={() => push([])} className="px-3 py-1 rounded-xl bg-white/20 font-black">🗑</button>
      </div>
    </div>
  )
}
