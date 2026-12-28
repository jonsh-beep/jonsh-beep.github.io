// 汴京百味街 Bianjing Food Street: every number of the game in one place.
export const HAND_MAX = 4, MAX_ROUNDS = 30, MAX_PLAYERS = 10
export const OPEN_SEATS = MAX_PLAYERS // how many the lobby lets in
export const START_MONEY = Array(10).fill(10) // everybody alike: turn order is bid for every round (simulated)
// ten shops at every table size: about 14 rounds for two, 19 for ten (simulated)
// the silver sets the length. Big tables get there sooner (more players in the race, more money moving
// between them), so their goal is higher: each seat past four adds 10
export const goalFor = (n) => ({ shops: 10, money: 80 + 10 * Math.max(0, n - 4) })
// Only a few kinds of shop open each round, several of each at a big table: everybody is told on the TV what they are.
export const OPEN_KINDS = 4
export const copiesFor = (n) => Math.ceil((n + 2) / OPEN_KINDS)
export const cardSets = (n) => (n <= 4 ? 1 : n <= 8 ? 2 : 3) // copies of the commercial deck
export const LAND = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6] // price of the 1st, 2nd ... lot a player clears
export const CUT_MAX = 2, DECK_MIN = 6
export const PICKS = 4 // how many choices may be ranked when everybody chooses at once
export const TAX_EVERY = 4 // merchant tax: 1 silver for every 2 shops, at the end of rounds 4, 8, 12 ...
export const REPAIR_EVERY = 3, REPAIR_FROM = 3, REPAIR_COST = 2 // every third round each street of 3+ has a leak
export const PERMIT_COST = 1, FINE = 3 // a licence is cheap; being caught without one is not
export const INSPECT = [true, false, false] // the officials call in one round out of three, unannounced

export const GROUPS = {
  washe: { zh: '瓦舍', en: 'Stage' },
  youyi: { zh: '游艺', en: 'Games' },
  yawu: { zh: '雅物', en: 'Fine goods' },
}
// price is what building costs; rent is what one visit from a customer pays
export const SHOPS = {
  shuoshu: { zh: '说书棚', en: 'Storyteller', group: 'washe', price: 3, rent: 3, icon: '📜' },
  guasi: { zh: '卦肆', en: 'Fortune Stall', group: 'washe', price: 5, rent: 4, icon: '🔮' },
  jiusi: { zh: '酒肆', en: 'Wine Shop', group: 'washe', price: 5, rent: 4, icon: '🍶' },
  goulan: { zh: '勾栏', en: 'Playhouse', group: 'washe', price: 8, rent: 5, icon: '🎭' },
  kuilei: { zh: '傀儡棚', en: 'Puppet Booth', group: 'washe', price: 3, rent: 3, icon: '🎎' },
  cuju: { zh: '蹴鞠场', en: 'Kickball Yard', group: 'youyi', price: 3, rent: 3, icon: '⚽' },
  guanpu: { zh: '关扑摊', en: 'Coin-Toss Stall', group: 'youyi', price: 5, rent: 4, icon: '🪙' },
  chaguan: { zh: '茶馆', en: 'Teahouse', group: 'youyi', price: 5, rent: 4, icon: '🍵' },
  chouduan: { zh: '绸缎庄', en: 'Silk House', group: 'youyi', price: 8, rent: 5, icon: '🧵' },
  touhu: { zh: '投壶场', en: 'Pitch-Pot Yard', group: 'youyi', price: 3, rent: 3, icon: '🏹' },
  dufang: { zh: '赌坊', en: 'Dice House', group: 'youyi', price: 8, rent: 4, dice: true, icon: '🎲' },
  yinzi: { zh: '饮子铺', en: 'Cordial Stall', group: 'yawu', price: 3, rent: 3, icon: '🥤' },
  shufang: { zh: '书坊', en: 'Print Shop', group: 'yawu', price: 5, rent: 4, icon: '📚' },
  ciqi: { zh: '瓷器铺', en: 'Porcelain Shop', group: 'yawu', price: 5, rent: 4, icon: '🏺' },
  shoushi: { zh: '首饰铺', en: 'Jeweller', group: 'yawu', price: 8, rent: 5, icon: '💍' },
  xiangyao: { zh: '香药铺', en: 'Incense Shop', group: 'yawu', price: 3, rent: 3, icon: '🪔' },
}
export const SHOP_KEYS = Object.keys(SHOPS)
// 押宝: while prepping, anybody may bet once at a dice house; its owners take a cut from the bank
export const BET = 2, BET_CUT = 1
// what a visit pays, for the screen: the dice house rolls for it
export const rentText = (k) => (SHOPS[k].dice ? '1–6' : `${SHOPS[k].rent}`)
export const inGroup = (g) => SHOP_KEYS.filter((k) => SHOPS[k].group === g)

// A dish is just its grade: 4 = 四品 (plain) ... 1 = 一品 (palace). value = silver it earns when served.
export const DISH = {
  4: { zh: '四品菜', en: 'Grade 4', value: 1, price: 1, icon: '🥣' },
  3: { zh: '三品菜', en: 'Grade 3', value: 2, price: 3, icon: '🥟' },
  2: { zh: '二品菜', en: 'Grade 2', value: 3, price: 6, icon: '🍲' },
  1: { zh: '一品菜', en: 'Grade 1', value: 5, price: 12, icon: '🦆' },
}
export const BUYABLE = [3, 2, 1]
export const START_DECK = [4, 4, 4, 4, 4, 4, 3, 3, 3]

export const GUESTS = {
  scholar: { zh: '书生', en: 'Scholar', eats: 2, icon: '🧑‍🎓' },
  porter: { zh: '脚夫', en: 'Porter', eats: 2, icon: '🧺' },
  monk: { zh: '游方僧', en: 'Monk', eats: 2, icon: '📿' },
  trader: { zh: '行商', en: 'Trader', eats: 3, icon: '🧳' },
  ranger: { zh: '游侠', en: 'Ranger', eats: 3, icon: '🗡️' },
  lady: { zh: '小娘子', en: 'Young Lady', eats: 3, icon: '🪭' },
  squire: { zh: '员外', en: 'Squire', eats: 4, icon: '💰' },
  heir: { zh: '衙内', en: 'Rich Heir', eats: 4, icon: '🪁' },
  envoy: { zh: '番使', en: 'Envoy', eats: 4, icon: '🐫' },
}

// The weather of the round, with the next one forecast. Wards do not stop weather.
export const WEATHER = {
  sunny: { zh: '晴', en: 'Sunny', zhText: '照常', enText: 'Business as usual', copies: 3, icon: '☀️' },
  breeze: { zh: '春风', en: 'Spring breeze', zhText: '游艺类店铺每次多收 1 两', enText: 'Games-district shops earn 1 more a visit', copies: 2, icon: '🌿' },
  heat: { zh: '酷暑', en: 'Heatwave', zhText: '饮子铺、茶馆、酒肆每次多收 2 两', enText: 'Cordial stall, teahouse and wine shop earn 2 more', copies: 2, icon: '🥵' },
  rain: { zh: '大雨', en: 'Downpour', zhText: '逛店收入减半', enText: 'Shop visits pay half', copies: 2, icon: '🌧️' },
  snow: { zh: '大雪', en: 'Heavy snow', zhText: '客人少点 1 道菜；瓦舍类店铺每次多收 2 两', enText: 'Guests order 1 dish fewer; stage shops earn 2 more', copies: 2, icon: '❄️' },
}

// Who a handbill brings in: one guest of that crowd, for you alone, who likes one of your shops.
export const CROWDS = {
  folk: { zh: '市井', en: 'Townsfolk', cost: 1, kinds: ['porter', 'scholar', 'monk'] },
  road: { zh: '行旅', en: 'Travellers', cost: 2, kinds: ['trader', 'ranger', 'lady'] },
  rich: { zh: '富户', en: 'The wealthy', cost: 4, kinds: ['squire', 'heir', 'envoy'] },
}

// One event a round, shown from the start so it can be prepared for. `bad` ones are stopped by 门神护佑.
export const EVENTS = {
  calm: { zh: '风调雨顺', en: 'Fair weather', zhText: '什么事也没有', enText: 'Nothing happens', copies: 4, icon: '🌤️' },
  lantern: { zh: '元宵灯会', en: 'Lantern festival', zhText: '每位客人多点 1 道菜', enText: 'Every guest orders 1 more dish', copies: 2, icon: '🏮' },
  temple: { zh: '相国寺庙会', en: 'Temple fair', zhText: '客人每逛一家店多给 1 两', enText: 'Each shop visit pays 1 more', copies: 2, icon: '🎪' },
  harvest: { zh: '漕船到港', en: 'Grain barges', zhText: '每次招待多赚 2 两', enText: 'Each serving earns 2 more', copies: 2, icon: '⛵' },
  price: { zh: '米珠薪桂', en: 'Dear prices', zhText: '建店和买菜每样贵 1 两', enText: 'Shops and dishes cost 1 more', copies: 2, bad: true, icon: '📈' },
  thief: { zh: '市井偷儿', en: 'Pickpockets', zhText: '回合末手上有 20 两以上的丢 3 两', enText: 'At round end, holding 20 or more loses 3', copies: 2, bad: true, icon: '🥷' },
}
