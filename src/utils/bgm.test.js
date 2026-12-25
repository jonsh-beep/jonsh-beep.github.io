import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allGames } from '../mini/registry'
import { GAME_BGM_MAP, MOODS, bgmFor } from './bgmManager'

describe('background music', () => {
  it('gives every registered game a mood', () => {
    for (const g of allGames()) expect(MOODS, g.id).toContain(GAME_BGM_MAP[g.id])
  })
  it('ships a track for every mood', () => {
    for (const m of MOODS) expect(existsSync(`public/assets/audio/${m}.mp3`), m).toBe(true)
  })
  it('plays the lobby track outside a game', () => {
    expect(bgmFor('poker', 'lobby')).toBe('lobby')
    expect(bgmFor('poker', 'game')).toBe('strategy')
  })
})
