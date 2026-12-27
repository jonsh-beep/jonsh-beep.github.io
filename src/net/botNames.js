import { AVATAR_KEYS } from '../components/art/Avatars'

const NAMES = ['阿黑(AI)', '小狐(AI)', '竹灵(AI)', '云团(AI)', '豆豆(AI)', '糖糖(AI)', '旺财(AI)', '球球(AI)']
// the newer spirits and the cats have names of their own
const OWN = { '🦝': '竹宝(AI)', '🐉': '青龙(AI)', '🧙': '紫灵(AI)', '🐟': '锦鲤(AI)', '🐈': '花花(AI)', '🐄': '奶牛(AI)', '🐱': '雪团(AI)', '🍊': '大橘(AI)', '🐅': '阿狸(AI)', '🐾': '煤球(AI)', '🫐': '蓝蓝(AI)', '🎀': '布丁(AI)' }

// a computer player takes a random character nobody is using, with a name that isn't taken
const EN = { 阿黑: 'Blackie', 小狐: 'Foxy', 竹灵: 'Bamboo', 云团: 'Cloud', 豆豆: 'Bean', 糖糖: 'Candy', 旺财: 'Lucky', 球球: 'Ball', 竹宝: 'Bamboo Baby', 青龙: 'Dragon', 紫灵: 'Violet', 锦鲤: 'Koi', 花花: 'Blossom', 奶牛: 'Moo', 雪团: 'Snowball', 大橘: 'Ginger', 阿狸: 'Tiger', 煤球: 'Coal', 蓝蓝: 'Blue', 布丁: 'Pudding' }
// the host's language decides how a computer player is named
const named = (n, lang) => (lang === 'en' ? n.replace(/^[^(]+/, (z) => EN[z] ?? z) : n)

export function botIdentity(players, rand = Math.random, lang = 'zh') {
  const used = new Set(players.map((p) => p.avatar)), names = new Set(players.map((p) => p.name))
  const free = AVATAR_KEYS.filter((k) => !used.has(k)), pool = free.length ? free : AVATAR_KEYS
  const avatar = pool[Math.floor(rand() * pool.length)]
  const free2 = (n) => !names.has(named(n, lang))
  const pick = OWN[avatar] && free2(OWN[avatar]) ? OWN[avatar] : NAMES.find(free2)
  const name = pick ? named(pick, lang) : `AI-${players.length + 1}`
  return { avatar, name }
}
