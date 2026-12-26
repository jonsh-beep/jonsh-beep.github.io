// 拆炸弹: one Defuser per round sees the bomb; experts each hold DIFFERENT pages of a freshly generated manual.
import { shuffle } from '../../poker/engine'

export const defaults = { rounds: 0, seconds: 150 }
export const CN = { red: '红', blue: '蓝', yellow: '黄', white: '白', black: '黑' }
export const EN = { red: 'red', blue: 'blue', yellow: 'yellow', white: 'white', black: 'black' }
const WIRE_COLORS = ['red', 'blue', 'yellow', 'white', 'black']
const BTN_COLORS = ['red', 'blue', 'yellow', 'white']
const LABELS = ['引爆', '中止', '按住', '重启']
export const LABEL_EN = { 引爆: 'DETONATE', 中止: 'ABORT', 按住: 'HOLD', 重启: 'RESET' }
export const SYMS = [['🌙', '月亮', 'Moon'], ['⭐', '星星', 'Star'], ['☀️', '太阳', 'Sun'], ['🔥', '火焰', 'Fire'], ['💧', '水滴', 'Drop'], ['🍀', '四叶草', 'Clover'], ['🌸', '樱花', 'Blossom'], ['🐟', '小鱼', 'Fish'], ['🎵', '音符', 'Note'], ['🔔', '铃铛', 'Bell'], ['🍎', '苹果', 'Apple'], ['🔑', '钥匙', 'Key']]
const BRIEF_MS = 9000, RESULT_MS = 8000, FREEZE_MS = 4000, TICK = 250
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const ORD = ['①', '②', '③', '④', '⑤']

export function makeWires() {
  const wires = Array.from({ length: 5 }, () => pick(WIRE_COLORS))
  const cnt = (c) => wires.filter((w) => w === c).length
  const templates = [
    (c) => ({ text: `如果有 2 条或以上${CN[c]}线 → 剪最后一条${CN[c]}线`, en: `If there are 2 or more ${EN[c]} wires → cut the last ${EN[c]} wire`, ok: cnt(c) >= 2, target: wires.lastIndexOf(c) }),
    (c) => { const k = 1 + Math.floor(Math.random() * 5); return { text: `如果没有${CN[c]}线 → 剪第 ${k} 条线`, en: `If there is no ${EN[c]} wire → cut wire ${k}`, ok: cnt(c) === 0, target: k - 1 } },
    (c) => ({ text: `如果最后一条是${CN[c]}线 → 剪第一条${CN[c]}线`, en: `If the last wire is ${EN[c]} → cut the first ${EN[c]} wire`, ok: wires[4] === c, target: wires.indexOf(c) }),
    (c) => ({ text: `如果只有一条${CN[c]}线 → 剪那条${CN[c]}线`, en: `If there is exactly one ${EN[c]} wire → cut it`, ok: cnt(c) === 1, target: wires.indexOf(c) }),
  ]
  const rules = shuffle(templates).slice(0, 3).map((t) => t(pick(WIRE_COLORS)))
  const dk = 1 + Math.floor(Math.random() * 5)
  rules.push({ text: `其余情况 → 剪第 ${dk} 条线`, en: `Otherwise → cut wire ${dk}`, ok: true, target: dk - 1 })
  const hit = rules.find((r) => r.ok)
  return { stage: { type: 'wires', wires, cut: [], target: hit.target }, lines: rules.map((r, i) => ({ sec: 'wires', text: `${ORD[i]} ${r.text}`, en: `${ORD[i]} ${r.en}` })) }
}
export function makeButton() {
  const color = pick(BTN_COLORS), label = pick(LABELS)
  const special = pick(LABELS)
  const acts = Object.fromEntries(BTN_COLORS.map((c) => [c, Math.random() < 0.4 ? { kind: 'tap' } : { kind: 'hold', digit: 1 + Math.floor(Math.random() * 9) }]))
  const need = label === special ? { kind: 'tap' } : acts[color]
  const d = (a) => (a.kind === 'tap' ? '点按一下就松手' : `按住，等电视倒计时「秒」的个位数是 ${a.digit} 时松手`)
  const e = (a) => (a.kind === 'tap' ? 'tap it once' : `hold it, and let go when the TV clock’s seconds end in ${a.digit}`)
  const lines = [{ sec: 'button', text: `① 如果按钮上写着「${special}」→ 点按一下就松手（其他规则作废）`, en: `① If the button says “${LABEL_EN[special]}” → tap it once (ignore the other rules)` }, ...BTN_COLORS.map((c, i) => ({ sec: 'button', text: `${ORD[i + 1]} 否则，${CN[c]}色按钮 → ${d(acts[c])}`, en: `${ORD[i + 1]} Otherwise, ${EN[c]} button → ${e(acts[c])}` }))]
  return { stage: { type: 'button', color, label, need, pressAt: null }, lines }
}
export function makeSymbols() {
  const column = shuffle(SYMS).slice(0, 8)
  const show = shuffle(column).slice(0, 4)
  const order = [...show].sort((a, b) => column.indexOf(a) - column.indexOf(b))
  return { stage: { type: 'symbols', show, order, done: [] }, lines: [{ sec: 'symbols', text: `按这个顺序（从左到右）：${column.map((s) => s[0] + s[1]).join('　')}`, en: `Press in this order (left to right): ${column.map((s) => s[0] + s[2]).join('  ')}` }] }
}
const MAKERS = { wires: makeWires, button: makeButton, symbols: makeSymbols }
export const SEC_NAME = { wires: '✂️ 剪线', button: '🔴 按钮', symbols: '🔣 密码键' }
export const SEC_EN = { wires: '✂️ Wires', button: '🔴 Button', symbols: '🔣 Keypad' }

export function create(ids, { rounds = 0, seconds = 150 }, ctx) {
  const n = ids.length, order = shuffle(ids)
  const st = { phase: 'brief', order, round: 0, rounds: rounds > 0 ? rounds : Math.min(n, 4), seconds, defused: 0, history: [], deadline: null }
  startRound(st, ctx); return st
}
export const defuser = (st) => st.order[st.round % st.order.length]
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
function startRound(st, ctx) {
  const made = shuffle(['wires', 'button', 'symbols']).map((t) => MAKERS[t]())
  st.stages = made.map((m) => m.stage)
  const experts = st.order.filter((p) => p !== defuser(st))
  st.pages = Object.fromEntries(experts.map((p) => [p, []]))
  shuffle(made.flatMap((m) => m.lines)).forEach((l, i) => st.pages[experts[i % experts.length]].push(l))
  Object.values(st.pages).forEach((pg) => pg.sort((a, b) => (a.sec === b.sec ? a.text.localeCompare(b.text) : a.sec.localeCompare(b.sec))))
  st.stage = 0; st.rem = st.seconds * 1000; st.speed = 1; st.strikes = 0; st.frozenUntil = 0; st.smokeUntil = 0; st.smoked = false; st.outcome = null; st.strikeAt = 0
  st.smokeAfter = st.seconds * 1000 * (0.35 + Math.random() * 0.25)
  st.phase = 'brief'; arm(st, BRIEF_MS, ctx)
}
function beginPlay(st, ctx) { st.phase = 'play'; st.last = Date.now(); st.deadline = null; ctx?.timer('t', TICK) }
function endRound(st, outcome, ctx) {
  st.phase = 'result'; st.outcome = outcome; if (outcome === 'defused') st.defused++
  st.history.push({ defuser: defuser(st), outcome, left: Math.max(0, Math.round(st.rem / 1000)), strikes: st.strikes })
  arm(st, RESULT_MS, ctx)
}
function nextRound(st, ctx) { if (st.round + 1 >= st.rounds) { st.phase = 'over'; arm(st, 0, ctx) } else { st.round++; startRound(st, ctx) } }
function strike(st, ctx) {
  st.strikes++; st.speed = Math.min(4, 1 + 0.5 * st.strikes); st.rem -= 5000; st.strikeAt = Date.now()
  if (st.rem <= 0) endRound(st, 'boom', ctx)
}
function solve(st, ctx) {
  st.stage++; st.frozenUntil = Date.now() + FREEZE_MS
  if (st.stage >= st.stages.length) endRound(st, 'defused', ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'brief') beginPlay(st, ctx); else if (st.phase === 'result') nextRound(st, ctx); return null }
  if (st.phase !== 'play' || pid !== defuser(st)) return null
  const s = st.stages[st.stage]
  if (s.type === 'wires' && m.a === 'cut') {
    const i = Number(m.i); if (!(i >= 0 && i < 5) || s.cut.includes(i)) return null
    s.cut.push(i); if (i === s.target) solve(st, ctx); else strike(st, ctx)
  } else if (s.type === 'symbols' && m.a === 'sym') {
    const i = Number(m.i); if (!(i >= 0 && i < 4) || s.done.includes(i)) return null
    if (s.show[i][0] === s.order[s.done.length][0]) { // by value: a saved game comes back as copies
      s.done.push(i); if (s.done.length === 4) solve(st, ctx)
    } else strike(st, ctx)
  } else if (s.type === 'button') {
    if (m.a === 'press') s.pressAt = Date.now()
    else if (m.a === 'release' && s.pressAt) {
      const dur = Date.now() - s.pressAt; s.pressAt = null
      const secDigit = Math.floor(Math.max(0, st.rem) / 1000) % 10
      let ok
      if (s.need.kind === 'tap') ok = dur < 700
      else ok = dur >= 700 && (secDigit === s.need.digit || (secDigit + 1) % 10 === s.need.digit)
      if (ok) solve(st, ctx); else strike(st, ctx)
    }
  }
  return null
}
export function onTimer(st, n, ctx) {
  if (st.phase === 'brief') return beginPlay(st, ctx)
  if (st.phase === 'result') return nextRound(st, ctx)
  if (st.phase !== 'play') return
  const now = Date.now(), dt = now - st.last; st.last = now
  if (now >= st.frozenUntil) st.rem -= dt * st.speed
  if (!st.smoked && st.seconds * 1000 - st.rem >= st.smokeAfter) { st.smoked = true; st.smokeUntil = now + 6000 }
  if (st.rem <= 0) return endRound(st, 'boom', ctx)
  ctx?.timer('t', TICK)
}
// after the TV reloads: restart the clock, frozen for ten seconds while the phones reconnect
export function resume(st, ctx) {
  if (st.phase === 'over') return
  if (st.phase !== 'play') return arm(st, st.phase === 'brief' ? BRIEF_MS : RESULT_MS, ctx)
  st.last = Date.now(); st.frozenUntil = st.last + 10000; st.stages.forEach((s) => { if (s.type === 'button') s.pressAt = null })
  ctx?.timer('t', TICK)
}
export function pub(st) {
  const now = Date.now(), done = st.phase === 'result' || st.phase === 'over'
  return {
    phase: st.phase, order: st.order, round: st.round, rounds: st.rounds, defuser: st.phase === 'over' ? null : defuser(st), deadline: st.deadline,
    rem: Math.max(0, Math.round(st.rem)), secTotal: st.seconds * 1000, speed: st.speed, strikes: st.strikes, stage: st.stage, total: st.stages.length,
    types: st.stages.map((s, i) => (i <= st.stage || done ? s.type : null)), frozen: st.frozenUntil > now, smoke: st.smokeUntil > now, strikeAt: st.strikeAt,
    outcome: st.outcome, defused: st.defused, history: st.history,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  if (pid === defuser(st)) {
    const s = st.stages[Math.min(st.stage, st.stages.length - 1)]
    const v = s.type === 'wires' ? { type: 'wires', wires: s.wires, cut: s.cut } : s.type === 'button' ? { type: 'button', color: s.color, label: s.label } : { type: 'symbols', show: s.show.map((x) => x[0]), done: s.done }
    return { role: 'defuser', view: st.phase === 'play' ? v : null }
  }
  return { role: 'expert', page: st.pages[pid] || [] }
}
