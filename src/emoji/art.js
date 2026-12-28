// Painted pictures shown wherever these two games' text carries an emoji.
// A screen opts in with `/** @jsxImportSource ../../emoji */` at the top of its file.
const emo = (names) => Object.fromEntries(Object.entries(names).map(([e, n]) => [e, `sprites/${n}`]))

export const ART = {
  ...emo({
    // the card pictures, reused
    '💃': 'phx-dance', '💄': 'phx-dress', '🗝': 'phx-steal', '🪓': 'phx-rift', '🫘': 'phx-bean', '🧿': 'phx-charm', '🐍': 'phx-bite', '🖌': 'phx-poem', '🪶': 'phx-shuttle',
    '🥮': 'phx-snack', '✉': 'phx-letter', '🍲': 'phx-soup', '🩺': 'phx-doctor', '🍶': 'phx-drunk', '👵': 'phx-dowager', '💸': 'phx-poor', '🔄': 'phx-swap', '📜': 'phx-amnesty',
    '📿': 'phx-pearl', '🤝': 'phx-help', '👂': 'phx-spy', '🏅': 'phx-pardon', '🌾': 'court-harvest', '🌙': 'court-dark', '🌑': 'court-dark', '☀': 'court-drought',
    // icons of their own
    '💰': 'emo-silver', '🛡': 'emo-shield', '🏮': 'emo-lantern', '🧱': 'emo-wall', '🧺': 'emo-basket', '⚔': 'emo-swords', '🗳': 'emo-ballot', '⚖': 'emo-scales',
    '⛓': 'emo-chains', '🔔': 'emo-gong', '🕵': 'emo-agent', '🔍': 'emo-glass', '🗡': 'emo-dagger', '🏯': 'emo-palace', '📌': 'emo-seal', '⚠': 'emo-warning',
    '✅': 'emo-yes', '✔': 'emo-yes', '❌': 'emo-no', '⬆': 'emo-up', '⬇': 'emo-down', '👉': 'emo-point', '☝': 'emo-accuse', '⏱': 'emo-sand', '⏳': 'emo-sand',
    '💬': 'emo-speech', '📋': 'emo-memorial', '🤫': 'emo-shush', '👀': 'emo-peek', '🙈': 'emo-hide', '🎭': 'emo-mask', '🥀': 'emo-wilted', '💥': 'emo-burst', '🎉': 'emo-party',
    '🧵': 'emo-thread', '✨': 'emo-spark', '🕯': 'emo-candle', '🎀': 'emo-ribbon', '🏵': 'emo-tablet', '🏹': 'emo-bow', '🎂': 'emo-cake', '🧮': 'emo-abacus',
    '🥟': 'emo-dumpling', '🌺': 'emo-hibiscus', '🌸': 'emo-blossom', '🔥': 'emo-flame', '🎲': 'phx-swap', '✂': 'emo-scissors', '📱': 'emo-mobile', '👑': 'emo-crown', '🏆': 'emo-trophy',
  }),
  '📖': 'sprites/emo-book', '🎴': 'sprites/emo-cards',
}

// each known emoji, with or without its "show as picture" mark
export const EMOJI = new RegExp(`((?:${Object.keys(ART).join('|')})\uFE0F?)`, 'u')
export const artFor = (emoji) => ART[emoji.replace('\uFE0F', '')]
