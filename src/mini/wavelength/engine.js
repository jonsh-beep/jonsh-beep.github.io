// 心有灵犀 (Wavelength): the Psychic knows where the target sits on a spectrum.
import { MORE_SPECTRA } from '../../data/moreQuestions'
import { fresh } from '../fresh'
import { shuffle } from '../../poker/engine'

export const SPECTRA = [['便宜', '昂贵'], ['冷门', '热门'], ['好吃', '难吃'], ['大家都爱', '大家讨厌'], ['安静', '吵闹'], ['简单', '复杂'], ['危险', '安全'], ['无聊', '刺激'], ['古老', '现代'], ['丑', '美'], ['软', '硬'], ['慢', '快'], ['矮', '高'], ['轻', '重'], ['冷', '热'], ['没用', '有用'], ['普通', '奇怪'], ['过时', '潮流'], ['低调', '高调'], ['小', '大'], ['便宜货', '奢侈品'], ['不健康', '健康'], ['不可怕', '可怕'], ['不浪漫', '浪漫'], ['不好笑', '好笑'], ['不成熟', '成熟'], ['脏', '干净'], ['穷', '富'], ['不聪明', '聪明'], ['害羞', '外向'], ['真实', '虚假'], ['不好玩', '好玩'], ['难学', '易学'], ['不常见', '常见'], ['苦', '甜'], ['不尴尬', '尴尬'], ['不适合小孩', '适合小孩'], ['夏天', '冬天'], ['白天', '夜晚'], ['不值得', '值得'], ...MORE_SPECTRA.map(([a, b]) => [a, b])]
export const defaults = { rounds: 0 } // 0 = whole turns round the table, at least 8 rounds
export const GUESS_MS = 80000, REVEAL_MS = 10000
export const pointsFor = (d) => (d <= 3 ? 4 : d <= 8 ? 3 : d <= 14 ? 2 : 0)

export function create(ids, { rounds = 0 } = {}, ctx) {
  const n = ids.length
  // the clue is spoken out loud, so computer players never have to give one
  const people = ids.filter((id) => !String(id).startsWith('bot-')), givers = people.length ? people.length : n
  const total = rounds > 0 ? rounds : givers * Math.ceil(8 / givers)
  const st = { phase: 'guess', round: 0, rounds: total, order: shuffle(ids), spectra: fresh('spectra', SPECTRA, total, (s) => s.join('|')), scores: Object.fromEntries(ids.map((id) => [id, 0])), guesses: {}, target: 0, last: null, deadline: null }
  const pool = people.length ? st.order.filter((id) => !String(id).startsWith('bot-')) : st.order
  st.psychics = Array.from({ length: total }, (_, i) => pool[i % pool.length]) // every person takes a turn
  startRound(st, ctx)
  return st
}
export const psychic = (st) => st.psychics[st.round]
function startRound(st, ctx) {
  st.phase = 'guess'; st.guesses = {}; st.last = null
  st.target = 10 + Math.floor(Math.random() * 81)
  st.deadline = Date.now() + GUESS_MS
  ctx?.timer('t', GUESS_MS)
}
function reveal(st, ctx) {
  const ps = psychic(st)
  const results = {}
  let sum = 0, cnt = 0
  st.order.filter((id) => id !== ps).forEach((id) => {
    const v = st.guesses[id]
    const pts = v === undefined ? 0 : pointsFor(Math.abs(v - st.target))
    results[id] = { value: v ?? null, pts }
    st.scores[id] += pts; sum += pts; cnt++
  })
  const pp = cnt ? Math.round(sum / cnt) : 0
  st.scores[ps] += pp
  st.last = { target: st.target, results, psychicPts: pp }
  st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS
  ctx?.timer('t', REVEAL_MS)
}
function next(st, ctx) {
  if (st.round + 1 >= st.rounds) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null) } else { st.round++; startRound(st, ctx) }
}
export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { if (st.phase === 'guess') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (msg.a === 'lock' && st.phase === 'guess') {
    if (!st.order.includes(pid) || pid === psychic(st)) return 'not allowed'
    const v = Math.max(0, Math.min(100, Math.round(Number(msg.value))))
    if (!Number.isFinite(v)) return 'bad value'
    st.guesses[pid] = v
    if (st.order.filter((id) => id !== psychic(st)).every((id) => st.guesses[id] !== undefined)) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, name, ctx) { if (st.phase === 'guess') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export function pub(st) {
  return { phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, psychic: psychic(st), spectrum: st.spectra[st.round], locked: Object.keys(st.guesses), scores: st.scores, deadline: st.deadline, last: st.phase === 'guess' ? null : st.last }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { psychic: pid === psychic(st), target: pid === psychic(st) && st.phase === 'guess' ? st.target : null, value: st.guesses[pid] ?? null }
}
