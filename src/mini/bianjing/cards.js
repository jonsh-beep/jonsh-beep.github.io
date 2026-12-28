// The commercial cards. To add card 24: add a row here, an entry with the same id in effects.js,
// and (optionally) a line in ai.js telling the computer when to play it.
//   need      what the phone must ask before playing: src | picks | opt | swap | shop | mode | stock | dishes | target | duel | markets
//   response  only playable while somebody else's card is waiting
const c = (id, icon, zh, en, zhText, enText, more = {}) => ({ id, icon, zh, en, zhText, enText, copies: 2, ...more })

export const COMMERCIAL_CARDS = [
  c(1, '🧧', '门神护佑', 'Door-God Ward', '本轮不受坏事件和别人的商业牌影响。被点名时也能当场打出。', 'This round bad events and rivals’ cards cannot touch you. May also be played the moment you are targeted.'),
  c(2, '🎲', '财神掷骰', 'Fortune Toss', '掷 1 颗骰子：单数得 5 两，双数得 10 两。', 'Roll a die: odd takes 5 silver, even takes 10.'),
  c(3, '🍱', '加菜宴', 'Second Helping', '本轮客人多吃 2 道菜：从后厨翻 2 张（看运气），或从雅阁上面取 2 张（已上过的菜，看得到）。', 'Your guest eats 2 more dishes: draw 2 from the kitchen (luck), or re-serve the top 2 of the hall (known).', { need: 'src' }),
  c(4, '🎭', '瓦舍夜游', 'Night at the Stages', '本轮你的客人多逛 2 家：勾栏、说书棚、卦肆、酒肆中挑 2 个（要有这家店才收钱）。', 'Your guest also visits 2 of Playhouse, Storyteller, Fortune Stall, Wine Shop (pays only where you own it).', { need: 'picks', group: 'washe' }),
  c(5, '⚽', '市井游艺', 'Street Games', '本轮你的客人多逛 2 家：蹴鞠场、关扑摊、茶馆、绸缎庄中挑 2 个。', 'Your guest also visits 2 of Kickball Yard, Coin-Toss Stall, Teahouse, Silk House.', { need: 'picks', group: 'youyi' }),
  c(6, '🏺', '雅士寻芳', 'Scholar’s Stroll', '本轮你的客人多逛 2 家：饮子铺、书坊、瓷器铺、首饰铺中挑 2 个。', 'Your guest also visits 2 of Cordial Stall, Print Shop, Porcelain Shop, Jeweller.', { need: 'picks', group: 'yawu' }),
  c(7, '🤝', '买通牙人', 'Bribe the Broker', '和排在你前一位的人交换顺位，已付的竞价不变。排第一时不能用。', 'Swap turn order with the player just ahead of you; bids stay paid. Not usable from first place.'),
  c(8, '👨‍🍳', '御厨秘方', 'Palace Recipe', '撤掉 3 道三品菜，或 1 道三品加 1 道二品，换 1 道一品菜。', 'Remove three Grade 3 dishes, or one Grade 3 and one Grade 2, and gain a Grade 1 dish.', { need: 'opt' }),
  c(9, '📜', '换契文书', 'Deed Swap', '和一位对手交换各 1 间已建成的店（换完谁都不能有两间同样的店）。', 'Swap one of your shops with one of a rival’s (neither may end up with two alike).', { need: 'swap' }),
  c(10, '🔨', '拆迁官文', 'Demolition Order', '挑一种店：所有人这种店连地基一起拆掉，各自拿回建店钱（地价不退）。', 'Pick a shop type: every one of them is torn down with its lot. Owners get the building price back, not the land.', { need: 'shop' }),
  c(11, '🧮', '份子钱', 'Guild Dues', '二选一：每位对手给你 3 两；或你给每位对手 2 两。', 'Choose: every rival pays you 3, or you pay every rival 2.', { need: 'mode' }),
  c(12, '🧺', '时令进货', 'Seasonal Stock', '二选一：得 2 道三品菜，或 1 道二品菜。', 'Choose: gain two Grade 3 dishes, or one Grade 2 dish.', { need: 'stock' }),
  c(13, '📒', '清仓盘账', 'Stock Clearance', '从你的菜里撤掉 2 道，按菜价拿回银两。', 'Remove 2 of your dishes and get their price back.', { need: 'dishes' }),
  c(14, '🏗️', '大兴土木', 'Building Spree', '本轮买地、建店、买菜不限次数。', 'This round no limit on clearing lots, building or buying dishes.'),
  c(15, '🎁', '天降铺面', 'Windfall', '每人随机得到 1 间自己没有的店，没有空地就免费清一块最便宜的。', 'Everybody gets a random shop they lack; with no empty lot, the cheapest one is cleared free.'),
  c(16, '🫳', '顺手牵羊', 'Sticky Fingers', '从一位对手手里随机抽 1 张商业牌。', 'Take a random commercial card from a rival.', { need: 'target' }),
  c(17, '⚔️', '斗宝', 'Treasure Duel', '和一位对手各出 1 张商业牌比编号；掷骰单数小的赢、双数大的赢，赢家收走对方那张。', 'You and a rival each show a card. Odd die: the smaller number wins; even: the larger. The winner takes the other card.', { need: 'duel' }),
  c(18, '🏮', '熟客引路', 'Insider’s Pick', '本轮招待时任选一位客人，不用付插队费。', 'This round serve any waiting guest without paying to jump the queue.'),
  c(19, '🚫', '一纸驳回', 'Veto', '别人打出商业牌时打出：让那张牌作废。驳回本身也能被驳回。', 'Play on somebody else’s card to cancel it. A veto can itself be vetoed.', { response: true, copies: 3 }),
  c(20, '🔄', '重开市集', 'Reopen the Market', '客人队列、店铺市场、商业牌市场，任选 2 样重新洗牌。', 'Reshuffle two of: the guest queue, the shop market, the card market.', { need: 'markets' }),
  c(21, '🏛️', '市舶查税', 'Tax Audit', '钱最多的人扣一成现金（进位）；并列最多的全部扣。可能扣到自己。', 'Whoever holds most silver loses a tenth (rounded up); all tied players pay. It can hit you.'),
  c(22, '🎈', '点天灯', 'Sky Lantern Bid', '往后 3 轮：竞拍揭晓后，你可以再付出和最高价一样的银两，抢到第一个。', 'For 3 rounds, after bids are shown you may pay the top bid again to go first.'),
  c(23, '🌊', '汴河水患', 'Great Flood', '每人（包括你）自选毁掉 1 间店、丢 1 张商业牌、再交 5 两。', 'Everybody, you included, chooses 1 shop and 1 card to lose, and pays 5.'),
]
export const CARD = Object.fromEntries(COMMERCIAL_CARDS.map((x) => [x.id, x]))
export const WARD = 1, VETO = 19
