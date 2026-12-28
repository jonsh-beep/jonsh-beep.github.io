// Where everything sits round the poker table, on the TV's 1280x720 stage. Ten seats, clockwise from
// bottom-left of centre; the left and right halves mirror each other. The ledger starts at x 930.
export const CX = 450, CY = 370
const RX = 380, RY = 235
const ANGLES = [112, 145, 180, 215, 248, 292, 325, 0, 35, 68]
export const seatXY = (s) => {
  const a = ANGLES[s] * (Math.PI / 180)
  return { x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a) }
}
// a player's two cards lie beside them, towards the middle
export const cardsXY = (s) => {
  const p = seatXY(s)
  return { x: p.x + (p.x > CX ? -88 : 88), y: p.y - 4 }
}
// bet chips: placed by hand, clear of the seats, the cards, the pot and the board
const BETS = [[340, 495], [240, 440], [232, 368], [240, 296], [340, 245]]
export const betXY = (s) => {
  const [x, y] = BETS[s < 5 ? s : 9 - s]
  return { x: s < 5 ? x : 2 * CX - x, y }
}
