// What a player can build and send, with the numbers the rules use.
// Distances are fractions of a lane: 0 is the red lantern, 1 is the blue lantern.
export const TEAMS = ['red', 'blue']
export const TEAM = { red: { zh: '红队', en: 'Red', color: '#c8473a', soft: '#ffe3dc' }, blue: { zh: '蓝队', en: 'Blue', color: '#2f6fc4', soft: '#dcebff' } }
export const enemyOf = (team) => (team === 'red' ? 'blue' : 'red')

// three build spots per team on every lane, slot 0 nearest your own lantern
export const SLOT_AT = [0.12, 0.25, 0.38]
export const slotX = (team, slot) => (team === 'red' ? SLOT_AT[slot] : 1 - SLOT_AT[slot])

export const BUILDINGS = {
  pulse: { group: 'tower', zh: '脉冲塔', en: 'Pulse', art: 'pulse', cost: 40, hp: 130, range: 0.14, dmg: 14, every: 0.5, note: ['快打单个', 'Fast single shots'] },
  mortar: { group: 'tower', zh: '臼炮', en: 'Mortar', art: 'mortar', cost: 70, hp: 150, range: 0.17, dmg: 34, every: 1.8, splash: 0.07, note: ['范围爆炸', 'Splash damage'] },
  frost: { group: 'tower', zh: '寒冰柱', en: 'Frost', art: 'frost', cost: 55, hp: 140, range: 0.14, dmg: 8, every: 0.9, slows: 1.6, note: ['让敌兵减速', 'Slows enemies'] },
  wall: { group: 'tower', zh: '拒马', en: 'Barricade', art: 'wall', cost: 30, hp: 190, note: ['挡住敌兵', 'Blocks the road'] },
  campRunner: { group: 'camp', zh: '狐营', en: 'Fox camp', art: 'denFox', unit: 'runner', cost: 50, hp: 150, note: ['每回合自动出疾狐', 'Free runners every round'] },
  campSwarm: { group: 'camp', zh: '鬼营', en: 'Imp camp', art: 'denImp', unit: 'swarm', cost: 90, hp: 150, note: ['每回合自动出小鬼群', 'A free swarm every round'] },
  campBruiser: { group: 'camp', zh: '牛营', en: 'Ox camp', art: 'denOx', unit: 'bruiser', cost: 130, hp: 180, note: ['每回合自动出铁牛', 'A free bruiser every round'] },
  campSapper: { group: 'camp', zh: '貉营', en: 'Raccoon camp', art: 'denRaccoon', unit: 'sapper', cost: 140, hp: 150, note: ['每回合自动出雷貉', 'A free saboteur every round'] },
  drum: { group: 'aura', zh: '战鼓旗', en: 'War banner', art: 'banner', cost: 90, hp: 140, power: 0.25, note: ['这一路我军更猛更快', 'Your troops on this lane hit harder and move faster'] },
  ward: { group: 'aura', zh: '护灵阵', en: 'Ward', art: 'ward', cost: 90, hp: 140, power: 0.25, note: ['这一路我方塔更强', 'Your towers on this lane hit harder and take less'] },
  mint: { group: 'aura', zh: '聚宝箱', en: 'Treasury', art: 'chest', cost: 80, hp: 110, coins: 30, note: ['每回合生灯币', 'Coins every round'] },
}
export const GROUPS = { tower: ['防御塔', 'Towers'], camp: ['兵营', 'Camps'], aura: ['光环与经济', 'Auras & coins'] }

export const UNITS = {
  runner: { zh: '疾狐', en: 'Runner', cost: 15, hp: 45, speed: 0.09, core: 3, armor: 0, dps: 10, raze: 8, bounty: 5, note: ['快而脆', 'Fast and fragile'] },
  bruiser: { zh: '铁牛', en: 'Bruiser', cost: 45, hp: 200, speed: 0.05, core: 10, armor: 0.3, dps: 24, raze: 32, bounty: 14, smash: true, note: ['厚甲，停下拆建筑', 'Armoured; stops to smash buildings'] },
  swarm: { zh: '小鬼群', en: 'Swarm', cost: 30, hp: 100, speed: 0.065, core: 8, armor: 0, dps: 26, raze: 18, bounty: 10, pack: 9, note: ['近战很凶，怕臼炮', 'Fierce up close; fears mortars'] },
  sapper: { zh: '雷貉', en: 'Saboteur', cost: 50, hp: 90, speed: 0.065, core: 4, armor: 0, dps: 9, raze: 16, bounty: 14, zaps: 4, note: ['让敌塔停火', 'Silences enemy towers'] },
}
export const NUDGES = { rally: { zh: '急行军', en: 'Rally', secs: 4 }, shield: { zh: '护盾', en: 'Shield', hp: 60 } }
export const MODES = { first: ['最前', 'First'], strong: ['最壮', 'Strongest'], close: ['最近', 'Closest'] }

export const MAX_LVL = 3
export const BUILD_LVL = [null, { dmg: 1, hp: 1 }, { dmg: 1.7, hp: 1.6 }, { dmg: 2.5, hp: 2.3 }]
export const TROOP_LVL = [null, 1, 1.35, 1.75] // health and damage
export const troopUpCost = (kind, level) => (level < MAX_LVL ? UNITS[kind].cost * (level === 1 ? 3 : 5) : 0)
export const SELL = 0.7
export const RAZE_PAY = 0.4 // share of what a building cost, paid to whoever's troops knock it down

// one lane for each player at the table, never fewer than 3 or more than 10
export const laneCount = (players) => Math.min(10, Math.max(3, players))
export const laneName = (l, n) => (n === 3 ? [['上路', 'Top'], ['中路', 'Mid'], ['下路', 'Bottom']][l] : [`${l + 1} 路`, `Lane ${l + 1}`])
// "在上路" but "在 4 路": Chinese wants a space before a number
export const onLane = (l, n) => `在${n === 3 ? '' : ' '}${laneName(l, n)[0]}`
