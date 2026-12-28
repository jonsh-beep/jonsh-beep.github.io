// A little orange cat that runs on the spot: a looping clip, with a drawn cat standing in until the clip
// plays, so the error screen still has one when nothing can be fetched.
import { useState } from 'react'
import { ART } from './art/Art'
const ink = '#24292e'
const Leg = ({ x, far, late }) => (
  <path className="cat-leg" d={`M${x} 68 l0 24 l8 0`} fill="none" stroke={far ? '#c9701f' : '#f0a24a'} strokeWidth="10"
    strokeLinecap="round" strokeLinejoin="round" style={{ transformOrigin: `${x}px 68px`, animationDelay: late ? '-.21s' : '0s' }} />
)

export default function RunningCat({ width = 320 }) {
  const [playing, setPlaying] = useState(false)
  return (
    <div className="relative max-w-full" style={{ width, aspectRatio: '16 / 9' }}>
      {!playing && <div className="absolute inset-0 flex items-center justify-center"><Drawn width={width * 0.6} /></div>}
      <video src={ART('running-cat.mp4')} autoPlay loop muted playsInline aria-hidden onPlaying={() => setPlaying(true)}
        className="absolute inset-0 w-full h-full rounded-3xl border-4 border-[#24292e]" style={{ opacity: playing ? 1 : 0 }} />
    </div>
  )
}

function Drawn({ width }) {
  return (
    <svg width={width} viewBox="0 0 170 112" aria-hidden className="overflow-visible">
      <path className="cat-ground" d="M0 100 H170" stroke="#ffffff" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" strokeDasharray="14 16" />
      <path className="cat-wind" d="M4 40 h20 M0 56 h28 M8 72 h16" stroke="#ffffff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
      <g className="cat-bob">
        <path className="cat-tail" d="M50 56 C30 54 26 36 34 20" fill="none" stroke="#f0a24a" strokeWidth="10" strokeLinecap="round" style={{ transformOrigin: '50px 56px' }} />
        <Leg x={60} far late />
        <Leg x={108} far />
        <ellipse cx="84" cy="60" rx="40" ry="20" fill="#f0a24a" stroke={ink} strokeWidth="2.5" />
        <path d="M70 41 l3 11 M84 40 l2 12 M98 42 l0 10" stroke="#c9701f" strokeWidth="4.5" strokeLinecap="round" />
        <ellipse cx="90" cy="70" rx="24" ry="8" fill="#ffe7c2" />
        <Leg x={54} />
        <Leg x={114} late />
        <path d="M112 30 L113 7 L129 22 Z M134 22 L150 7 L150 31 Z" fill="#f0a24a" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="131" cy="42" r="22" fill="#f0a24a" stroke={ink} strokeWidth="2.5" />
        <ellipse cx="137" cy="51" rx="12" ry="8" fill="#ffe7c2" />
        <ellipse cx="128" cy="39" rx="3.5" ry="5" fill={ink} />
        <ellipse cx="144" cy="39" rx="3.5" ry="5" fill={ink} />
        <path d="M135 47 h6 l-3 3.5 Z" fill="#e06a7a" />
        <path d="M150 49 l14 -3 M150 54 l13 3 M123 50 l-12 -2" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  )
}
