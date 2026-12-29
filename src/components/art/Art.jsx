// Painted pictures from public/assets: cut-out sprites and the round game badges.
export const ART = (path) => `${import.meta.env?.BASE_URL || './'}assets/${path}`

export function Sprite({ name, size = 64, w, h, className = '', style, ...rest }) {
  return <img src={ART(`sprites/${name}.webp`)} alt="" aria-hidden draggable={false} className={className} style={{ width: w ?? size, height: h ?? size, objectFit: 'contain', maxWidth: 'none', ...style }} {...rest} />
}

const ICONS = new Set(['beacon', 'poker', 'undercover', 'territory', 'monopoly', 'telephone', 'fakeartist', 'wavelength', 'trivia', 'codenames', 'likely', 'quicktap', 'justone', 'auction', 'idiom', 'werewolf', 'take5', 'incan', 'quiplash', 'coup', 'avalon', 'chaos', 'bomb', 'liars', 'cashguns', 'mirror', 'camel', 'thief', 'stock', 'wits', 'guessnum', 'stack', 'battleship', 'ducks', 'mahjong', 'doudizhu', 'gems', 'tiles', 'island', 'sky', 'dimsum', 'ludo', 'kitten', 'letter', 'mine', 'land', 'market', 'gate', 'ninja', 'dixit', 'cabo', 'wonders', 'everdell', 'istanbul', 'worksite', 'watch', 'bazaar', 'lanterntown', 'glasswindow', 'siege', 'architects', 'smallworld', 'rummy', 'crew', 'court', 'harem', 'bianjing', 'inn'])

// the painted badges that stand in for emoji on buttons and labels (public/assets/ui)
export function UiIcon({ name, size = 1.4, className = '' }) {
  return <img src={ART(`ui/${name}.webp`)} alt="" aria-hidden draggable={false} className={`inline-block align-middle ${className}`} style={{ width: `${size}em`, height: `${size}em`, maxWidth: 'none' }} />
}

// a game's badge; games without one keep their emoji. `size` is in em so it follows the text around it.
export function GameIcon({ id, icon, size = 1.4, className = '' }) {
  if (!ICONS.has(id)) return <span className={className}>{icon}</span>
  return <img src={ART(`icons/${id}.webp`)} alt="" aria-hidden draggable={false} className={`inline-block align-middle ${className}`} style={{ width: `${size}em`, height: `${size}em`, maxWidth: 'none' }} />
}
