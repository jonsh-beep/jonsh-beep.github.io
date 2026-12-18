// "Neon Game Night" arcade backdrop: slowly floating geometric shapes + a sweeping spotlight.
const KINDS = ['ring', 'tri', 'sq', 'plus', 'dot']
const COLS = ['#ff4fa3', '#38d6ff', '#ffd166', '#7cffb2', '#b388ff']
const SHAPES = Array.from({ length: 18 }, (_, i) => ({ k: KINDS[i % 5], c: COLS[(i * 2) % 5], l: (i * 37 + 8) % 96, t: (i * 53 + 5) % 90, s: 26 + ((i * 17) % 54), d: 9 + (i % 7) * 2, dl: -((i * 1.7) % 9), r: (i * 47) % 360 }))
export default function NeonBackdrop({ count = 18 }) {
  return (
    <div className="nb-wrap" aria-hidden>
      <div className="nb-spot" />
      {SHAPES.slice(0, count).map((s, i) => <div key={i} className={`nb-shape nb-${s.k}`} style={{ left: s.l + '%', top: s.t + '%', width: s.s, height: s.s, color: s.c, animationDuration: s.d + 's', animationDelay: s.dl + 's', '--r': s.r + 'deg' }} />)}
    </div>
  )
}
