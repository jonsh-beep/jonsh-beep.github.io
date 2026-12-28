// background-music mood per game (see bgm in sfx.js)
const MOOD = {
  poker: 'chill', undercover: 'mystery', territory: 'chill', telephone: 'party', fakeartist: 'chill', wavelength: 'chill', trivia: 'party', codenames: 'chill',
  likely: 'party', quicktap: 'party', justone: 'chill', auction: 'party', idiom: 'chill', werewolf: 'mystery', take5: 'chill', incan: 'tense', quiplash: 'party',
  coup: 'mystery', avalon: 'mystery', court: 'mystery', harem: 'mystery', chaos: 'tense', bomb: 'tense', liars: 'mystery', cashguns: 'tense', camel: 'party', wits: 'party', stock: 'tense', thief: 'mystery', mirror: 'mystery', mahjong: 'chill', doudizhu: 'party', guessnum: 'party', kitten: 'party', stack: 'party', battleship: 'tense', ducks: 'party', ninja: 'mystery', dixit: 'mystery', cabo: 'party', wonders: 'chill', everdell: 'chill', istanbul: 'chill', island: 'chill', land: 'chill', market: 'party', crew: 'party', architects: 'chill', smallworld: 'tense', dimsum: 'party', letter: 'mystery', gems: 'chill', mine: 'mystery', sky: 'chill', gate: 'party', tiles: 'chill', rummy: 'chill', ludo: 'party', worksite: 'tense', watch: 'mystery', bazaar: 'party', lanterntown: 'chill', glasswindow: 'chill', beacon: 'tense', siege: 'tense',
}
export const moodFor = (game, mg) => {
  let tempo = 1
  if (game === 'bomb' && mg) tempo = mg.phase === 'play' ? (mg.speed || 1) * (mg.rem < 20000 ? 1.2 : 1) : 0.8
  if (game === 'chaos' && mg) tempo = mg.health <= 3 ? 1.35 : mg.health <= 6 ? 1.15 : 1
  if (game === 'werewolf' && mg) return { mood: mg.phase === 'night' ? 'mystery' : 'chill', tempo: 1 }
  return { mood: MOOD[game] || 'chill', tempo }
}
