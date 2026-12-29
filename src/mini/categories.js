// The five game categories. Each one is a district of the lobby map and a shelf on the phone, and every
// game sits on exactly one (categories.test.js keeps it that way).
export const CATEGORIES = [
  { id: 'business', icon: '💼', zh: '经营策略', en: 'Business & Strategy', short: '经营', shortEn: 'Business', games: ['bianjing', 'inn', 'market', 'bazaar', 'monopoly', 'territory', 'lanterntown', 'everdell', 'wonders', 'architects', 'istanbul', 'island', 'land', 'smallworld', 'gems', 'tiles', 'sky', 'glasswindow', 'watch', 'mine', 'stock', 'auction', 'camel', 'siege'] },
  { id: 'mini', icon: '🎈', zh: '小游戏', en: 'Mini Games', short: '小游戏', shortEn: 'Mini', games: ['quicktap', 'bomb', 'chaos', 'stack', 'ducks', 'worksite', 'mirror', 'guessnum', 'ludo', 'battleship'] },
  { id: 'cards', icon: '🃏', zh: '卡牌游戏', en: 'Card Games', short: '卡牌', shortEn: 'Cards', games: ['poker', 'mahjong', 'doudizhu', 'rummy', 'take5', 'incan', 'cabo', 'kitten', 'dimsum', 'letter', 'crew'] },
  { id: 'deduce', icon: '🕵️', zh: '推理身份', en: 'Bluff & Deduce', short: '推理', shortEn: 'Bluff', games: ['harem', 'court', 'werewolf', 'undercover', 'avalon', 'coup', 'liars', 'gate', 'cashguns', 'thief', 'ninja', 'beacon'] },
  { id: 'words', icon: '🎨', zh: '问答猜画', en: 'Words & Drawing', short: '猜画', shortEn: 'Words', games: ['trivia', 'wits', 'quiplash', 'likely', 'wavelength', 'justone', 'codenames', 'dixit', 'idiom', 'telephone', 'fakeartist'] },
]
export const categoryOf = (id) => CATEGORIES.find((c) => c.games.includes(id))
