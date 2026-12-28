// The hand cards of 凤位争夺战. The simple game plays with favour, scheme and ward cards (30);
// the advanced one adds contests, palace events and specials (52).
export const KINDS = {
  favour: ['恩宠', 'Favour', '#e0a62b'],
  scheme: ['宫斗', 'Scheme', '#c8473a'],
  ward: ['防御', 'Ward', '#2f7d5b'],
  contest: ['挑战', 'Contest', '#3f6fb5'],
  event: ['事件', 'Event', '#7a4fa0'],
  special: ['特殊', 'Special', '#8a6d3b'],
}
export const SIMPLE_KINDS = ['favour', 'scheme', 'ward']

// n: copies in the deck. target: 'errand' or 'player'. auto: plays itself when needed.
export const CARDS = {
  pearl: { kind: 'favour', n: 4, icon: '📿', zh: '赏珍珠', en: 'Pearls', tz: '恩宠 +2', te: '+2 favour' },
  dance: { kind: 'favour', n: 2, icon: '💃', zh: '御前献舞', en: 'Court dance', tz: '我的差事办成，恩宠 +4', te: '+4 favour if your errand passes' },
  dress: { kind: 'favour', n: 3, icon: '💄', zh: '打扮', en: 'Dress up', tz: '今天翻牌子多 3 支签', te: '+3 lots in today’s draw' },
  help: { kind: 'favour', n: 3, icon: '🤝', zh: '帮一把', en: 'Lend a hand', tz: '别人的差事 +1；办成了我恩宠 +2', te: 'Another errand +1; if it passes you gain 2', target: 'errand' },
  trip: { kind: 'scheme', n: 4, icon: '🏹', zh: '使绊子', en: 'Sabotage', tz: '一项差事 −1；害它办砸，第二天恩宠 +3', te: 'An errand −1; sink it and gain 3 next day', target: 'errand' },
  tattle: { kind: 'scheme', n: 3, icon: '📜', zh: '告黑状', en: 'Tell tales', tz: '对方恩宠 −3', te: 'Their favour −3', target: 'player' },
  steal: { kind: 'scheme', n: 1, icon: '🗝️', zh: '偷妆奁', en: 'Rob the dresser', tz: '偷对方 1 张手牌', te: 'Steal one of their cards', target: 'player' },
  rift: { kind: 'scheme', n: 1, icon: '🪓', zh: '挑拨离间', en: 'Sow discord', tz: '拆散对方的结盟；没结盟就恩宠 −3', te: 'Break their alliance, or favour −3', target: 'player' },
  bean: { kind: 'scheme', n: 1, icon: '🫘', zh: '下巴豆', en: 'Spiked soup', tz: '对方今天的点数变 0', te: 'Their draw today becomes 0', target: 'player' },
  charm: { kind: 'ward', n: 5, icon: '🧿', zh: '护身符', en: 'Charm', tz: '自动挡一次冲你来的宫斗牌（含绊子）', te: 'Blocks one scheme against you, by itself', auto: true },
  bite: { kind: 'ward', n: 3, icon: '🐍', zh: '反咬一口', en: 'Bite back', tz: '自动挡一次，并让对方恩宠 −3', te: 'Blocks one scheme and costs the schemer 3, by itself', auto: true },
  beauty: { kind: 'contest', n: 2, icon: '🌸', zh: '比美', en: 'Beauty contest', tz: '比今天点数，低的给高的 3 恩宠', te: 'Compare draws: the lower gives the higher 3 favour', target: 'player' },
  poem: { kind: 'contest', n: 2, icon: '🖌️', zh: '斗诗', en: 'Poetry duel', tz: '比今天点数，低的给高的 3 恩宠', te: 'Compare draws: the lower gives the higher 3 favour', target: 'player' },
  shuttle: { kind: 'contest', n: 2, icon: '🪶', zh: '踢毽子', en: 'Shuttlecock', tz: '反过来比：点数高的给低的 3 恩宠', te: 'Upside down: the higher gives the lower 3 favour', target: 'player', low: true },
  snack: { kind: 'contest', n: 2, icon: '🥮', zh: '抢点心', en: 'Snack grab', tz: '比今天点数，输的给 100 两', te: 'Compare draws: the loser pays 100 silver', target: 'player', silver: true },
  letter: { kind: 'event', n: 1, icon: '✉️', zh: '娘家家书', en: 'Letter from home', tz: '位份最低者多 1 点，办成再 +2 恩宠', te: 'The lowest rank draws +1 and earns +2 if her errand passes' },
  soup: { kind: 'event', n: 1, icon: '🍲', zh: '错送汤羹', en: 'Soup mix-up', tz: '两个人摸到的点数互换', te: 'Two players swap their draws' },
  doctor: { kind: 'event', n: 1, icon: '🩺', zh: '太医诊脉', en: 'The physician calls', tz: '猜喜脉还是积食，猜中得 100 两', te: 'Guess the diagnosis; a right guess pays 100' },
  drunk: { kind: 'event', n: 1, icon: '🍶', zh: '醉酒失言', en: 'Loose tongue', tz: '下面两人里，有一个昨天使过绊子', te: 'One of these two sabotaged last day' },
  dowager: { kind: 'event', n: 1, icon: '👵', zh: '太后查岗', en: 'The Dowager drops in', tz: '邀功只按尽力给，办砸多扣 2', te: 'Taking credit pays no extra, and costs 2 more on a failure' },
  poor: { kind: 'event', n: 1, icon: '💸', zh: '内务府哭穷', en: 'The treasury is short', tz: '今天日例减半', te: 'Stipends are halved today' },
  amnesty: { kind: 'event', n: 1, icon: '🎉', zh: '大赦后宫', en: 'Palace amnesty', tz: '人人恩宠 +3', te: 'Everyone gains 3 favour' },
  fire: { kind: 'event', n: 1, icon: '🔥', zh: '御花园走水', en: 'Garden fire', tz: '人人丢 1 张手牌', te: 'Everyone loses a card' },
  pardon: { kind: 'special', n: 2, icon: '🏅', zh: '免死金牌', en: 'Golden pardon', tz: '自动挡一次降级或废后', te: 'Stops one demotion or dethroning, by itself', auto: true },
  swap: { kind: 'special', n: 1, icon: '🔄', zh: '乾坤挪移', en: 'Sleight of hand', tz: '和对方换今天的点数', te: 'Swap today’s draw with someone', target: 'player' },
  spy: { kind: 'special', n: 1, icon: '👂', zh: '打探', en: 'Spy', tz: '翻牌后看到 TA 做了什么', te: 'Learn what she did, after the reveal', target: 'player' },
  bet: { kind: 'special', n: 1, icon: '🎭', zh: '垂帘押注', en: 'Wager', tz: '押别人差事的成败，押中得 150 两', te: 'Bet on another errand: 150 silver if right', target: 'errand' },
  pillow: { kind: 'special', n: 1, icon: '🌙', zh: '枕边风', en: 'Pillow talk', tz: '今天翻牌子多 5 支签', te: '+5 lots in today’s draw' },
}

export const deckKinds = (advanced) => Object.keys(CARDS).filter((k) => advanced || SIMPLE_KINDS.includes(CARDS[k].kind))
// every copy gets its own number, so a hand can hold two of the same
export function buildDeck(advanced, decks = 1) {
  let u = 0
  return deckKinds(advanced).flatMap((k) => Array.from({ length: CARDS[k].n * decks }, () => ({ u: ++u, k })))
}
