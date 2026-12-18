// "Spirit Forest" backdrop (soft hand-painted animation look): moon glow, swaying bamboo layers, drifting leaves,
// fireflies and hanging lanterns. Same component name/props as before so every screen picks it up.
const LEAVES = Array.from({ length: 14 }, (_, i) => ({ l: (i * 29 + 7) % 100, d: 14 + (i % 6) * 3, dl: -((i * 2.3) % 16), s: 14 + (i % 4) * 6, c: ['#9bd8a6', '#c7e8a0', '#7fc7a0', '#f2d58a'][i % 4] }))
const FLIES = Array.from({ length: 22 }, (_, i) => ({ l: (i * 41 + 11) % 96, t: 18 + ((i * 53) % 70), d: 3 + (i % 5), dl: -((i * 1.3) % 6), s: 4 + (i % 3) * 2 }))
const Bamboo = ({ x, h, w = 14, tone }) => <g>{Array.from({ length: Math.ceil(h / 90) }).map((_, i) => <g key={i}><rect x={x} y={600 - h + i * 90} width={w} height="88" rx="5" fill={tone} /><rect x={x - 2} y={600 - h + i * 90 + 84} width={w + 4} height="7" rx="3" fill={tone} opacity=".85" />{i % 2 === 0 && <path d={`M${x + w} ${600 - h + i * 90 + 30} q40 -16 70 8 q-34 14 -70 -8z M${x} ${600 - h + i * 90 + 50} q-40 -16 -66 8 q32 14 66 -8z`} fill={tone} opacity=".9" />}</g>)}</g>
export default function NeonBackdrop({ count = 14, light = false }) {
  return (
    <div className="nb-wrap" aria-hidden>
      <div className="nb-moon" />
      <div className="nb-mist" />
      {!light && <svg className="nb-bam nb-bam-far" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice"><Bamboo x={60} h={380} tone="#1b4a4c" /><Bamboo x={210} h={300} w={12} tone="#1b4a4c" /><Bamboo x={760} h={340} tone="#1b4a4c" /><Bamboo x={900} h={420} w={13} tone="#1b4a4c" /></svg>}
      {!light && <svg className="nb-bam nb-bam-near" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice"><Bamboo x={-10} h={560} w={22} tone="#0f3236" /><Bamboo x={120} h={460} w={18} tone="#0f3236" /><Bamboo x={850} h={500} w={20} tone="#0f3236" /><Bamboo x={970} h={580} w={24} tone="#0f3236" /></svg>}
      {[[41, 0], [63, 0]].map(([l, t], i) => <div key={i} className="nb-lantern" style={{ left: l + '%', top: t + '%', animationDelay: -i * 1.7 + 's' }}><i /></div>)}
      {LEAVES.slice(0, count).map((s, i) => <div key={i} className="nb-leaf" style={{ left: s.l + '%', width: s.s, height: s.s * 0.55, background: s.c, animationDuration: s.d + 's', animationDelay: s.dl + 's' }} />)}
      {FLIES.slice(0, light ? 6 : 22).map((s, i) => <div key={'f' + i} className="nb-fly" style={{ left: s.l + '%', top: s.t + '%', width: s.s, height: s.s, animationDuration: s.d + 's', animationDelay: s.dl + 's' }} />)}
    </div>
  )
}
