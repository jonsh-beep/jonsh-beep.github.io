// Geometry of the Spirit Valley (public/assets/openworld-map.jpg). The world is 2560×1440; points below are traced on
// the 2000×1125 painting and multiplied up.
export const W = 2560, H = 1440
const K = 1.28

// open ground: [cx, cy, rx, ry]
const AREAS = [
  [1000, 612, 226, 132], // fountain plaza
  [410, 418, 150, 34], [480, 432, 62, 30], // market street
  [1130, 200, 72, 30], // temple steps
  [1680, 385, 85, 38], // shrine court
  [510, 895, 180, 68], // stage yard
  [1408, 795, 140, 76], // arena
].map((a) => a.map((v) => v * K))
const FOUNTAIN = [998, 597, 104, 58].map((v) => v * K)

// path network: walkable strips, and the routes computer players follow
const P = {
  pN: [1000, 495], pNE: [1140, 528], pE: [1205, 590], pSE: [1170, 690], pS: [1000, 715], pSW: [840, 690], pW: [800, 590], pNW: [860, 528],
  bLe: [725, 562], bLw: [600, 503], m1: [565, 460], m2: [520, 428], m3: [440, 408], m4: [340, 425], m5: [232, 432], n1: [470, 360], n2: [488, 285], n3: [495, 200],
  t1: [995, 440], t2: [962, 375], t3: [930, 338], t4: [942, 312], t5: [980, 290], t6: [1026, 278], t7: [1055, 258], t8: [1085, 232], t9: [1130, 208], t10: [1168, 195],
  e1: [1290, 577], bRw: [1325, 558], bRm: [1405, 532], bRe: [1495, 502], s1: [1550, 470], s2: [1592, 432], s3: [1625, 402], s4: [1668, 388], s5: [1705, 362],
  w1: [790, 722], w2: [735, 762], w3: [695, 805], w4: [655, 850], w5: [590, 888], w6: [500, 900], w7: [380, 900],
  a1: [1215, 722], a2: [1270, 765], a3: [1345, 792], a4: [1470, 850], a5: [1520, 900],
  so1: [1000, 770], so2: [1000, 850], so3: [1025, 930], so4: [1055, 1000], so5: [1062, 1060],
  sa1: [1120, 940], sa2: [1200, 935], sa3: [1285, 938],
  d1: [1385, 970], d2: [1495, 968], d3: [1572, 928], d4: [1635, 893], d5: [1688, 868], d6: [1630, 955], d7: [1685, 990], d8: [1642, 1028],
}
export const NODES = Object.fromEntries(Object.entries(P).map(([k, [x, y]]) => [k, { x: x * K, y: y * K }]))
const chain = (w, ...ids) => ids.slice(1).map((b, i) => [ids[i], b, w * K])
export const EDGES = [
  ...chain(34, 'pN', 'pNE', 'pE', 'pSE', 'pS', 'pSW', 'pW', 'pNW', 'pN'),
  ...chain(30, 'pW', 'bLe'), ...chain(24, 'bLe', 'bLw'), ...chain(28, 'bLw', 'm1', 'm2', 'm3', 'm4', 'm5'), ...chain(24, 'm2', 'n1', 'n2', 'n3'),
  ...chain(30, 'pN', 't1', 't2', 't3', 't4'), ...chain(24, 't4', 't5', 't6'), ...chain(28, 't6', 't7', 't8', 't9', 't10'),
  ...chain(30, 'pE', 'e1', 'bRw'), ...chain(24, 'bRw', 'bRm', 'bRe'), ...chain(28, 'bRe', 's1', 's2', 's3', 's4', 's5'),
  ...chain(30, 'pSW', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7'),
  ...chain(30, 'pSE', 'a1', 'a2', 'a3'), ...chain(28, 'a3', 'a4', 'a5', 'd3'),
  ...chain(34, 'pS', 'so1', 'so2', 'so3', 'so4', 'so5'), ...chain(26, 'so3', 'sa1', 'sa2', 'sa3', 'd1'),
  ...chain(21, 'd1', 'd2', 'd3', 'd4', 'd5'), ...chain(20, 'd3', 'd6', 'd7', 'd8'),
]

const inEllipse = (x, y, [cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
function nearEdge(x, y, [a, b, w]) {
  const A = NODES[a], B = NODES[b], dx = B.x - A.x, dy = B.y - A.y
  const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - A.x - dx * t, y - A.y - dy * t) <= w
}
export const walkable = (x, y) => !inEllipse(x, y, FOUNTAIN) && (AREAS.some((a) => inEllipse(x, y, a)) || EDGES.some((e) => nearEdge(x, y, e)))

// ---- districts (centres are fractions of the map) ----
export const ZONE_R = 0.07 * W
const zone = (id, zh, en, short, shortEn, fx, fy, hub, sign, icon, color, games) => ({ id, zh, en, short, shortEn, x: fx * W, y: fy * H, hub, sign: { x: fx * W, y: sign * H }, icon, color, games })
export const ZONES = [
  zone('plaza', '灵泉广场', 'Fountain Plaza', '广场', 'Plaza', 0.50, 0.55, 'pS', 0.43, '⛲', '#56d6d0', ['smallworld']),
  zone('tavern', '酒馆集市', 'Tavern & Market', '酒馆', 'Tavern', 0.22, 0.35, 'm3', 0.25, '🍻', '#f4a261', ['poker', 'liars', 'monopoly', 'auction', 'wits', 'stock', 'doudizhu', 'mahjong', 'istanbul', 'gems', 'market', 'rummy', 'gate', 'bazaar']),
  zone('temple', '竹林灵殿', 'Bamboo Temple', '竹林', 'Bamboo', 0.56, 0.20, 't9', 0.12, '🎋', '#7bc86c', ['mirror', 'codenames', 'trivia', 'justone', 'idiom', 'wavelength', 'guessnum', 'wonders', 'everdell', 'tiles', 'sky', 'lanterntown', 'glasswindow']),
  zone('shrine', '月影古祠', 'Moonlit Shrine', '古祠', 'Shrine', 0.85, 0.31, 's4', 0.205, '🌙', '#b27cf0', ['werewolf', 'avalon', 'coup', 'undercover', 'thief', 'ninja', 'letter', 'mine', 'land', 'watch']),
  zone('stage', '樱花戏台', 'Blossom Stage', '戏台', 'Stage', 0.23, 0.75, 'w6', 0.63, '🌸', '#f497b6', ['telephone', 'fakeartist', 'quiplash', 'likely', 'take5', 'camel', 'dixit', 'cabo', 'dimsum', 'ludo', 'kitten', 'architects']),
  zone('arena', '演武码头', 'Arena & Dock', '码头', 'Dock', 0.69, 0.70, 'a3', 0.60, '⚔️', '#6f8cff', ['chaos', 'bomb', 'quicktap', 'incan', 'cashguns', 'territory', 'stack', 'battleship', 'ducks', 'island', 'worksite', 'beacon', 'siege']),
]
export const zoneById = (id) => ZONES.find((z) => z.id === id)
export const zoneAt = (x, y) => ZONES.find((z) => Math.hypot(x - z.x, y - z.y) < (z.id === 'plaza' ? ZONE_R * 1.4 : ZONE_R))

// i-th arrival stands on the stone ring around the fountain, spread so a few players already surround it
const SLOTS = [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11]
export function spawnPoint(i) {
  const a = Math.PI / 2 + (SLOTS[i % 12] + 0.5) * (Math.PI / 6), r = 1 + Math.floor(i / 12) * 0.22
  return { x: 0.50 * W + Math.cos(a) * 0.06 * W * r, y: 0.545 * H + Math.sin(a) * 0.07 * H * r }
}
// a free spot near a district's centre (for teleports)
export function landing(z, i = 0, rand = Math.random) {
  if (z.id === 'plaza') return spawnPoint(i)
  const h = NODES[z.hub]
  for (let k = 0; k < 40; k++) {
    const x = h.x + (rand() - 0.5) * 170, y = h.y + (rand() - 0.5) * 110
    if (walkable(x, y)) return { x, y }
  }
  return { x: h.x, y: h.y }
}

export const nearestNode = (x, y) => Object.keys(NODES).reduce((a, b) => (Math.hypot(NODES[b].x - x, NODES[b].y - y) < Math.hypot(NODES[a].x - x, NODES[a].y - y) ? b : a))
const LINKS = {}
EDGES.forEach(([a, b]) => { const d = Math.hypot(NODES[a].x - NODES[b].x, NODES[a].y - NODES[b].y); (LINKS[a] = LINKS[a] || []).push([b, d]); (LINKS[b] = LINKS[b] || []).push([a, d]) })
// shortest route along the roads (Dijkstra)
export function route(from, to) {
  const dist = { [from]: 0 }, prev = {}, open = new Set([from])
  while (open.size) {
    const u = [...open].reduce((a, b) => (dist[b] < dist[a] ? b : a))
    if (u === to) break
    open.delete(u)
    for (const [v, d] of LINKS[u] || []) if (dist[u] + d < (dist[v] ?? Infinity)) { dist[v] = dist[u] + d; prev[v] = u; open.add(v) }
  }
  const path = [to]
  while (path[0] !== from) { if (!prev[path[0]]) return [from]; path.unshift(prev[path[0]]) }
  return path
}

// ---- follow camera: zoom 1 shows the whole valley, 1.65 is the closest ----
export const ZOOM_MIN = 1, ZOOM_MAX = 1.65
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function cameraTarget(points, overview) {
  if (overview) return { x: W / 2, y: H / 2, zoom: ZOOM_MIN }
  const pts = points.length ? points : [{ x: 0.50 * W, y: 0.55 * H }]
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const zoom = clamp(Math.min(W / (x1 - x0 + 440), H / (y1 - y0 + 420)), ZOOM_MIN, ZOOM_MAX)
  return clampCamera({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 40, zoom })
}
export const clampCamera = ({ x, y, zoom }) => ({ x: clamp(x, W / (2 * zoom), W - W / (2 * zoom)), y: clamp(y, H / (2 * zoom), H - H / (2 * zoom)), zoom })
