// 疯狂控制台 (Spaceteam-style co-op): your commands live on other players' panels.
import { shuffle } from '../../poker/engine'

export const defaults = { speed: 'normal' }
const BASE = { easy: 17000, normal: 14000, hard: 11000 }
// [Chinese, English] pairs, joined into control names
const VERBS = [['加速', 'Boost'], ['关闭', 'Shut'], ['释放', 'Release'], ['启动', 'Start'], ['旋转', 'Spin'], ['加热', 'Heat'], ['召唤', 'Summon'], ['折叠', 'Fold'], ['充电', 'Charge'], ['抖动', 'Shake'], ['发射', 'Launch'], ['冷却', 'Cool'], ['吹响', 'Blow'], ['搅拌', 'Stir'], ['翻转', 'Flip'], ['呼叫', 'Call'], ['点燃', 'Light'], ['晃动', 'Wobble'], ['解冻', 'Defrost'], ['调试', 'Debug'], ['同步', 'Sync'], ['校准', 'Tune'], ['膨胀', 'Inflate'], ['压缩', 'Squash'], ['唤醒', 'Wake'], ['安抚', 'Calm'], ['切换', 'Switch'], ['喷射', 'Spray']]
const NOUNS = [['马桶', 'Toilet'], ['冷气', 'Air-con'], ['咸鱼', 'Salted Fish'], ['榴莲', 'Durian'], ['拖鞋', 'Slipper'], ['豆腐', 'Tofu'], ['外婆', 'Grandma'], ['月亮', 'Moon'], ['香蕉', 'Banana'], ['果冻', 'Jelly'], ['袜子', 'Sock'], ['口香糖', 'Gum'], ['火锅', 'Hotpot'], ['鸭子', 'Duck'], ['云朵', 'Cloud'], ['西瓜', 'Melon'], ['外卖', 'Takeaway'], ['泡面', 'Noodles'], ['果酱', 'Jam'], ['企鹅', 'Penguin'], ['蘑菇', 'Mushroom'], ['广场舞', 'Square Dance'], ['汤圆', 'Rice Ball'], ['筷子', 'Chopsticks'], ['拖把', 'Mop'], ['气球', 'Balloon'], ['宇宙', 'Universe'], ['月饼', 'Mooncake'], ['猫咪', 'Kitty'], ['章鱼', 'Octopus'], ['红包', 'Red Packet'], ['芝士', 'Cheese'], ['奶茶', 'Milk Tea'], ['鸡腿', 'Drumstick'], ['包子', 'Steamed Bun'], ['咖啡', 'Coffee'], ['雨伞', 'Umbrella'], ['闹钟', 'Alarm Clock'], ['大葱', 'Leek'], ['饺子', 'Dumpling'], ['枕头', 'Pillow'], ['电饭煲', 'Rice Cooker'], ['萝卜', 'Radish'], ['酸菜', 'Pickle'], ['粽子', 'Zongzi'], ['木鱼', 'Wood Block'], ['烤鸭', 'Roast Duck'], ['风筝', 'Kite'], ['扫把', 'Broom'], ['菠萝', 'Pineapple'], ['章鱼烧', 'Takoyaki'], ['小熊', 'Teddy'], ['肉夹馍', 'Pork Bun'], ['麻辣烫', 'Spicy Pot'], ['灯笼', 'Lantern'], ['算盘', 'Abacus'], ['瓜子', 'Seeds'], ['锅铲', 'Spatula'], ['鼠标', 'Mouse']]
export const GOAL_PER = { easy: 6, normal: 8, hard: 10 }

export function create(ids, { speed = 'normal' }, ctx) {
  const n = ids.length
  const nouns = shuffle(NOUNS), used = new Set()
  const label = () => {
    for (let k = 0; k < 50; k++) {
      const v = VERBS[Math.floor(Math.random() * VERBS.length)], o = nouns.length ? nouns.pop() : NOUNS[Math.floor(Math.random() * NOUNS.length)]
      if (!used.has(v[0] + o[0])) { used.add(v[0] + o[0]); return { label: v[0] + o[0], en: `${v[1]} ${o[1]}` } }
    }
    return { label: 'X' + used.size, en: 'X' + used.size }
  }
  const types = ['button', 'button', 'toggle', 'toggle', 'slider', 'slider']
  const controls = {}
  ids.forEach((p) => { controls[p] = shuffle(types).map((type, i) => ({ id: p + ':' + i, ...label(), type, val: type === 'toggle' ? Math.round(Math.random()) : type === 'slider' ? Math.floor(Math.random() * 5) : 0 })) })
  const st = { phase: 'play', speed, order: ids.slice(), controls, cmds: {}, health: 10, goal: GOAL_PER[speed] * n, done: 0, hits: 0, oks: 0, winner: null, deadline: null }
  ids.forEach((p) => assign(st, p))
  ctx?.timer('t', 500); return st
}
const all = (st) => Object.values(st.controls).flat()
function assign(st, pid) {
  const busy = new Set(Object.values(st.cmds).map((c) => c.ctl))
  const pool = st.order.filter((p) => p !== pid).flatMap((p) => st.controls[p]).filter((c) => !busy.has(c.id))
  const c = pool.length ? pool[Math.floor(Math.random() * pool.length)] : all(st).find((x) => !x.id.startsWith(pid))
  let text, en, val = null
  if (c.type === 'button') { text = `按下「${c.label}」`; en = `Press “${c.en}”` }
  else if (c.type === 'toggle') { val = 1 - c.val; text = `把「${c.label}」${val ? '打开' : '关闭'}`; en = `Turn ${val ? 'ON' : 'OFF'} “${c.en}”` }
  else { do { val = Math.floor(Math.random() * 5) } while (val === c.val); text = `把「${c.label}」调到 ${val + 1}`; en = `Set “${c.en}” to ${val + 1}` }
  const dur = Math.max(7000, BASE[st.speed] - st.done * 70)
  st.cmds[pid] = { text, en, ctl: c.id, val, type: c.type, dur, deadline: Date.now() + dur }
}
function over(st, win, ctx) { st.phase = 'over'; st.winner = win; st.cmds = {}; ctx?.timer('t', null) }
export function handle(st, pid, m, ctx) {
  // the host's skip hands everyone a fresh command, without damage
  if (m.a === 'next') { if (ctx.isHost && st.phase === 'play') { st.cmds = {}; st.order.forEach((p) => assign(st, p)) } return null }
  if (m.a !== 'ctl' || st.phase !== 'play') return null
  const c = st.controls[pid]?.find((x) => x.id === m.id); if (!c) return null
  if (c.type === 'toggle') c.val = m.v ? 1 : 0
  else if (c.type === 'slider') c.val = Math.max(0, Math.min(4, Math.round(Number(m.v))))
  for (const p of st.order) {
    const cmd = st.cmds[p]
    if (cmd && cmd.ctl === c.id && (c.type === 'button' || c.val === cmd.val)) {
      st.done++; st.oks++
      if (st.done >= st.goal) return over(st, true, ctx), null
      assign(st, p)
    }
  }
  return null
}
export function onTimer(st, n, ctx) {
  if (st.phase !== 'play') return
  const now = Date.now()
  for (const p of st.order) {
    if (st.cmds[p] && st.cmds[p].deadline <= now) {
      st.health--; st.hits++
      if (st.health <= 0) return over(st, false, ctx)
      assign(st, p)
    }
  }
  ctx?.timer('t', 500)
}
// after the TV reloads: nobody is punished for the time it was away
export function resume(st, ctx) {
  if (st.phase !== 'play') return
  Object.values(st.cmds).forEach((c) => { c.deadline = Date.now() + c.dur + 10000 })
  ctx?.timer('t', 500)
}
// computer players cannot shout, so the screens show their commands for them
const shouts = (st) => st.order.filter((p) => p.startsWith('bot-') && st.cmds[p]).map((p) => ({ pid: p, text: st.cmds[p].text, en: st.cmds[p].en }))
export const pub = (st) => ({ shouts: shouts(st), phase: st.phase, order: st.order, health: st.health, goal: st.goal, done: st.done, hits: st.hits, oks: st.oks, winner: st.winner, speed: st.speed })
export const priv = (st, pid) => (st.order.includes(pid) ? { controls: st.controls[pid], cmd: st.cmds[pid] ? { text: st.cmds[pid].text, en: st.cmds[pid].en, deadline: st.cmds[pid].deadline, dur: st.cmds[pid].dur } : null } : null)
