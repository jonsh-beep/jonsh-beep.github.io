import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'

vi.hoisted(() => { globalThis.location = globalThis.location || { hash: '', href: 'http://x/' }; globalThis.addEventListener = globalThis.addEventListener || (() => {}) })
import GamePicker, { GameSheet, fitsCount, wishes } from './GamePicker'
import { allGames } from '../mini/registry'

const players = [{ id: 'a', name: 'A', avatar: '🧣' }, { id: 'b', name: 'B', avatar: '🧣' }, { id: 'c', name: 'C', avatar: '🧣' }]

describe('game wishes', () => {
  it('counts the most wanted first and ignores people who left', () => {
    const list = wishes({ a: 'mahjong', b: 'doudizhu', c: 'doudizhu', gone: 'mahjong' }, players)
    expect(list.map((x) => [x.game.id, x.who.length])).toEqual([['doudizhu', 2], ['mahjong', 1]])
  })
  it('shows the list to non-hosts and the rules of any game', () => {
    const html = renderToString(<GamePicker pub={{ votes: { a: 'mahjong' }, players, game: 'poker', stage: 'lobby' }} me={{ pid: 'b', isHost: false }} send={() => {}} />)
    expect(html).toContain('大家想玩')
    for (const g of allGames()) expect(renderToString(<GameSheet game={g} onClose={() => {}} />).length).toBeGreaterThan(200)
  })
  it('puts games this many people cannot start at the bottom', () => {
    expect([fitsCount('mahjong', 3), fitsCount('mahjong', 4), fitsCount('doudizhu', 2), fitsCount('doudizhu', 3)]).toEqual([false, true, false, true])
    const html = renderToString(<GamePicker pub={{ votes: {}, players, game: 'poker', stage: 'lobby' }} me={{ pid: 'b', isHost: false }} send={() => {}} />)
    const cut = html.indexOf('人数不合适')
    expect(cut).toBeGreaterThan(0)
    expect(html.indexOf('>麻将<')).toBeGreaterThan(cut)
    expect(html.indexOf('>斗地主<')).toBeLessThan(cut)
  })
})
