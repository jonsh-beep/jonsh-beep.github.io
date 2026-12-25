// Pieces cut from public/assets/stacker-blocks.webp (2000×1125): [x, y, width, height] of each drawing.
const ASSET = (f) => `${import.meta.env?.BASE_URL || './'}assets/${f}`
export const BG = ASSET('stacker-bg.jpg')
const SHEET = ASSET('stacker-blocks.webp')
export const RECTS = {
  timber: [45, 167, 410, 292], lantern: [527, 167, 446, 283], jade: [1037, 166, 426, 284], crimson: [1535, 167, 430, 283],
  roof: [20, 731, 460, 208], gold: [536, 688, 428, 284], hook: [1175, 640, 154, 385], pedestal: [1538, 732, 424, 207],
}
export const FLOOR_RATIO = 0.69 // floor height ÷ full house width
export const floorArt = (i, gold) => (gold ? 'gold' : i <= 1 ? 'timber' : ['lantern', 'jade', 'crimson'][(i - 2) % 3])

export function Sprite({ name, w, h, style, ...rest }) {
  const [x, y, sw, sh] = RECTS[name]
  const H = h ?? (w * sh) / sw, W = w ?? (H * sw) / sh
  return <div aria-hidden style={{ width: W, height: H, backgroundImage: `url(${SHEET})`, backgroundSize: `${(2000 * W) / sw}px ${(1125 * H) / sh}px`, backgroundPosition: `${(-x * W) / sw}px ${(-y * H) / sh}px`, backgroundRepeat: 'no-repeat', ...style }} {...rest} />
}

// A slice of a house: only [left, left+width] of a picture `full` px wide whose centre is at `mid` shows.
export function Slice({ art, left, width, mid, full, height, style }) {
  return (
    <div className="absolute" style={{ left, width, height, filter: art === 'gold' ? 'drop-shadow(0 0 9px #ffd76a)' : 'none', ...style }}>
      <div className="relative overflow-hidden" style={{ width: '100%', height: '100%' }}>
        <Sprite name={art} w={full} h={height} style={{ position: 'absolute', left: mid - left - full / 2, top: 0 }} />
      </div>
    </div>
  )
}
