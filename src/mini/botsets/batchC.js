// Computer players, batch C: idiom, incan, quiplash, coup.
import { IDIOMS } from '../../data/idioms'
import { CHARS, ACTIONS, alive as coupAlive } from '../coup/engine'

const pick = (a) => a[Math.floor(Math.random() * a.length)]
const HAN4 = /^[\u4e00-\u9fa5]{4}$/
const STARTS = {}
IDIOMS.forEach((w) => { (STARTS[w[0]] ??= []).push(w) })

// ---- 成语接龙 ----
const idiom = (st, pid) => {
  if (st.phase !== 'turn' || st.lives[pid] <= 0) return null
  if (st.order[st.turn % st.order.length] !== pid) return null
  const need = st.chain[st.chain.length - 1].w[3]
  const opts = (STARTS[need] || []).filter((w) => !st.used.includes(w))
  if (opts.length) {
    // prefer words that leave opponents with options, but just pick randomly among a few
    return { a: 'say', text: pick(opts) }
  }
  // no dictionary idiom left: invent a 4-char phrase (accepted for +1)
  const fill = '天地人心风云山水花月'
  for (let i = 0; i < 20; i++) {
    const w = need + pick([...fill]) + pick([...fill]) + pick([...fill])
    if (HAN4.test(w) && !st.used.includes(w)) return { a: 'say', text: w }
  }
  return null
}

// ---- 印加宝藏 ----
const incan = (st, pid) => {
  if (st.phase !== 'decide' || !st.cave[pid] || st.choices[pid]) return null
  const pocket = st.pocket[pid], hz = st.seen.length, others = Object.keys(st.cave).filter((i) => st.cave[i]).length
  let leave
  if (hz >= 4) leave = true
  else if (hz === 3) leave = pocket >= 4 || Math.random() < 0.5
  else if (hz === 2) leave = pocket >= 9 ? Math.random() < 0.7 : Math.random() < 0.15
  else if (hz === 1) leave = pocket >= 12 ? Math.random() < 0.5 : Math.random() < 0.05
  else leave = pocket >= 16 && Math.random() < 0.4
  // lone explorer wants the leftover path gems? only leave if there is some on the path
  if (others === 1 && st.pathGems > 0 && hz < 3) leave = true
  return { a: 'choose', v: leave ? 'leave' : 'stay' }
}

// ---- 脑洞吐槽王 ----
const QUIPS = ['我妈说的', '先别急，我再想想', '这个问题的答案是：外卖', '拉黑，立刻，马上', '不是我干的', '一个字：绝', '大概是因为周一吧', '听我解释……算了', '666，下一个', '这波我在大气层', '我选择躺平', '想当年我也是个孩子', '蚌埠住了', '给我一包辣条就行', '这很社死', '原来你是这样的人', '别问，问就是玄学', '我的钱包：？？？', '老板：你被优化了', '猫：喵（翻译：不干）', '宇宙的尽头是火锅', '请叫我戏精本精', '破防了家人们', '重在参与，主要是吃', '这届人类不行']
const quiplash = (st, pid) => {
  if (st.phase === 'write') {
    const i = st.mus.findIndex((mu) => (mu.a === pid || mu.b === pid) && mu.ans[pid] == null)
    return i >= 0 ? { a: 'answer', i, text: pick(QUIPS) } : null
  }
  if (st.phase === 'vote') {
    const mu = st.mus[st.m]
    if (!mu || mu.a === pid || mu.b === pid || mu.votes[pid]) return null
    return { a: 'vote', target: Math.random() < 0.5 ? 'A' : 'B' }
  }
  return null
}

// ---- 政变 ----
const live = (st, p) => st.cards[p].filter((k) => !k.dead).map((k) => k.c)
const has = (st, p, c) => live(st, p).includes(c)
const coup = (st, pid) => {
  if (!st.order.includes(pid)) return null
  const al = coupAlive(st), me = live(st, pid)
  if (st.phase === 'lose') {
    if (!st.lose || st.lose.pid !== pid) return null
    const rank = { duke: 5, contessa: 4, assassin: 3, captain: 2, ambassador: 1 }
    let best = -1, bi = -1
    st.cards[pid].forEach((k, i) => { if (!k.dead) { const s = (rank[k.c] || 0) + Math.random() * 2; if (best < 0 || s < best) { best = s; bi = i } } })
    return bi >= 0 ? { a: 'lose', i: bi } : null
  }
  if (!al.includes(pid)) return null
  if (st.phase === 'exchange') {
    if (!st.exch || st.exch.pid !== pid) return null
    const rank = { duke: 5, contessa: 4, assassin: 3, captain: 2, ambassador: 1 }
    const idx = st.exch.options.map((c, i) => ({ i, s: (rank[c] || 0) + Math.random() })).sort((a, b) => b.s - a.s).slice(0, st.exch.keep).map((x) => x.i)
    return { a: 'keep', idx }
  }
  if (st.phase === 'action') {
    if (st.order[st.turn % st.order.length] !== pid) return null
    const coins = st.coins[pid], foes = al.filter((p) => p !== pid)
    if (!foes.length) return null
    const tgt = () => pick(foes)
    if (coins >= 10 || (coins >= 7 && Math.random() < 0.7)) return { a: 'act', act: 'coup', target: tgt() }
    const rich = foes.filter((p) => st.coins[p] > 0)
    const opts = []
    if (has(st, pid, 'duke')) opts.push('tax', 'tax')
    if (has(st, pid, 'assassin') && coins >= 3) opts.push({ act: 'assassinate' }, { act: 'assassinate' })
    if (has(st, pid, 'captain') && rich.length) opts.push({ act: 'steal', target: pick(rich) })
    if (has(st, pid, 'ambassador')) opts.push('exchange')
    opts.push('income', 'aid')
    if (Math.random() < 0.25) opts.push('tax') // occasional bluff
    if (coins >= 3 && Math.random() < 0.15) opts.push({ act: 'assassinate' }) // bluff
    const o = pick(opts)
    if (typeof o === 'string') return { a: 'act', act: o }
    return { a: 'act', act: o.act, target: o.target || tgt() }
  }
  if (st.phase === 'challenge') {
    if (!st.act || pid === st.act.actor || st.passes[pid]) return null
    const claim = ACTIONS[st.act.a].claim
    const holds = me.filter((c) => c === claim).length
    const p = holds >= 2 ? 0.5 : holds === 1 ? 0.06 : 0.14
    return { a: Math.random() < p ? 'challenge' : 'pass' }
  }
  if (st.phase === 'block') {
    if (!st.act || st.passes[pid]) return null
    const def = ACTIONS[st.act.a], eligible = st.act.a === 'aid' ? al.filter((p) => p !== st.act.actor) : [st.act.target].filter((p) => al.includes(p))
    if (!eligible.includes(pid)) return null
    const real = def.block.find((c) => has(st, pid, c))
    const targeted = st.act.target === pid
    if (real && Math.random() < 0.8) return { a: 'block', claim: real }
    if (!real && targeted && Math.random() < 0.3) return { a: 'block', claim: pick(def.block) }
    if (!real && st.act.a === 'aid' && Math.random() < 0.06) return { a: 'block', claim: 'duke' }
    return { a: 'pass' }
  }
  if (st.phase === 'challengeblock') {
    if (!st.block || pid === st.block.by || st.passes[pid]) return null
    const holds = me.filter((c) => c === st.block.claim).length
    const p = holds >= 2 ? 0.5 : st.act.target === pid || st.act.actor === pid ? 0.3 : 0.1
    return { a: Math.random() < p ? 'challenge' : 'pass' }
  }
  return null
}
void CHARS

export const BOTS_C = { idiom, incan, quiplash, coup }
