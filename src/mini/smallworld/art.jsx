// Every game icon goes through here: painted art where we have it, emoji for the rest.
import { ART, Sprite } from '../../components/art/Art'

export const PAINTED = new Set(['dwarf', 'elf', 'orc', 'halfling', 'human', 'giant', 'ratfolk', 'troll', 'flying', 'berserk', 'wealthy', 'commando', 'mounted', 'merchant', 'forest', 'swamp', 'burrow', 'decline'])
const GLYPH = {
  human: '🧑‍🌾', giant: '🗿', ratfolk: '🐀', troll: '🧌',
  commando: '🗡️', mounted: '🐎', merchant: '⚖️', forest: '🌳', swamp: '🐸',
  coin: '🪙', token: '⚔️', die: '🎲', burrow: '🕳️',
  't-plain': '🌾', 't-forest': '🌲', 't-hill': '🪨', 't-mountain': '⛰️', 't-marsh': '🪷',
}

// inside an <svg> pass x and y (the centre); elsewhere it sits in a line of text
export function Icon({ k, size, x, y }) {
  const painted = PAINTED.has(k)
  if (x !== undefined) {
    const s = size ?? 24
    return painted
      ? <image href={ART(`sprites/sw-${k}.webp`)} x={x - s * 0.7} y={y - s * 0.7} width={s * 1.4} height={s * 1.4} />
      : <text x={x} y={y} fontSize={s} textAnchor="middle" dominantBaseline="central">{GLYPH[k]}</text>
  }
  if (painted) return <Sprite name={`sw-${k}`} size={size ?? '1.7em'} style={{ display: 'inline-block', verticalAlign: '-0.45em' }} />
  return <span aria-hidden style={{ fontSize: size ?? '1.15em', lineHeight: 1, display: 'inline-block', verticalAlign: '-0.1em' }}>{GLYPH[k]}</span>
}
