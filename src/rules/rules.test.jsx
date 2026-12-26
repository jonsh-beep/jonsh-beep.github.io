// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
vi.hoisted(() => { globalThis.location = { hash: '', pathname: '/', search: '', origin: '' }; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {} })
import { GameRules } from '../components'
import { allGames } from '../mini/registry'
import { DETAILS } from './details'

const ids = allGames().map((g) => g.id)
const text = (s) => typeof s === 'string' && s.trim().length > 0 && !/undefined|NaN|\[object/.test(s)

describe('full rules', () => {
  it('each game is written up in one file only, and no entry is for a game that does not exist', () => {
    const keys = Object.values(import.meta.glob('./data/*.js', { eager: true, import: 'default' })).flatMap((m) => Object.keys(m))
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
    expect(keys.filter((k) => !ids.includes(k))).toEqual([])
  })
  it.each(ids)('%s says how to win, what every item is, and the fine print, in both languages', (id) => {
    const d = DETAILS[id]
    expect(d).toBeTruthy()
    expect(d.win.length).toBeGreaterThan(0)
    expect(d.hidden.length).toBeGreaterThan(0)
    expect(d.items.filter((i) => i.length === 4).length).toBeGreaterThan(1)
    for (const row of [...d.win, ...d.hidden]) { expect(row.length).toBe(2); row.forEach((s) => expect(text(s), String(s)).toBe(true)) }
    for (const row of d.items) { expect([2, 4]).toContain(row.length); row.forEach((s) => expect(text(s), String(s)).toBe(true)) }
    expect(renderToString(<GameRules game={id} />)).toContain('每样东西')
  })
})
