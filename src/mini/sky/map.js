// The Spirit Valley: our own map. Coordinates live in a 900 x 640 canvas.
export const CITIES = [
  ['云隐峰', 'Cloudveil Peak', 85, 80],
  ['古剑冢', 'Sword Tomb', 300, 55],
  ['飞瀑崖', 'Flying Falls', 515, 90],
  ['霜叶寺', 'Frostleaf Temple', 740, 55],
  ['青竹坞', 'Bamboo Hollow', 60, 260],
  ['松风岭', 'Pinewind Ridge', 235, 200],
  ['千灵树', 'Elder Tree', 420, 230],
  ['赤岩关', 'Redrock Pass', 630, 200],
  ['鹤鸣洲', 'Crane Isle', 845, 195],
  ['月牙泉', 'Crescent Spring', 165, 400],
  ['莲心湖', 'Lotus Lake', 350, 395],
  ['百灯镇', 'Lantern Town', 545, 385],
  ['药王谷', 'Herb Vale', 720, 350],
  ['碧波港', 'Jadewave Harbor', 845, 465],
  ['暖阳村', 'Sunwarm Village', 70, 565],
  ['雾隐渡', 'Mist Ferry', 265, 575],
  ['听雨亭', 'Rainsong Pavilion', 470, 560],
  ['星落原', 'Starfall Plain', 675, 575],
].map(([zh, en, x, y]) => ({ zh, en, x, y }))

export const COLORS = ['jade', 'cobalt', 'amber', 'crimson', 'ink', 'white', 'violet', 'orange']
export const WILD = 'rainbow'

// [from, to, length, colour, colour of the second (parallel) lane]
const LINKS = [
  [0, 1, 3, 'jade'], [0, 4, 3, 'crimson'], [0, 5, 2, 'gray'], [1, 5, 2, 'amber'], [1, 2, 3, 'cobalt'], [1, 6, 3, 'gray'],
  [2, 6, 2, 'violet'], [2, 3, 3, 'white'], [2, 7, 2, 'gray'], [3, 7, 2, 'orange'], [3, 8, 2, 'ink'], [7, 8, 3, 'jade'],
  [6, 7, 3, 'crimson', 'amber'], [7, 11, 2, 'cobalt'], [7, 12, 2, 'gray'], [8, 12, 2, 'amber'], [8, 13, 4, 'violet'], [12, 13, 2, 'ink'],
  [11, 12, 2, 'orange', 'jade'], [12, 17, 3, 'white'], [13, 17, 3, 'crimson'], [4, 5, 2, 'white'], [4, 9, 2, 'orange'], [4, 14, 6, 'ink'],
  [5, 6, 3, 'ink', 'orange'], [5, 9, 3, 'cobalt'], [5, 10, 3, 'gray'], [6, 10, 2, 'jade'], [6, 11, 3, 'white', 'ink'], [9, 10, 3, 'violet', 'amber'],
  [9, 14, 2, 'gray'], [9, 15, 3, 'crimson'], [10, 11, 3, 'gray'], [10, 15, 3, 'amber'], [10, 16, 3, 'orange', 'cobalt'], [11, 16, 2, 'jade'],
  [11, 17, 3, 'orange'], [14, 15, 3, 'jade'], [15, 16, 3, 'cobalt', 'white'], [16, 17, 3, 'violet', 'crimson'],
]
export const ROUTES = []
for (const [a, b, len, color, color2] of LINKS) {
  const i = ROUTES.length
  ROUTES.push({ a, b, len, color, twin: color2 ? i + 1 : null, side: color2 ? -1 : 0 })
  if (color2) ROUTES.push({ a, b, len, color: color2, twin: i, side: 1 })
}
export const POINTS = [0, 1, 2, 4, 7, 10, 15]

// cheapest way between two landmarks; cost(route index) may return Infinity for a closed route
export function shortest(a, b, cost = (i) => ROUTES[i].len) {
  const dist = CITIES.map(() => Infinity), via = CITIES.map(() => null), seen = new Set()
  dist[a] = 0
  for (;;) {
    let at = -1
    for (let c = 0; c < CITIES.length; c++) if (!seen.has(c) && dist[c] < Infinity && (at < 0 || dist[c] < dist[at])) at = c
    if (at < 0 || at === b) break
    seen.add(at)
    ROUTES.forEach((r, i) => {
      if (r.a !== at && r.b !== at) return
      const to = r.a === at ? r.b : r.a, d = dist[at] + cost(i)
      if (d < dist[to]) { dist[to] = d; via[to] = { i, from: at } }
    })
  }
  const routes = []
  if (dist[b] < Infinity) for (let c = b; c !== a; c = via[c].from) routes.push(via[c].i)
  return { cost: dist[b], routes }
}

// secret destination tickets: worth the length of the shortest way between the two ends
export const TICKETS = [
  [0, 12], [0, 11], [0, 2], [0, 16], [0, 8], [4, 2], [4, 7], [4, 11], [4, 17], [14, 6], [14, 3], [14, 7], [14, 1], [15, 3], [15, 8], [15, 6],
  [15, 12], [16, 1], [16, 3], [16, 8], [17, 1], [17, 5], [17, 6], [13, 5], [13, 10], [13, 6], [3, 10], [8, 9], [12, 5], [9, 7], [11, 1], [2, 9],
].map(([a, b]) => ({ a, b, v: shortest(a, b).cost }))
