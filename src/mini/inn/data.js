// 《江湖客栈街》every number of the game. The rulebook is docs/jianghu-inn.md.
// `pic` is a painted sprite (public/assets/sprites/<pic>.webp).
export const MAX_PLAYERS = 10
export const NIGHTS = 20
export const DRAGON = { goal: 1400, max: 30 }
export const BUILDS = 1 // building jobs (a new area or a raise) a night
export const START_CASH = 150, INN_COST = 40, SLOTS = 4, UPKEEP = 3, MAX_STAFF = 6, HAND_MAX = 5, DRAW = 2
// the store grows with every level of an area that sells goods; a counter adds more
export const STORE = 20, STORE_LEVEL = 5, STORE_COUNTER = 20, GOODS_PRICE = 2, CREDIT = 5, PRICE_MIN = 1, PRICE_MAX = 8, RUMOR_COST = 5

export const AREAS = {
  rooms: { zh: '客房', en: 'Rooms', pic: 'mk-restaurant', build: 0, up: [25, 40], cap: [2, 4, 6], price: [3, 5, 7], goods: false, unit: ['间', 'beds'], guest: ['住客', 'Lodgers'] },
  kitchen: { zh: '厨房', en: 'Kitchen', pic: 'bj-chaguan', build: 20, up: [25, 35], cap: [4, 7, 10], price: [5, 7, 8], goods: true, unit: ['份', 'plates'], guest: ['食客', 'Diners'] },
  wine: { zh: '酒窖', en: 'Cellar', pic: 'bj-jiusi', build: 25, up: [25, 30], cap: [4, 6, 8], price: [6, 8, 11], goods: true, unit: ['份', 'jars'], guest: ['江湖客', 'Swordsmen'] },
  tea: { zh: '茶座', en: 'Tea seats', pic: 'mk-teahouse', build: 12, up: [15, 20], cap: [4, 7, 10], price: [4, 5, 6], goods: true, unit: ['份', 'pots'], guest: ['茶客', 'Tea guests'] },
  counter: { zh: '柜台', en: 'Counter', pic: 'bj-chouduan', build: 15, up: [], cap: [6], price: [4, 5, 7], goods: true, unit: ['份', 'sales'], guest: ['行商', 'Traders'] },
  stable: { zh: '马厩', en: 'Stable', pic: 'st-cart', build: 25, up: [], cap: [4], price: [5, 6, 7], goods: true, unit: ['份', 'deliveries'], guest: ['外卖客', 'Deliveries'] },
  casino: { zh: '后堂赌坊', en: 'Back-room dice', pic: 'bj-dufang', build: 20, up: [], cap: [6], price: [6, 8, 10], goods: false, unit: ['人', 'seats'], guest: ['赌客', 'Gamblers'] },
}
export const AREA_KEYS = Object.keys(AREAS)
export const BUILDABLE = AREA_KEYS.filter((k) => k !== 'rooms')
// Dragon Gate: everything can be raised to level 5
export const DRAGON_UP = { rooms: [25, 40, 55, 70], kitchen: [25, 35, 45, 55], wine: [25, 30, 40, 50], tea: [15, 20, 25, 30], counter: [20, 25, 30, 35], stable: [25, 35, 45, 55], casino: [30, 40, 50, 60] }
export const DRAGON_CAP = { rooms: [2, 4, 6, 8, 10], kitchen: [4, 7, 10, 13, 16], wine: [4, 6, 8, 10, 12], tea: [4, 7, 10, 13, 16], counter: [6, 9, 12, 15, 18], stable: [4, 6, 8, 10, 12], casino: [6, 8, 10, 12, 14] }
// customers per player; rooms is rounded up
export const DEMAND = { kitchen: 3, wine: 3, tea: 4, counter: 3, stable: 4, casino: 3, rooms: 1.5 }
// the order posts are filled in when hands run short
export const POSTS = ['casino', 'wine', 'kitchen', 'stable', 'rooms', 'tea', 'counter']

export const STAFF = {
  hand: { zh: '伙计', en: 'Hand', pic: 'bj-porter', cost: 6, wage: 3, zhText: '能守任何岗。', enText: 'Can keep any post.' },
  waiter: { zh: '小二', en: 'Waiter', pic: 'bj-lady', cost: 8, wage: 4, at: ['stable', 'rooms', 'tea', 'counter'], zhText: '守客房、茶座、柜台、马厩：该区吸引力 +2；守马厩时外卖多 2 份。', enText: 'Rooms, tea, counter or stable: +2 draw there; 2 more deliveries at the stable.' },
  cook: { zh: '厨师', en: 'Cook', pic: 'cc-cook', cost: 12, wage: 5, at: ['kitchen'], zhText: '守厨房：多接 3 份，每份多卖 1 银。', enText: 'Kitchen: 3 more plates, +1 silver each.' },
  boss: { zh: '掌柜', en: 'Manager', pic: 'bj-squire', cost: 15, wage: 6, at: [], one: true, zhText: '坐堂不占岗：全店吸引力 +2。限 1 名。', enText: 'Keeps no post: +2 draw everywhere. One only.' },
  clerk: { zh: '账房', en: 'Bookkeeper', pic: 'bj-scholar', cost: 10, wage: 4, at: [], one: true, zhText: '坐堂不占岗：经营费减半，欠账不加利息。限 1 名。', enText: 'Keeps no post: half upkeep, no interest on debt. One only.' },
  teller: { zh: '说书先生', en: 'Storyteller', pic: 'bj-shuoshu', cost: 14, wage: 6, at: ['tea'], special: true, zhText: '守茶座：多接 3 份，每晚声望多 +1。', enText: 'Tea seats: 3 more pots and +1 fame a night.' },
  brewer: { zh: '酿酒师', en: 'Brewer', pic: 'gt-wine', cost: 14, wage: 6, at: ['wine'], special: true, zhText: '守酒窖：每份多卖 2 银。', enText: 'Cellar: +2 silver a jar.' },
  guard: { zh: '镖师', en: 'Guard', pic: 'gt-guard', cost: 14, wage: 6, at: ['casino', 'stable'], special: true, zhText: '守马厩：订单多 6 银；守赌坊：被查时罚款减半。', enText: 'Stable: orders pay 6 more. Dice room: half the fine when raided.' },
}
export const HIREABLE = Object.keys(STAFF).filter((k) => !STAFF[k].special)
export const SPECIALS = Object.keys(STAFF).filter((k) => STAFF[k].special)

export const TIERS = [
  { zh: '平价', en: 'Cheap', types: 0, ups: 0, rep: 0 },
  { zh: '市价', en: 'Market', types: 2, ups: 2, rep: 3 },
  { zh: '高价', en: 'Dear', types: 3, ups: 4, rep: 6 },
]

export const ORDER = { goods: 6, pay: 24, stable: 5, guard: 6, refund: 3 }
export const FEAST = { cost: 10, pay: 20, rep: 1 }
export const LURE_PULL = 4
export const POISON_REP = 1, POISON_HEAT = 3
export const HEAT = { open: 2, close: 3, step: 10, tight: 30, max: 10, after: 2 } // step and tight are percentages
export const TIGHT_CHANCE = 0.35, TRUTH = 0.7, FINE = 30, RAID_REP = 2
export const VIP = { rep: 3, pay: 10 }
export const REP_MAX = 10, BUSY = 8 // customers in a night that earn a point of fame
export const DEBT_RATE = 0.1
export const SCORE = { inn: 20, build: 0.6, goods: 1, staff: 0.5, rep: 5, ach: 15, debt: 1.5 }

export const CARDS = {
  order: { zh: '订单', en: 'Big order', pic: 'emo-tablet', zhText: `用 6 份货交单，结算得 ${24} 银（有马厩 29，镖师守马厩再 +6）。要有人守着厨房、酒窖、茶座、柜台或马厩。`, enText: 'Ship 6 goods for 24 silver at closing (29 with a stable, +6 with a guard on it). Needs a staffed goods area.' },
  feast: { zh: '设宴', en: 'Banquet', pic: 'bj-dish4', zhText: '付 10 银：声望立刻 +1，结算得 20 银。', enText: 'Pay 10: +1 fame now and 20 silver at closing.' },
  lure: { zh: '揽客', en: 'Touting', pic: 'bj-flyer', zhText: '指定自己一个区域：吸引力 +4，另有一批只进你家的客人（人数等于玩家数）。', enText: 'Pick an area: +4 draw, and as many extra guests as there are players come only to you.' },
  poach: { zh: '挖角', en: 'Poach', pic: 'emo-silver', zhText: '招一名榜上的特殊员工，或付招聘价抢走别家一名员工（钱给对方）。', enText: 'Hire a special from the board, or pay the hiring price to take a rival’s worker.' },
  poison: { zh: '下毒', en: 'Poison', pic: 'emo-dagger', zhText: '指定对手一个区域：今晚接待减半、声望 −1；指定赌坊则风声值 +3。开判时才揭晓，看不出是谁。', enText: 'Name a rival’s area: half capacity tonight and −1 fame; a dice room gets +3 heat instead. Shown at judging, unsigned.' },
  ward: { zh: '护身', en: 'Talisman', pic: 'emo-shield', zhText: '留在手上自动挡一次下毒；或打出，今晚赌坊不被查。', enText: 'Kept in hand it stops one poisoning; or play it and your dice room is not searched tonight.' },
}
export const CARD_KEYS = Object.keys(CARDS)
export const cardSets = (n) => (n <= 4 ? 1 : n <= 7 ? 2 : 3)
export const COPIES = 5

export const EVENTS = {
  calm: { zh: '平常日', en: 'Quiet night', pic: 'bj-calm', zhText: '没有特别的事。', enText: 'Nothing special.' },
  feastday: { zh: '节庆', en: 'Festival', pic: 'bj-lantern', zhText: '食客 ×1.5。', enText: 'Diners ×1.5.', mult: { kitchen: 1.5 } },
  rain: { zh: '暴雨', en: 'Downpour', pic: 'bj-rain', zhText: '住客 ×2，食客 ×0.8。', enText: 'Lodgers ×2, diners ×0.8.', mult: { rooms: 2, kitchen: 0.8 } },
  contest: { zh: '武林大会', en: 'Martial meet', pic: 'emo-swords', zhText: '江湖客 ×1.5，贵客 +2。', enText: 'Swordsmen ×1.5, 2 more honoured guests.', mult: { wine: 1.5 }, vip: 2 },
  caravan: { zh: '商队过境', en: 'Caravan', pic: 'st-caravan', zhText: '行商 ×2，住客和外卖客 ×1.5。', enText: 'Traders ×2, lodgers and deliveries ×1.5.', mult: { counter: 2, rooms: 1.5, stable: 1.5 } },
  poets: { zh: '文人雅集', en: 'Poets’ gathering', pic: 'emo-book', zhText: '茶客 ×2。', enText: 'Tea guests ×2.', mult: { tea: 2 } },
  dear: { zh: '货价飞涨', en: 'Prices soar', pic: 'bj-price', zhText: '官市进价 +2。', enText: 'The market charges 2 more.', price: 2 },
  harvest: { zh: '丰收', en: 'Good harvest', pic: 'bj-harvest', zhText: '官市进价 −1。', enText: 'The market charges 1 less.', price: -1 },
  famine: { zh: '断粮', en: 'Famine', pic: 'emo-wilted', zhText: '各家存货减半（有柜台不减），官市关门，只能向别人买。', enText: 'Stores are halved (not with a counter) and the market is shut; buy from each other.' },
  raids: { zh: '官府巡查', en: 'Police sweep', pic: 'bj-officer', zhText: '今晚一定风声紧。', enText: 'The police are certainly about tonight.' },
  works: { zh: '街道修路', en: 'Road works', pic: 'bj-repair', zhText: '上一晚生意最好的几家，吸引力 −3。', enText: 'Last night’s busiest inns lose 3 draw.' },
}
export const EVENT_DECK = Object.keys(EVENTS).filter((k) => k !== 'calm')

export const ACHIEVEMENTS = {
  revenue: ['生意最大', 'Biggest trade'],
  rep: ['名满江湖', 'Famous everywhere'],
  levels: ['客栈最气派', 'Grandest inn'],
  thrift: ['最会经营', 'Best run'],
}
