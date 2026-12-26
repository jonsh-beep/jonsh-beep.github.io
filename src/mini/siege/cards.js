// What each side can put on the field, with the numbers the rules use. Distances are fractions of a lane (0 = gate, 1 = core).
export const TOWERS = {
  pulse: { zh: '脉冲塔', en: 'Pulse', cost: 40, range: 0.17, dmg: 16, every: 0.5, note: ['快打单个，克快兵', 'Fast single shots; beats runners'] },
  mortar: { zh: '臼炮', en: 'Mortar', cost: 70, range: 0.2, dmg: 38, every: 1.8, splash: 0.09, note: ['范围爆炸，克虫群扎堆', 'Splash damage; beats packs and swarms'] },
  frost: { zh: '寒冰柱', en: 'Frost', cost: 55, range: 0.17, dmg: 10, every: 0.9, slows: 1.8, note: ['减速，让队友打得更久', 'Slows, so other towers hit more'] },
  wall: { zh: '拒马', en: 'Barricade', cost: 30, hp: 150, note: ['挡路几秒，克冲锋', 'Blocks the lane briefly; stops rushes'] },
}
export const UNITS = {
  runner: { zh: '疾狐', en: 'Runner', cost: 15, hp: 45, speed: 0.11, core: 3, armor: 0, bite: 10, bounty: 4, note: ['快而脆，钻空子', 'Fast and fragile; finds the gaps'] },
  bruiser: { zh: '铁牛', en: 'Bruiser', cost: 45, hp: 210, speed: 0.055, core: 10, armor: 5, bite: 28, bounty: 12, note: ['肉厚护甲高，扛火力', 'Armoured; soaks tower fire'] },
  swarm: { zh: '小鬼群', en: 'Swarm', cost: 30, hp: 100, speed: 0.075, core: 8, armor: 0, bite: 22, bounty: 8, pack: 9, note: ['成群，单体塔打不过来', 'A pack; single shots are wasted on it'] },
  sapper: { zh: '雷貉', en: 'Saboteur', cost: 50, hp: 90, speed: 0.07, core: 4, armor: 0, bite: 8, bounty: 12, zaps: 4, note: ['靠近时让塔停火', 'Silences towers it reaches'] },
}
export const NUDGES = { rally: { zh: '急行军', en: 'Rally', secs: 4 }, shield: { zh: '护盾', en: 'Shield', hp: 60 } }
export const MODES = { first: ['最前', 'First'], strong: ['最壮', 'Strongest'], close: ['最近', 'Closest'] }
export const LEVEL = [null, { dmg: 1, hp: 1 }, { dmg: 1.7, hp: 1.8 }, { dmg: 2.5, hp: 2.7 }]
export const SLOT_AT = [0.205, 0.482, 0.759] // where the three build slots sit along a lane
export const SELL = 0.7
// one lane for each player at the table, never fewer than 3 or more than 10
export const laneCount = (players) => Math.min(10, Math.max(3, players))
export const laneName = (l, n) => (n === 3 ? [['上路', 'Top'], ['中路', 'Mid'], ['下路', 'Bottom']][l] : [`${l + 1} 路`, `Lane ${l + 1}`])
// "在上路" but "在 4 路": Chinese wants a space before a number
export const onLane = (l, n) => `在${n === 3 ? '' : ' '}${laneName(l, n)[0]}`
