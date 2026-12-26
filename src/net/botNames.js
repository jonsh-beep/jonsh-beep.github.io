import { AVATAR_KEYS } from '../components/art/Avatars'

const NAMES = ['阿黑(AI)', '小狐(AI)', '竹灵(AI)', '云团(AI)', '豆豆(AI)', '糖糖(AI)', '旺财(AI)', '球球(AI)']
// the newer spirits and the cats have names of their own
const OWN = { '🦝': '竹宝(AI)', '🐉': '青龙(AI)', '🧙': '紫灵(AI)', '🐟': '锦鲤(AI)', '🐈': '花花(AI)', '🐄': '奶牛(AI)', '🐱': '雪团(AI)', '🍊': '大橘(AI)', '🐅': '阿狸(AI)', '🐾': '煤球(AI)', '🫐': '蓝蓝(AI)', '🎀': '布丁(AI)' }

// a computer player takes a random character nobody is using, with a name that isn't taken
export function botIdentity(players, rand = Math.random) {
  const used = new Set(players.map((p) => p.avatar)), names = new Set(players.map((p) => p.name))
  const free = AVATAR_KEYS.filter((k) => !used.has(k)), pool = free.length ? free : AVATAR_KEYS
  const avatar = pool[Math.floor(rand() * pool.length)]
  const name = OWN[avatar] && !names.has(OWN[avatar]) ? OWN[avatar]
    : NAMES.find((x) => !names.has(x)) || `AI-${players.length + 1}`
  return { avatar, name }
}
