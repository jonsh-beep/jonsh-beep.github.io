import { ART } from '../../components/art/Art'

// painted pieces: pulse, mortar, frost, wall, runner, bruiser, swarm, sapper, core, gate, shield, rally
export const Piece = ({ k, size = 48 }) => <img src={ART(`siege/${k}.webp`)} alt="" aria-hidden draggable={false} style={{ width: size, height: size, maxWidth: 'none', objectFit: 'contain', display: 'inline-block', flexShrink: 0 }} />
