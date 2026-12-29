// Screens where the players only watch a timer run. On these, every person gets a "ready" button on their phone,
// and as soon as all of them have pressed it the game moves on (the same move as the host's skip).
// A phase left out on purpose: anything only a few seconds long, and werewolf's night, whose length hides who is acting.
export const WAITS = {
  auction: ['reveal'], avalon: ['questresult', 'votereveal'], bomb: ['brief'], cabo: ['peek', 'reveal'], cashguns: ['result'], court: ['result', 'news'], harem: ['reveal'],
  dimsum: ['score'], dixit: ['reveal'], doudizhu: ['handover'], ducks: ['reveal'], gate: ['result'], guessnum: ['reveal'], inn: ['result'],
  incan: ['roundend', 'roundend-final'], justone: ['reveal'], letter: ['result'], liars: ['resolve'], likely: ['reveal'],
  mahjong: ['handover'], mine: ['roundend'], ninja: ['result'], quicktap: ['reveal'], quiplash: ['reveal'], stack: ['reveal'],
  stock: ['trade', 'result'], take5: ['reveal'], tiles: ['score'], trivia: ['reveal'], wavelength: ['reveal'],
  werewolf: ['day', 'result'], wits: ['reveal'], wonders: ['military'],
}

// one press per person for each waiting screen: a new phase, round or clock starts the count again
export const waitKey = (game, st) => (st && WAITS[game]?.includes(st.phase) ? `${game}:${st.phase}:${st.round ?? ''}:${st.deadline ?? ''}` : null)
