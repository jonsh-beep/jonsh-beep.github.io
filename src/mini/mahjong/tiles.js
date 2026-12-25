// Tile ids: 0-8 万, 9-17 筒, 18-26 条, 27-30 东南西北, 31-33 中发白, 34-41 flowers 春夏秋冬梅兰竹菊
export const NUM = '一二三四五六七八九'
export const SUITS = ['万', '筒', '条']
const HONORS = ['东', '南', '西', '北', '中', '发', '白']
const HONORS_EN = ['East', 'South', 'West', 'North', 'Red', 'Green', 'White']
const FLOWERS = ['春', '夏', '秋', '冬', '梅', '兰', '竹', '菊']
export const WINDS = ['东', '南', '西', '北']
export const WINDS_EN = ['East', 'South', 'West', 'North']

export const suit = (t) => (t < 27 ? Math.floor(t / 9) : -1)
export const num = (t) => (t < 27 ? t % 9 : -1)
export const isHonor = (t) => t >= 27 && t < 34
export const isTerminal = (t) => t < 27 && (t % 9 === 0 || t % 9 === 8)
export const isYao = (t) => isHonor(t) || isTerminal(t)
export const isFlower = (t) => t >= 34

export const zhName = (t) => (t < 27 ? NUM[t % 9] + SUITS[suit(t)] : t < 34 ? HONORS[t - 27] : FLOWERS[t - 34])
export const enName = (t) => (t < 27 ? `${(t % 9) + 1} ${['Char', 'Dot', 'Bamboo'][suit(t)]}` : t < 34 ? HONORS_EN[t - 27] : 'Flower')

export const countsOf = (tiles) => { const c = Array(34).fill(0); tiles.forEach((t) => { if (t < 34) c[t]++ }); return c }
export const fullWall = () => { const w = []; for (let t = 0; t < 34; t++) w.push(t, t, t, t); for (let f = 34; f < 42; f++) w.push(f); return w }
export const setTiles = (s) => (s.type === 'chow' ? [s.x, s.x + 1, s.x + 2] : s.type === 'kong' ? [s.x, s.x, s.x, s.x] : [s.x, s.x, s.x])
