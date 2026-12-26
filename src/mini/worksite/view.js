// the TV draws the maze as if seen from in front and above: far rows are smaller and walls stand up
import { W, H } from './engine'

export const U = 57, DEPTH = 508, HEAD = 34, FAR = 0.8, WALL_H = 0.62
export const BW = W * U, BH = HEAD + DEPTH + 14
const K = 1 / FAR - 1
// z runs from 0 (back edge) to H (front edge), in cells
export const scale = (z) => 1 / (1 + ((H - z) / H) * K)
export const py = (z) => HEAD + (DEPTH * (scale(z) - FAR)) / (1 - FAR)
export const px = (x, z) => BW / 2 + (x - W / 2) * U * scale(z)
export const lift = (h, z) => h * U * scale(z)
