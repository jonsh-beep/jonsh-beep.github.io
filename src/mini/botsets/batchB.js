// Computer players, batch B: codenames, likely, quicktap, justone.
import { CODE_WORDS } from '../../data/codenamesWords'

const pick = (a) => a[Math.floor(Math.random() * a.length)]
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const norm = (s) => String(s || '').trim().replace(/\s+/g, '').toLowerCase()
const clash = (c, w) => c.includes(w) || w.includes(c) // mirrors justone's clue-vs-word rule
const overlap = (a, b) => a === b || (a.length > 1 && b.includes(a)) || (b.length > 1 && a.includes(b))
const CLUES = ['线索', '联想', '神秘', '快乐', '故事', '冒险', '朋友', '魔法', '秘密', '旅行', '运气', '颜色', '声音', '味道', '梦想']

// Per-bot, per-key (round/phase) human-like delay; returns true once the delay has elapsed.
function waitFor(st, pid, key, lo, hi) {
  const b = (st._botAt = st._botAt || {})
  const cur = b[pid]
  if (!cur || cur.key !== key) { b[pid] = { key, at: Date.now() + ri(lo, hi) }; return false }
  return Date.now() >= cur.at
}

const codenames = (st, pid) => {
  if (st.phase === 'clue') {
    const team = st.turn
    if (st.spy[team] !== pid) return null
    const boardWords = st.words.filter((_, i) => !st.revealed[i])
    const ok = (w) => !boardWords.some((b) => overlap(b, w))
    const word = [...CLUES].sort(() => Math.random() - 0.5).find(ok) || 'zq' + ri(10, 99)
    // Spymaster legitimately sees colors: aim for 1-2 of own team's remaining words.
    const mine = st.colors.filter((c, i) => c === team && !st.revealed[i]).length
    return { a: 'clue', word, num: Math.min(mine, ri(1, 2)) }
  }
  if (st.phase === 'guess') {
    const team = st.turn
    if (!st.teams[team].includes(pid) || st.spy[team] === pid) return null
    if (pid.startsWith('bot-') && st.teams[team].some((p) => p !== st.spy[team] && !p.startsWith('bot-'))) return null // leave the guessing to people
    const hidden = st.words.map((_, i) => i).filter((i) => !st.revealed[i])
    const made = st.clue ? st.clue.num + 1 - st.left : 0
    if (made >= 1 && Math.random() < 0.3) return { a: 'end' }
    return hidden.length ? { a: 'pick', i: pick(hidden) } : { a: 'end' }
  }
  return null
}

const likely = (st, pid) => (st.phase === 'vote' && st.order.includes(pid) && !st.votes[pid] ? { a: 'vote', target: pick(st.order) } : null)

const quicktap = (st, pid) => {
  if (st.phase !== 'play' || !st.order.includes(pid) || st.answers[pid]) return null
  if (!waitFor(st, pid, 'r' + st.round, 600, 1800)) return null
  const n = st.ch.items.length
  // ~80% solve the challenge, otherwise a random slip.
  return { a: 'tap', i: Math.random() < 0.8 ? st.ch.answer : ri(0, n - 1) }
}

const justone = (st, pid) => {
  if (!st.order.includes(pid)) return null
  const g = st.order[st.round % st.order.length]
  const word = st.words[st.round]
  if (st.phase === 'clue') {
    if (pid === g || st.clues[pid]) return null
    // Associate via a shared character with the word, else a generic clue.
    const nw = norm(word)
    const rel = CODE_WORDS.filter((w) => w !== word && !clash(norm(w), nw) && [...w].some((c) => nw.includes(c)))
    const text = rel.length ? pick(rel) : pick(CLUES.filter((c) => !clash(norm(c), nw)))
    return { a: 'clue', text: text || '朋友' + ri(1, 9) }
  }
  if (st.phase === 'guess') {
    if (pid !== g) return null
    const good = (st.valid || []).filter((c) => c.ok)
    const cand = CODE_WORDS.filter((w) => good.some((c) => [...c.text].some((ch) => w.includes(ch)) || overlap(norm(w), c.n)))
    return { a: 'guess', text: (cand.length ? pick(cand) : pick(CODE_WORDS)).slice(0, 12) }
  }
  return null
}

export const BOTS_B = { codenames, likely, quicktap, justone }
