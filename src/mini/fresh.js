// Every entry of a question bank comes up once before any comes round again. The record is kept on
// the TV, so it carries over between games and reloads.
import { shuffle } from '../poker/engine'

const memory = {}
export function fresh(name, bank, n, keyOf = (x) => x) {
  const store = typeof localStorage !== 'undefined' ? localStorage : null
  const key = `ph_used_${name}`
  let used = memory[key] || []
  try { used = JSON.parse(store?.getItem(key)) || used } catch {}
  const seen = new Set(used)
  const out = shuffle(bank.filter((x) => !seen.has(keyOf(x)))).slice(0, n)
  if (out.length < n) { // the bank is used up: the leftovers go first, then it starts over
    const taken = new Set(out.map(keyOf))
    out.push(...shuffle(bank.filter((x) => !taken.has(keyOf(x)))).slice(0, n - out.length))
    used = []
  }
  memory[key] = [...used, ...out.map(keyOf)]
  try { store?.setItem(key, JSON.stringify(memory[key])) } catch {}
  return out
}
