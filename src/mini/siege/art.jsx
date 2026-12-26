import { ART } from '../../components/art/Art'

// painted pieces in public/assets/siege: the towers, troops, camp houses, banners, chest, ward stone and lantern towers
export const Piece = ({ k, size = 48, flip = false, style }) => <img src={ART(`siege/${k}.webp`)} alt="" aria-hidden draggable={false} style={{ width: size, height: size, maxWidth: 'none', objectFit: 'contain', display: 'inline-block', flexShrink: 0, transform: flip ? 'scaleX(-1)' : undefined, ...style }} />
// the two team pieces come in red and in blue
export const teamArt = (k, team) => (k === 'banner' || k === 'tower' ? `${k}${team === 'red' ? 'Red' : 'Blue'}` : k)
