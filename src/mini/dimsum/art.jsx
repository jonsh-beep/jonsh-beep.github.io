// Painted dim sum (ds-* sprites).
import { ART as asset } from '../../components/art/Art'
import { kindOf } from './engine'

export const INFO = {
  dumpling: { zh: '饺子', en: 'Dumpling', tip: ['1·3·6·10·15', '1·3·6·10·15'], bg: '#fbe3b0' },
  matcha: { zh: '抹茶', en: 'Matcha', tip: ['3个=10', '3 = 10'], bg: '#cfe8b4' },
  lotus: { zh: '莲花糕', en: 'Lotus cake', tip: ['2个=5', '2 = 5'], bg: '#fbd0da' },
  noodle1: { zh: '面×1', en: 'Noodles 1', tip: ['最多6 / 次3', 'most 6 / 2nd 3'], bg: '#ffd0a8' },
  noodle2: { zh: '面×2', en: 'Noodles 2', tip: ['最多6 / 次3', 'most 6 / 2nd 3'], bg: '#ffd0a8' },
  noodle3: { zh: '面×3', en: 'Noodles 3', tip: ['最多6 / 次3', 'most 6 / 2nd 3'], bg: '#ffd0a8' },
  bun1: { zh: '素包', en: 'Veggie bun', tip: ['1分', '1 pt'], bg: '#d5e6f4' },
  bun2: { zh: '叉烧包', en: 'Pork bun', tip: ['2分', '2 pts'], bg: '#d5e6f4' },
  bun3: { zh: '蟹黄包', en: 'Crab bun', tip: ['3分', '3 pts'], bg: '#d5e6f4' },
  sauce: { zh: '秘制酱', en: 'Sauce', tip: ['下个包子×3', 'next bun ×3'], bg: '#f5c3b4' },
  pudding: { zh: '布丁', en: 'Pudding', tip: ['终局比多少', 'scored at end'], bg: '#f6e7a6' },
  chop: { zh: '灵筷', en: 'Chopsticks', tip: ['以后拿两张', 'take 2 later'], bg: '#ded3f2' },
}

const Pic = ({ n, x = 0, y = 0, s = 64 }) => <image href={asset(`sprites/ds-${n}.webp`)} x={x} y={y} width={s} height={s} preserveAspectRatio="xMidYMid meet" />

const ART = {
  dumpling: <Pic n="dumpling" />, matcha: <Pic n="matcha" />, lotus: <Pic n="lotus" />,
  noodle1: <Pic n="noodle" />,
  noodle2: <g><Pic n="noodle" x={-2} y={2} s={42} /><Pic n="noodle" x={24} y={22} s={42} /></g>,
  noodle3: <g><Pic n="noodle" x={13} y={-2} s={38} /><Pic n="noodle" x={-4} y={27} s={38} /><Pic n="noodle" x={30} y={27} s={38} /></g>,
  bun1: <Pic n="vegbun" />, bun2: <Pic n="porkbun" />, bun3: <Pic n="crabbun" />,
  sauce: <Pic n="sauce" />, pudding: <Pic n="pudding" />, chop: <Pic n="chop" />,
}

export const Art = ({ k, size = 48 }) => <svg viewBox="0 0 64 64" width={size} height={size} style={{ display: 'block', overflow: 'visible' }}>{ART[k]}</svg>

// one card face; boosted = a bun that sits on sauce
export function DimCard({ c, w = 72, sel, dim, boosted, t }) {
  const k = kindOf(c), x = INFO[k]
  return (
    <span className="no-outline select-none" style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, width: w, height: Math.round(w * 1.35), boxSizing: 'border-box', padding: `${Math.round(w * 0.05)}px 1px`, borderRadius: w * 0.14, background: x.bg, border: `${sel ? 4 : 2}px solid ${sel ? '#e8590c' : '#24292e'}`, color: '#24292e', textShadow: 'none', opacity: dim ? 0.45 : 1, boxShadow: '0 3px 0 rgba(36,41,46,.3)', lineHeight: 1 }}>
      <b style={{ fontSize: Math.max(10, w * 0.17), whiteSpace: 'nowrap' }}>{t(x.zh, x.en)}</b>
      <Art k={k} size={Math.round(w * 0.68)} />
      {w >= 70 ? <span style={{ fontSize: Math.max(9, w * 0.12), fontWeight: 800, textAlign: 'center' }}>{t(...x.tip)}</span> : <span />}
      {boosted && <span style={{ position: 'absolute', right: -5, bottom: -6, background: '#c73a2c', color: '#fff', borderRadius: 99, padding: '2px 5px', fontSize: Math.max(10, w * 0.17), fontWeight: 900, border: '2px solid #24292e' }}>×3</span>}
    </span>
  )
}
