// All drawn art for 七灵奇观. Painted art can replace it here: <Icon k="stone" /> and <Wonder k="whale" stage={2} />.
import { INK } from '../sixui'
import { WONDERS } from './engine'

const s = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }
const shield = <path {...s} d="M16 3 28 7v9c0 7-6 11-12 13C10 27 4 23 4 16V7Z" fill="#c8473a" />
const horn = <><path {...s} d="M4 13c9 0 15-3 22-9v22c-7-6-13-8-22-8Z" fill="#e8a22a" /><path {...s} fill="none" d="M9 18v8" /></>
const ICONS = {
  wood: <><path {...s} d="M7 9h18a5 7 0 0 1 0 14H7Z" fill="#a9713f" /><ellipse {...s} cx="7" cy="16" rx="4.5" ry="7" fill="#f0cf9a" /><ellipse {...s} cx="7" cy="16" rx="1.5" ry="3" fill="none" /></>,
  stone: <><path {...s} d="M4 24 7 12l8-7 9 4 5 10-3 6Z" fill="#aab3b8" /><path {...s} fill="none" d="m7 12 9 4 8-7M16 16l1 9" /></>,
  brick: <><path {...s} d="M3 8h26v17H3Z" fill="#d9674a" /><path {...s} fill="none" d="M3 16.5h26M12 8v8.5M21 16.5V25" /></>,
  glass: <><path {...s} d="M16 3 27 12l-4 14H9L5 12Z" fill="#7fd0d8" /><path {...s} fill="none" d="M5 12h22M16 3l-5 9 5 14 5-14Z" /></>,
  paper: <><path {...s} d="M7 3h13l6 6v20H7Z" fill="#fffaf0" /><path {...s} fill="none" d="M20 3v6h6M11 14h11M11 19h11M11 24h7" /></>,
  gold: <><circle {...s} cx="16" cy="16" r="12.5" fill="#f4c13d" /><circle {...s} cx="16" cy="16" r="8" fill="none" /><path {...s} d="M13 13h6v6h-6Z" fill="#fff1bd" /></>,
  compass: <><circle {...s} cx="16" cy="16" r="13" fill="#d7ecf2" /><path {...s} d="m22 8-3 11-9 5 3-11Z" fill="#e8564b" /><circle cx="16" cy="16" r="2" fill={INK} /></>,
  gear: <><path {...s} d="M13 3h6l1 4 4-2 4 4-2 4 4 1v5l-4 1 2 4-4 4-4-2-1 4h-6l-1-4-4 2-4-4 2-4-4-1v-5l4-1-2-4 4-4 4 2Z" fill="#c9a0dc" /><circle {...s} cx="16" cy="16.5" r="4.5" fill="#faf3e3" /></>,
  scroll: <><path {...s} d="M7 7h18v18H7Z" fill="#f6e3b4" /><path {...s} d="M4 4h24v5H4ZM4 23h24v5H4Z" fill="#8fbf7a" /><path {...s} fill="none" d="M11 13h10M11 18h10" /></>,
  shield,
  horn,
  mil0: shield,
  mil1: <><g transform="translate(0 3) scale(.78)">{shield}</g><g transform="translate(14 12) scale(.6)">{horn}</g></>,
  mil2: <><g transform="translate(0 3) scale(.78)">{shield}</g><g transform="translate(16 0) scale(.52)">{horn}</g><g transform="translate(16 15) scale(.52)">{horn}</g></>,
  mystery: <><path {...s} d="M6 3h20v26H6Z" fill="#4D8B74" /><text x="16" y="23" textAnchor="middle" fontSize="19" fontWeight="900" fill="#faf3e3">?</text></>,
  laurel: <path {...s} d="m16 3 3.9 8 8.8 1.2-6.4 6.2 1.6 8.8L16 23l-7.9 4.2 1.6-8.8-6.4-6.2 8.8-1.2Z" fill="#f4c13d" />,
}
export const Icon = ({ k, size = '1.3em', style }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden style={{ display: 'inline-block', verticalAlign: '-0.3em', flexShrink: 0, ...style }}>{ICONS[k]}</svg>
)

// five parts per wonder, bottom (stage 1) to top (stage 5), in a 100x100 box
const PARTS = {
  whale: ['M8 96h84L84 82H16Z', 'M34 82h32l-4-22H38Z', 'M38 60h24l-3-20H41Z', 'M38 40h24V26H38ZM34 26h32L50 16Z', 'M24 12c8-12 36-12 46-2l12-7-3 10 7 6-14-1c-10 10-40 8-48-6Z'],
  archive: ['M6 96h88V84H6Z', 'M16 84h68V66H16ZM30 84V72h12v12ZM58 84V72h12v12Z', 'M8 66h84L78 56H22Z', 'M26 56h48V38H26ZM44 56V44h12v12Z', 'M14 38h72L62 26 50 8 38 26Z'],
  bridge: ['M2 96h22V74H2ZM76 96h22V74H76Z', 'M24 96V74h52v22H68c0-22-36-22-36 0Z', 'M2 74h96V62H2Z', 'M12 62V46h8v16ZM46 62V46h8v16ZM80 62V46h8v16ZM6 46h88v-7H6Z', 'M50 4a17 17 0 1 0 0 34 13 13 0 1 1 0-34Z'],
  bell: ['M14 96h72V80H14Z', 'M26 80h48V54H26ZM44 80V66h12v14Z', 'M28 54h8V34h-8ZM64 54h8V34h-8Z', 'M40 50c2-4 2-14 10-14s8 10 10 14ZM47 50h6v4h-6Z', 'M16 34h68L60 22 50 6 40 22Z'],
  stair: ['M10 96c10-4 14-10 30-10h20c16 0 20 6 30 10Z', 'M40 86h20l-3-26H43Z', 'M43 60h14l-2-24H45Z', 'M57 72h22v-6H57ZM21 56h22v-6H21ZM57 42h20v-6H57Z', 'M50 4c14 0 18 8 16 12 14 2 16 18 2 20-8 6-28 6-36 0-14-2-12-18 2-20-2-6 4-12 16-12Z'],
  lotus: ['M4 96h92l-8-12H12Z', 'M20 84h60L72 68H28Z', 'M28 68C8 64 6 46 8 40c14 2 26 12 30 28ZM72 68c20-4 22-22 20-28-14 2-26 12-30 28Z', 'M38 68C22 54 22 32 26 24c14 8 22 24 22 44ZM62 68c16-14 16-36 12-44-14 8-22 24-22 44Z', 'M50 68C36 46 38 20 50 4c12 16 14 42 0 64Z'],
  tortoise: ['M6 96h88V86H6ZM16 86h12v-8H16ZM72 86h12v-8H72Z', 'M12 78V52h24v26ZM64 78V52h24v26Z', 'M36 78V52h28v26H58V66c0-10-16-10-16 0v12Z', 'M8 52h84c-4-22-22-30-42-30S12 30 8 52Z', 'M42 22V12l8-8 8 8v10ZM50 24l14 10-6 14H42l-6-14Z'],
}
export function Wonder({ k, stage = 0, size = 120 }) {
  return (
    <svg viewBox="-4 -4 108 108" width={size} height={size} style={{ flexShrink: 0 }}>
      <rect x="-3" y="-3" width="106" height="106" rx="10" fill="#dbeaf0" stroke={INK} strokeWidth="1.5" />
      {PARTS[k].map((d, i) => (i < stage
        ? <path key={i} d={d} fill={WONDERS[k].color} fillRule="evenodd" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        : <path key={i} d={d} fill="none" stroke="#3f6f9a" strokeWidth="1.3" strokeDasharray="4 3" strokeLinejoin="round" opacity={i === stage ? 1 : 0.55} />))}
    </svg>
  )
}
