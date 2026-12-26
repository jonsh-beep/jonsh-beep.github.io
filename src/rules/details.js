// The long rules shown on phones: how to win, what every item is, and the rules that are easy to miss.
// One entry per game, spread over the files in ./data. See ./data/README.md for the shape.
export const DETAILS = Object.assign({}, ...Object.values(import.meta.glob('./data/*.js', { eager: true, import: 'default' })))
