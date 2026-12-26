// The four shelves of the game list. Every game sits on exactly one (categories.test.js keeps it that way).
export const CATEGORIES = [
  { id: 'party', icon: '🎈', zh: '小游戏', en: 'Party', games: ['quicktap', 'bomb', 'chaos', 'stack', 'ducks', 'worksite', 'mirror', 'guessnum', 'trivia', 'wits', 'quiplash', 'likely', 'wavelength', 'justone', 'dixit', 'idiom', 'telephone', 'fakeartist'] },
  { id: 'strategy', icon: '♟️', zh: '策略', en: 'Strategy', games: ['market', 'bazaar', 'monopoly', 'territory', 'lanterntown', 'everdell', 'wonders', 'architects', 'istanbul', 'island', 'land', 'smallworld', 'dimsum', 'gems', 'tiles', 'sky', 'glasswindow', 'watch', 'mine', 'stock', 'auction', 'camel', 'siege'] },
  { id: 'deduce', icon: '🕵️', zh: '推理', en: 'Bluffing', games: ['werewolf', 'undercover', 'avalon', 'codenames', 'beacon', 'coup', 'liars', 'gate', 'cashguns', 'thief', 'ninja', 'letter'] },
  { id: 'cards', icon: '🃏', zh: '牌棋', en: 'Cards', games: ['poker', 'mahjong', 'doudizhu', 'rummy', 'ludo', 'battleship', 'take5', 'incan', 'cabo', 'kitten'] },
]
export const categoryOf = (id) => CATEGORIES.find((c) => c.games.includes(id))
