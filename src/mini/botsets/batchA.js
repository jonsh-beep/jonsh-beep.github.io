// Computer players, batch A: telephone, fakeartist, wavelength, trivia. Fair play: no peeking at hidden info.
import { actor, stepType } from '../telephone/engine'
import { current } from '../fakeartist/engine'
import { psychic } from '../wavelength/engine'

const pick = (a) => a[Math.floor(Math.random() * a.length)]
const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1))

const PHRASES = ['会飞的猪', '一只穿西装的猫', '半夜偷吃火锅', '外星人买菜', '倒立的长颈鹿', '骑自行车的鱼']
const GUESSES = ['是一只猫吧？', '香蕉？', '大概是火锅', '一个怪物', '外星人！', '我也不知道哈哈', '一座山']
const WORDS = ['苹果', '大象', '飞机', '房子', '太阳', '汽车', '蛋糕', '小狗']
const LIES = ['一只会说话的鹦鹉', '1987年', '蓝色的企鹅', '因为太好吃了', '法国国王', '三百个鸡蛋', '外星人发明的', '一种古老的魔法', '会唱歌的石头', '不告诉你']

const scribble = () => {
  const x = rnd(40, 160), y = rnd(40, 160)
  const p = Array.from({ length: 8 }, (_, i) => [x + i * rnd(8, 16), y + rnd(-30, 30)])
  return { c: pick(['#000000', '#e11d48', '#2563eb', '#16a34a']), w: 8, p }
}

const telephone = (st, pid) => {
  if (st.phase !== 'step' || !st.order.includes(pid) || st.submitted[pid]) return null
  if (st.mode === 'serial' && actor(st) !== pid) return null
  if (stepType(st.step) === 'draw') return { a: 'submit', strokes: [scribble(), scribble(), scribble()] }
  return { a: 'submit', text: pick(st.step === 1 ? PHRASES : GUESSES) }
}

const fakeartist = (st, pid) => {
  if (!st.order.includes(pid)) return null
  if (st.phase === 'draw') return current(st) === pid ? { a: 'stroke', stroke: scribble() } : null
  if (st.phase === 'vote') {
    if (st.votes[pid]) return null
    const pool = st.order.filter((i) => i !== pid)
    return pool.length ? { a: 'vote', target: pick(pool) } : null
  }
  if (st.phase === 'guess') return pid === st.fake && st.guess == null ? { a: 'guess', text: pick(WORDS) } : null
  return null
}

const wavelength = (st, pid) => {
  if (st.phase !== 'guess' || !st.order.includes(pid) || pid === psychic(st) || st.guesses[pid] !== undefined) return null
  return { a: 'lock', value: rnd(15, 85) }
}

const trivia = (st, pid) => {
  if (!st.order.includes(pid)) return null
  if (st.phase === 'write') return st.lies[pid] ? null : { a: 'lie', text: pick(LIES) }
  if (st.phase === 'vote') {
    if (st.votes[pid] !== undefined) return null
    const pool = st.options.filter((o) => !o.authors.includes(pid))
    return pool.length ? { a: 'vote', id: pick(pool).id } : null
  }
  return null
}

export const BOTS_A = { telephone, fakeartist, wavelength, trivia }
