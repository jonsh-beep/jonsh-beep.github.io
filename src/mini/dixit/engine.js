// 灵境画语: a storyteller gives a clue for one picture card, everyone else slips in a look-alike, then all guess.
import { shuffle, rand, isIdx, pickOne, arm, tell, hostSkip } from '../six'

export const defaults = { rounds: 6 }
export const TAGS = ['思念', '梦境', '自由', '回家', '秘密', '时光', '温暖', '远方', '勇气', '孤单']
const T = { clue: 90000, match: 60000, vote: 60000, reveal: 18000 }
export const GOAL = 20

// 12 cards per sheet; the TV adds the second sheet when the file exists (see index.jsx)
let POOL = 12
export const setPool = (n) => { POOL = n }

export function create(ids, { rounds = 6 } = {}, ctx) {
  if (ids.length < 4 || ids.length > 8) return { error: '灵境画语需要 4-8 人 / Needs 4-8 players' }
  const st = { order: ids.slice(), scores: Object.fromEntries(ids.map((p) => [p, 0])), rounds: [4, 6, 8].includes(rounds) ? rounds : 6, round: 0, pool: POOL, seq: 0, events: [] }
  startRound(st, ctx)
  return st
}

const cards = (st, n, not = null) => shuffle(Array.from({ length: st.pool }, (_, i) => i).filter((i) => i !== not)).slice(0, n)

function startRound(st, ctx) {
  st.round++
  st.teller = st.order[(st.round - 1) % st.order.length]
  st.hands = { [st.teller]: cards(st, 5) }
  st.clue = ''; st.story = null; st.picks = {}; st.table = []; st.votes = {}; st.gain = {}
  st.phase = 'clue'
  tell(st, '请{a}出题。', '{a}, give us a clue.', { a: st.teller, voice: true })
  arm(st, ctx, T.clue)
}

function setClue(st, card, text, ctx) {
  st.story = card; st.clue = text
  for (const p of st.order) if (p !== st.teller) st.hands[p] = cards(st, 4, card)
  st.phase = 'match'
  tell(st, `线索是：${text}。请挑一张最贴切的牌。`, `The clue is: ${text}. Pick your best match.`, { voice: true })
  arm(st, ctx, T.match)
}

function toVote(st, ctx) {
  const entries = [{ card: st.story, owners: [st.teller] }]
  for (const p of st.order) {
    if (p === st.teller) continue
    const same = entries.find((e) => e.card === st.picks[p])
    if (same) same.owners.push(p); else entries.push({ card: st.picks[p], owners: [p] })
  }
  st.table = shuffle(entries)
  st.phase = 'vote'
  tell(st, '猜一猜，哪张是出题人的牌？', "Which card is the storyteller's?", { voice: true })
  arm(st, ctx, T.vote)
}

export function score(st) {
  const gain = Object.fromEntries(st.order.map((p) => [p, 0]))
  const si = st.table.findIndex((e) => e.card === st.story)
  const guessers = st.order.filter((p) => p !== st.teller), right = guessers.filter((p) => st.votes[p] === si)
  if (right.length === 0 || right.length === guessers.length) guessers.forEach((p) => { gain[p] += 2 })
  else {
    gain[st.teller] += 3
    right.forEach((p) => { gain[p] += 3 })
    st.table.forEach((e, i) => {
      if (i === si) return
      const fooled = guessers.filter((p) => st.votes[p] === i && !e.owners.includes(p)).length
      e.owners.forEach((p) => { gain[p] += fooled })
    })
  }
  return { gain, right }
}

function reveal(st, ctx) {
  const { gain, right } = score(st)
  st.gain = gain
  st.order.forEach((p) => { st.scores[p] += gain[p] })
  st.phase = 'reveal'
  tell(st, right.length ? `有${right.length}人猜中了！` : '没有人猜中！', right.length ? `${right.length} guessed it!` : 'Nobody guessed it!', { voice: true })
  arm(st, ctx, T.reveal)
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (msg?.a === 'clue') {
    if (st.phase !== 'clue' || pid !== st.teller || !st.hands[pid].includes(msg.card)) return '现在不能出题 / Not now'
    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 30) : ''
    if (!text) return '请给一个线索 / Give a clue'
    setClue(st, msg.card, text, ctx)
    return null
  }
  if (msg?.a === 'pick') {
    if (st.phase !== 'match' || pid === st.teller || st.picks[pid] != null || !st.hands[pid].includes(msg.card)) return '现在不能出牌 / Not now'
    st.picks[pid] = msg.card
    if (st.order.every((p) => p === st.teller || st.picks[p] != null)) toVote(st, ctx)
    return null
  }
  if (msg?.a === 'vote') {
    if (st.phase !== 'vote' || pid === st.teller || st.votes[pid] != null || !isIdx(msg.i, st.table)) return '现在不能投票 / Not now'
    if (st.table[msg.i].owners.includes(pid)) return '不能投自己的牌 / Not your own card'
    st.votes[pid] = msg.i
    if (st.order.every((p) => p === st.teller || st.votes[p] != null)) reveal(st, ctx)
    return null
  }
  return '无效操作 / Invalid action'
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'clue') setClue(st, pickOne(st.hands[st.teller]), '……', ctx)
  else if (st.phase === 'match') { for (const p of st.order) if (p !== st.teller && st.picks[p] == null) st.picks[p] = st.hands[p][rand(st.hands[p].length)]; toVote(st, ctx) }
  else if (st.phase === 'vote') {
    for (const p of st.order) {
      if (p === st.teller || st.votes[p] != null) continue
      const open = st.table.map((e, i) => (e.owners.includes(p) ? -1 : i)).filter((i) => i >= 0)
      if (open.length) st.votes[p] = pickOne(open)
    }
    reveal(st, ctx)
  } else if (st.phase === 'reveal') {
    if (st.round >= st.rounds || st.order.some((p) => st.scores[p] >= GOAL)) { st.phase = 'over'; arm(st, ctx, 0) }
    else startRound(st, ctx)
  }
}

export function pub(st) {
  const open = st.phase === 'reveal' || st.phase === 'over'
  return {
    phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, teller: st.teller, scores: st.scores, gain: st.gain,
    clue: st.phase === 'clue' ? '' : st.clue,
    done: st.phase === 'match' ? Object.keys(st.picks) : st.phase === 'vote' ? Object.keys(st.votes) : [],
    table: st.phase === 'vote' ? st.table.map((e) => ({ card: e.card })) : open ? st.table.map((e, i) => ({ card: e.card, owners: e.owners, story: e.card === st.story, voters: st.order.filter((p) => st.votes[p] === i) })) : [],
    events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return {
    hand: st.hands[pid] || [], teller: pid === st.teller, picked: pid === st.teller ? st.story : st.picks[pid] ?? null, vote: st.votes[pid] ?? null,
    own: st.table.map((e, i) => (e.owners.includes(pid) ? i : -1)).filter((i) => i >= 0),
  }
}
