// Hand-drawn mahjong tiles (SVG), so they look the same on every phone and TV.
import { NUM, zhName } from './tiles'
import { useT } from '../../i18n'

const INK = '#24292e', RED = '#c4303c', GREEN = '#1f7a4d', BLUE = '#1f5fa8'
const DOTS = {
  1: [[20, 27]], 2: [[20, 14], [20, 40]], 3: [[10, 12], [20, 27], [30, 42]], 4: [[11, 14], [29, 14], [11, 40], [29, 40]],
  5: [[11, 13], [29, 13], [20, 27], [11, 41], [29, 41]], 6: [[12, 11], [28, 11], [12, 29], [28, 29], [12, 43], [28, 43]],
  7: [[9, 9], [20, 15], [31, 21], [12, 34], [28, 34], [12, 45], [28, 45]], 8: [[12, 9], [28, 9], [12, 21], [28, 21], [12, 33], [28, 33], [12, 45], [28, 45]],
  9: [[9, 11], [20, 11], [31, 11], [9, 27], [20, 27], [31, 27], [9, 43], [20, 43], [31, 43]],
}
const STICKS = {
  2: [[20, 6], [20, 30]], 3: [[20, 6], [11, 30], [29, 30]], 4: [[12, 6], [28, 6], [12, 30], [28, 30]], 5: [[9, 6], [31, 6], [20, 18], [9, 30], [31, 30]],
  6: [[9, 6], [20, 6], [31, 6], [9, 30], [20, 30], [31, 30]], 7: [[20, 3], [9, 20], [20, 20], [31, 20], [9, 37], [20, 37], [31, 37]],
  8: [[6, 6], [15, 6], [25, 6], [34, 6], [6, 30], [15, 30], [25, 30], [34, 30]], 9: [[9, 3], [20, 3], [31, 3], [9, 20], [20, 20], [31, 20], [9, 37], [20, 37], [31, 37]],
}
const Txt = ({ y, size, fill, children }) => <text x="20" y={y} textAnchor="middle" fontSize={size} fontWeight="900" fill={fill} fontFamily="'Kaiti SC','STKaiti','Noto Serif SC',serif">{children}</text>

function Face({ t }) {
  if (t < 9) return <><Txt y={24} size={22} fill={INK}>{NUM[t]}</Txt><Txt y={47} size={21} fill={RED}>萬</Txt></>
  if (t < 18) {
    const n = t - 8, r = n === 1 ? 13 : n <= 4 ? 7 : n <= 6 ? 6.4 : 5.4
    return DOTS[n].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={r} fill={(n === 5 && i === 2) || (n === 9 && i > 2 && i < 6) || (n === 7 && i < 3) || n === 1 ? RED : i % 2 ? GREEN : BLUE} /><circle cx={x} cy={y} r={r * 0.42} fill="#fdfaf0" /></g>)
  }
  if (t === 18) return <><ellipse cx="20" cy="28" rx="10" ry="13" fill={GREEN} /><circle cx="22" cy="13" r="7" fill={GREEN} /><circle cx="24" cy="12" r="1.8" fill="#fff" /><path d="M28 14l8 3-8 2z" fill={RED} /><path d="M14 36l-7 14M20 40v13M26 38l7 14" stroke={RED} strokeWidth="3" strokeLinecap="round" /></>
  if (t < 27) {
    const n = t - 17
    return STICKS[n].map(([x, y], i) => <g key={i}><rect x={x - 3} y={y} width="6" height={n > 6 ? 14 : 18} rx="3" fill={(n === 5 && i === 2) || (n === 7 && i === 0) || (n === 9 && i % 3 === 1) ? RED : GREEN} /><rect x={x - 4} y={y + (n > 6 ? 6 : 8)} width="8" height="2" fill="#fdfaf0" /></g>)
  }
  if (t < 31) return <Txt y={38} size={30} fill={INK}>{zhName(t)}</Txt>
  if (t === 31) return <Txt y={38} size={30} fill={RED}>中</Txt>
  if (t === 32) return <Txt y={38} size={29} fill={GREEN}>發</Txt>
  if (t === 33) return <rect x="8" y="10" width="24" height="34" rx="4" fill="none" stroke={BLUE} strokeWidth="4" />
  return <><Txt y={37} size={26} fill={t < 38 ? RED : GREEN}>{zhName(t)}</Txt><text x="8" y="13" fontSize="11" fill={INK} fontWeight="900">{((t - 34) % 4) + 1}</text></>
}

// on English screens the character tiles also get a small number or letter in the corner
const CORNER = { 27: 'E', 28: 'S', 29: 'W', 30: 'N', 31: 'R', 32: 'G', 33: 'Wh' }
const corner = (t) => (t < 9 ? String(t + 1) : CORNER[t])

export default function Tile({ t, w = 40, back, dim, hi, style }) {
  const { lang } = useT()
  return (
    <svg width={w} height={w * 1.35} viewBox="0 0 40 54" style={{ display: 'inline-block', flex: 'none', opacity: dim ? 0.45 : 1, ...style }} aria-label={back ? 'tile' : zhName(t)}>
      <rect x="1" y="1" width="38" height="52" rx="6" fill={back ? '#2f7d68' : '#fdfaf0'} stroke={hi ? '#f59e0b' : INK} strokeWidth={hi ? 4 : 2} />
      {!back && t != null && <Face t={t} />}
      {!back && t != null && lang === 'en' && corner(t) && <text x="4" y="11" fontSize="9" fontWeight="900" fill={INK}>{corner(t)}</text>}
    </svg>
  )
}

export const Meld = ({ m, w }) => (
  <span className="inline-flex mr-1">
    {m.type === 'kong' && !m.open ? [0, 1, 2, 3].map((i) => <Tile key={i} w={w} back={m.x == null || i === 0 || i === 3} t={m.x} />) : (m.type === 'chow' ? [m.x, m.x + 1, m.x + 2] : Array(m.type === 'kong' ? 4 : 3).fill(m.x)).map((t, i) => <Tile key={i} w={w} t={t} />)}
  </span>
)
